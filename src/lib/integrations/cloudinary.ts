import { v2 as cloudinary } from "cloudinary";
import { env } from "./status";

/*
 * Cloudinary keeps the mentor photos (folder: CLOUDINARY_FOLDER, default village-circle/mentor-photos), so the team can
 * find them in the Media Library. Each one is uploaded as "authenticated": it cannot be opened from a guessed or
 * copied-together address, only from a signed one, and the app only signs one after its own check
 * (app/api/photos/[userId]: the owner, the team, or a member once the team approved it).
 * Set CLOUDINARY_URL, or CLOUDINARY_CLOUD_NAME + CLOUDINARY_API_KEY + CLOUDINARY_API_SECRET.
 */

export const photosConfigured = () =>
  !!env("CLOUDINARY_URL") || !!(env("CLOUDINARY_CLOUD_NAME") && env("CLOUDINARY_API_KEY") && env("CLOUDINARY_API_SECRET"));

const folder = () => env("CLOUDINARY_FOLDER") || "village-circle/mentor-photos";

let configured = false;
function client() {
  if (!configured) {
    if (env("CLOUDINARY_CLOUD_NAME")) cloudinary.config({ cloud_name: env("CLOUDINARY_CLOUD_NAME"), api_key: env("CLOUDINARY_API_KEY"), api_secret: env("CLOUDINARY_API_SECRET"), secure: true });
    else cloudinary.config({ secure: true }); // the SDK reads CLOUDINARY_URL itself
    configured = true;
  }
  return cloudinary;
}

/** Uploads an already-processed JPEG. The returned public ID is what to keep: Cloudinary decides the final path. */
export function uploadPhoto(data: Buffer, name: string): Promise<{ publicId: string; version: number }> {
  return new Promise((resolve, reject) => {
    const s = client().uploader.upload_stream(
      { folder: folder(), public_id: name, type: "authenticated", resource_type: "image", overwrite: false, tags: ["mentor-photo"] },
      (err, r) => (err || !r ? reject(err ?? new Error("Cloudinary gave no answer")) : resolve({ publicId: r.public_id, version: r.version })),
    );
    s.end(data);
  });
}

/** A signed address for one photo, in the best format and quality for the viewer's browser. */
export function photoDeliveryUrl(publicId: string, version: number) {
  return client().url(publicId, { type: "authenticated", sign_url: true, secure: true, version, transformation: [{ fetch_format: "auto", quality: "auto" }], urlAnalytics: false });
}

/** Deletes the photo and clears it from Cloudinary's CDN, so an old signed address stops working too. */
export async function destroyPhoto(publicId: string) {
  await client().uploader.destroy(publicId, { type: "authenticated", resource_type: "image", invalidate: true });
}
