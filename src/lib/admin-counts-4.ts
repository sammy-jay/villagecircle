import { db } from "./db";
import { pendingPhotos } from "./photos";
/** Gold count on the Moderation nav item (A10). */
export async function moderationCounts() {
  const [thanks, posts, resources, photos] = await Promise.all([
    db.thanks.count({ where: { moderation: "PENDING", sharePublicly: true } }), db.post.count({ where: { moderation: "PENDING" } }), db.resource.count({ where: { moderation: "PENDING" } }),
    pendingPhotos().then((p) => p.length),
  ]);
  return { thanks, posts, resources, photos, events: 0, total: thanks + posts + resources + photos };
}
