import type { NextConfig } from "next";
import raw from "./content/project";
import { assetVersion } from "./lib/asset-version";

const hero = `/projects/${raw.project.slug}/${raw.project.heroImage.src}`;

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Only the hero goes through next/image. Production allows exactly its current content-hashed URL.
    localPatterns: [{ pathname: hero, search: process.env.NODE_ENV === "production" ? `?v=${assetVersion(hero)}` : undefined }],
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
