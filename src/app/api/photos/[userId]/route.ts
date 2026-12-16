import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { canSeePhoto } from "@/lib/domain/photos";
import { photoDeliveryUrl, photosConfigured } from "@/lib/integrations/cloudinary";

export const dynamic = "force-dynamic";

const OID = /^[a-f0-9]{24}$/i;
const none = () => new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });

/**
 * A mentor's profile photo, for signed-in members only. Its owner and the team see it whatever its status, so it can be
 * reviewed; everyone else only once the team approved it, and never for a suspended or closed account. Anything else is
 * a plain 404, so the address says nothing about whether a photo exists.
 * The image is in Cloudinary as a private ("authenticated") file: once the check passes, this sends the browser on to a
 * signed Cloudinary address, served from their CDN. A versioned address (?v=) never changes, so the browser may keep the
 * redirect for a day; without one it asks again each time.
 */
export async function GET(req: Request, { params }: { params: { userId: string } }) {
  const s = await getSession();
  if (!s?.user?.id) return new NextResponse(null, { status: 401, headers: { "Cache-Control": "no-store" } });
  if (!OID.test(params.userId)) return none();
  const [p, owner] = await Promise.all([
    db.profilePhoto.findUnique({ where: { userId: params.userId }, select: { publicId: true, version: true, status: true } }),
    db.user.findUnique({ where: { id: params.userId }, select: { status: true } }),
  ]);
  if (!p || !owner || !photosConfigured()) return none();
  const team = s.user.roles.some((r) => r === "ADMIN" || r === "SAFEGUARDING_LEAD") && (!s.user.mfaRequired || s.user.mfaPassed);
  const ownerActive = owner.status !== "SUSPENDED" && owner.status !== "CLOSED";
  if (!canSeePhoto({ viewerId: s.user.id, team, ownerId: params.userId, status: p.status, ownerActive })) return none();
  const versioned = new URL(req.url).searchParams.has("v");
  return new NextResponse(null, {
    status: 302,
    headers: { Location: photoDeliveryUrl(p.publicId, p.version), "Cache-Control": versioned ? "private, max-age=86400" : "private, no-cache", "Referrer-Policy": "no-referrer" },
  });
}
