import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Made-up credentials: signing happens locally, nothing is sent to Cloudinary.
beforeAll(() => {
  vi.stubEnv("CLOUDINARY_URL", "");
  vi.stubEnv("CLOUDINARY_CLOUD_NAME", "test-cloud");
  vi.stubEnv("CLOUDINARY_API_KEY", "123456789");
  vi.stubEnv("CLOUDINARY_API_SECRET", "not-a-real-secret");
});
afterAll(() => vi.unstubAllEnvs());

describe("Cloudinary photo addresses", () => {
  it("are signed, private (authenticated), versioned and size-optimised", async () => {
    const { photoDeliveryUrl, photosConfigured } = await import("./cloudinary");
    expect(photosConfigured()).toBe(true);
    const url = photoDeliveryUrl("village-circle/mentor-photos/abc-1234", 1797429140);
    expect(url).toMatch(/^https:\/\/res\.cloudinary\.com\/test-cloud\/image\/authenticated\/s--[\w-]{8}--\/f_auto,q_auto\/v1797429140\/village-circle\/mentor-photos\/abc-1234$/);
  });
  it("a different photo gets a different signature, so one address cannot be edited into another", async () => {
    const { photoDeliveryUrl } = await import("./cloudinary");
    const sig = (u: string) => u.match(/s--([\w-]{8})--/)?.[1];
    expect(sig(photoDeliveryUrl("village-circle/mentor-photos/a-1", 1))).not.toBe(sig(photoDeliveryUrl("village-circle/mentor-photos/b-2", 1)));
  });
});
