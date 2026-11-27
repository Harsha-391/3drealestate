// pnpm assets — derived files from the source assets content/project.ts references.
// Phase 2 subset: room previews. Phase 4 adds WebP/mobile variants, video posters and size warnings.
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import raw from "../content/project";
import { parseProject } from "../lib/schema";

const config = parseProject(raw);
const dir = path.join("public", "projects", config.project.slug);
const newer = (a: string, b: string) => existsSync(b) && statSync(b).mtimeMs >= statSync(a).mtimeMs;

async function main() {
  const done = new Set<string>(); // rooms on different floors may share one image
  for (const room of config.rooms) {
    const src = path.join(dir, room.panorama);
    const out = path.join(dir, room.preview);
    if (done.has(out)) continue;
    done.add(out);
    if (!existsSync(src)) {
      console.warn(`skip   ${out} (missing ${src})`);
      continue;
    }
    if (newer(src, out)) {
      console.log(`keep   ${out}`);
      continue;
    }
    await sharp(src).resize({ width: 1024 }).webp({ quality: 72 }).toFile(out);
    console.log(`wrote  ${out}`);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
