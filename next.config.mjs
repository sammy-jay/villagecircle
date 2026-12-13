/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // A second dev server (or a check run) can build into its own folder so the two never overwrite each other.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  // "Talk to the team" moved from /settings/contact to /contact. This runs before the sign-in check, so old links and
  // bookmarks land on /contact for everyone (visitors get the public form there, members their in-app one).
  async redirects() {
    return [{ source: "/settings/contact", destination: "/contact", permanent: true }];
  },
  async headers() {
    return [{ source: "/(.*)", headers: [
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(self \"https://*.daily.co\"), microphone=(self \"https://*.daily.co\"), display-capture=(self \"https://*.daily.co\"), geolocation=()" }, // the call room embeds Daily (CL2)
    ]}];
  },
};
export default nextConfig;
