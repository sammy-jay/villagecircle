import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { db } from "./db";
import { audit } from "./audit";
import { notify } from "./notify";
import { PHOTO_MAX_UPLOAD, PHOTO_SIZE, type PhotoStatus } from "./domain/photos";
import { destroyPhoto, photosConfigured, uploadPhoto } from "./integrations/cloudinary";

/*
 * Mentor profile photos: upload, review and removal. Rules: lib/domain/photos.ts. The image itself lives in Cloudinary
 * (lib/integrations/cloudinary.ts); the ProfilePhoto row keeps its public ID and the review. Served through
 * app/api/photos/[userId], which checks who is asking before it hands out a signed Cloudinary address.
 */

type R = { ok: true } | { ok: false; error: string };
const fail = (error: string): R => ({ ok: false, error });
const OID = /^[a-f0-9]{24}$/i;
const PHOTO_FORMATS: string[] = ["jpeg", "png", "webp", "heif", "avif"];

/**
 * Every upload is decoded and re-encoded here, whatever the browser sent: a 512px square JPEG, turned the right way up,
 * with all metadata (GPS location, camera, date) dropped. A file sharp cannot read as an image is refused.
 */
export async function processPhoto(input: Buffer): Promise<Buffer | null> {
  try {
    // Photos only: no SVG or other drawing formats, which can point at other files.
    const { format } = await sharp(input, { limitInputPixels: 60_000_000 }).metadata();
    if (!format || !PHOTO_FORMATS.includes(format)) return null;
    return await sharp(input, { limitInputPixels: 60_000_000, failOn: "error" })
      .rotate() // apply the camera's orientation before the metadata goes
      .resize(PHOTO_SIZE, PHOTO_SIZE, { fit: "cover", position: "centre" })
      .flatten({ background: "#ffffff" }) // a transparent PNG gets a white background
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
  } catch {
    return null;
  }
}

/** A new photo always goes back to the team: until it is approved, members see initials. */
export async function savePhoto(userId: string, file: File): Promise<R> {
  if (!file.size) return fail("Choose a photo first.");
  if (file.size > PHOTO_MAX_UPLOAD) return fail("That photo is too large. Try a smaller one.");
  if (file.type && !file.type.startsWith("image/")) return fail("That file is not a photo. Use a JPG or PNG.");
  if (!photosConfigured()) { console.error("photos: Cloudinary is not configured (CLOUDINARY_URL or CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET)"); return fail("Photo uploads are not switched on yet. Please try again later."); }
  const data = await processPhoto(Buffer.from(await file.arrayBuffer()));
  if (!data) return fail("We could not read that photo. Try a JPG or PNG.");
  // A new name for every upload, so an address signed for an older photo never shows this one.
  let up: { publicId: string; version: number };
  try { up = await uploadPhoto(data, `${userId}-${randomUUID().slice(0, 8)}`); }
  catch (e) { console.error("photos: upload failed", e); return fail("We could not save your photo. Please try again."); }
  const old = await db.profilePhoto.findUnique({ where: { userId }, select: { publicId: true } });
  const p = await db.profilePhoto.upsert({
    where: { userId },
    create: { userId, publicId: up.publicId, version: up.version, status: "PENDING" },
    update: { publicId: up.publicId, version: up.version, status: "PENDING", note: null, reviewedAt: null, reviewedById: null },
    select: { id: true },
  });
  await db.mentorProfile.updateMany({ where: { userId }, data: { photoApprovedAt: null } });
  if (old && old.publicId !== up.publicId) await destroyQuietly(old.publicId);
  await audit(userId, "photo.uploaded", "ProfilePhoto", p.id);
  return { ok: true };
}

/** A failed delete must not stop a mentor removing their photo: the file is private and no page links to it any more. */
async function destroyQuietly(publicId: string) {
  try { await destroyPhoto(publicId); } catch (e) { console.error("photos: could not delete from Cloudinary", publicId, e); }
}

/** Account deletion: the photo is personal data, so it goes from Cloudinary and from the database. */
export async function deletePhotoFor(userId: string) {
  const p = await db.profilePhoto.findUnique({ where: { userId }, select: { publicId: true } });
  if (!p) return;
  await destroyQuietly(p.publicId);
  await db.profilePhoto.deleteMany({ where: { userId } });
}

/** The mentor removes their own photo, or the team takes one down (with the reason, which the mentor is told). */
export async function removePhoto(userId: string, by: { actorId: string; reason?: string }): Promise<R> {
  const p = await db.profilePhoto.findUnique({ where: { userId }, select: { id: true, publicId: true } });
  if (!p) return fail("There is no photo to remove.");
  await destroyQuietly(p.publicId);
  await db.profilePhoto.delete({ where: { userId } });
  await db.mentorProfile.updateMany({ where: { userId }, data: { photoApprovedAt: null } });
  await audit(by.actorId, by.actorId === userId ? "photo.removed" : "photo.removed_by_team", "ProfilePhoto", p.id, null, by.reason ? { reason: by.reason } : undefined);
  if (by.actorId !== userId) {
    await notify(userId, "mentor.photo.removed", "The team removed your photo", `${by.reason ? `${by.reason}. ` : ""}You can add a new one on your profile. Until then, participants see your initials.`, { link: "/mentor/profile" });
  }
  return { ok: true };
}

/** The mentor's own view of their photo, whatever its status. */
export async function myPhoto(userId: string): Promise<{ url: string; status: PhotoStatus; note: string | null } | null> {
  const p = await db.profilePhoto.findUnique({ where: { userId }, select: { status: true, note: true, updatedAt: true } });
  return p ? { url: `/api/photos/${userId}?v=${p.updatedAt.getTime()}`, status: p.status as PhotoStatus, note: p.note } : null;
}

/** A photo that still counts for an application: waiting for review or approved (a rejected one needs replacing). */
export async function hasUsablePhoto(userId: string) {
  return (await db.profilePhoto.count({ where: { userId, status: { in: ["PENDING", "APPROVED"] } } })) > 0;
}

/** Photos waiting for review, from people who have sent an application or are mentors. A draft's photo waits until it is sent. */
export async function pendingPhotos() {
  const ps = await db.profilePhoto.findMany({ where: { status: "PENDING" }, select: { id: true, userId: true, updatedAt: true }, orderBy: { updatedAt: "asc" } });
  if (!ps.length) return [];
  const [mentors, users] = await Promise.all([
    db.mentorProfile.findMany({ where: { userId: { in: ps.map((p) => p.userId) } }, select: { userId: true, verification: true } }),
    db.user.findMany({ where: { id: { in: ps.map((p) => p.userId) } }, select: { id: true, name: true } }),
  ]);
  return ps.flatMap((p) => {
    const m = mentors.find((x) => x.userId === p.userId); if (!m) return [];
    return [{ ...p, name: users.find((u) => u.id === p.userId)?.name ?? "Mentor", approvedMentor: m.verification === "APPROVED" }];
  });
}

/** The team's decision on a waiting photo. Approving shows it to members; asking for a new one tells the mentor why. */
export async function reviewPhoto(actorId: string, photoId: string, approve: boolean, note?: string): Promise<R> {
  if (!OID.test(photoId)) return fail("Photo not found.");
  const p = await db.profilePhoto.findUnique({ where: { id: photoId }, select: { id: true, userId: true, status: true } });
  if (!p) return fail("Photo not found.");
  if (p.status !== "PENDING") return fail("This photo is no longer waiting for review.");
  const now = new Date();
  await db.profilePhoto.update({ where: { id: p.id }, data: { status: approve ? "APPROVED" : "REJECTED", note: approve ? null : note?.slice(0, 300) ?? null, reviewedAt: now, reviewedById: actorId } });
  await db.mentorProfile.updateMany({ where: { userId: p.userId }, data: { photoApprovedAt: approve ? now : null } });
  await audit(actorId, approve ? "photo.approved" : "photo.rejected", "ProfilePhoto", p.id, { status: p.status }, { status: approve ? "APPROVED" : "REJECTED", note });
  if (approve) await notify(p.userId, "mentor.photo.approved", "Your photo is approved", "Participants and their guardians now see your photo on your profile.", { link: "/mentor/profile", email: false });
  else await notify(p.userId, "mentor.photo.rejected", "Please add a new photo", `The team could not use your photo${note ? `: ${note}` : ""}. You can upload a new one on your profile.`, { link: "/mentor/profile" });
  return { ok: true };
}
