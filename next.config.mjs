/** @type {import('next').NextConfig} */
const nextConfig = {
  // Share pages resolve their entity server-side so crawlers receive the real
  // title, description and image in the first HTML response. That requires a
  // server runtime; the old `output: "export"` build cannot do it.
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  reactStrictMode: true,
  experimental: {
    agentUpgrade: "security",
    staleTimes: {
      dynamic: 180,
      static: 300,
    },
  },
};

export default nextConfig;
