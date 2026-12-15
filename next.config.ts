import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  /* Hide the dev-tools button / issues pill for a clean preview (errors still log to dev.log) */
  devIndicators: false,
};

export default nextConfig;
