import raw from "@/content/project";
import { assetVersion } from "./asset-version";
import { assetUrl } from "./routes";
import { parseProject } from "./schema";

// Server-only: parsed once at build. Client components receive `config` as props so Zod stays out of their bundle.
export const config = parseProject(raw);

const hero = assetUrl(config, config.project.heroImage.src);
export const heroUrl = `${hero}?v=${assetVersion(hero)}`;
