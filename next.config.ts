import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Deezer album artwork
    remotePatterns: [{ protocol: "https", hostname: "*.dzcdn.net" }],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
