import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Content hash of a file in public/. next/image caches optimised images by URL for at least 4 hours,
 * so a replaced hero.jpg would keep showing the old picture unless its URL changes with its content.
 */
export const assetVersion = (publicUrl: string) =>
  createHash("sha1").update(readFileSync(path.join(process.cwd(), "public", publicUrl))).digest("hex").slice(0, 10);
