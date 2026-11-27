// Runs before `dev` and `build`: schema + cross-references + every referenced file on disk.
import { existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import raw from "../content/project";
import { parseProject, referencedAssets } from "../lib/schema";

async function main() {
  const config = parseProject(raw); // throws with a readable list of schema problems
  const dir = path.join("public", "projects", config.project.slug);
  const problems: string[] = [];

  for (const file of referencedAssets(config)) {
    if (!existsSync(path.join(dir, file))) problems.push(`missing asset: ${path.join(dir, file)}`);
  }

  // Polygons are drawn in hero pixels, so the declared size must be the real size.
  const hero = path.join(dir, config.project.heroImage.src);
  if (existsSync(hero)) {
    const { width, height } = await sharp(hero).metadata();
    const want = config.project.heroImage;
    if (width !== want.width || height !== want.height)
      problems.push(`heroImage is ${width}×${height} on disk but ${want.width}×${want.height} in content/project.ts`);
  }

  if (problems.length) {
    console.error(`Content check failed:\n  - ${problems.join("\n  - ")}\nRun "pnpm placeholders" to generate sample assets.`);
    process.exit(1);
  }
  console.log(`Content OK: ${config.floors.length} floors, ${config.rooms.length} rooms, ${config.links.length} links.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
