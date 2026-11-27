// pnpm placeholders
// Generates sample assets for every file content/project.ts references that does not exist yet.
// Existing files are never overwritten (real assets live here too): delete a file to regenerate it.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import raw from "../content/project";
import { parseProject, type Config, type Room } from "../lib/schema";

const config = parseProject(raw);
const dir = path.join("public", "projects", config.project.slug);
const FONT = "Arial, Helvetica, sans-serif";

async function write(rel: string, make: () => Promise<Buffer> | Buffer | string) {
  const file = path.join(dir, rel);
  if (existsSync(file)) return console.log(`keep   ${file}`);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, await make());
  console.log(`wrote  ${file}`);
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

// ---------- Hero: a simple two-face building whose floors match the sample polygons ----------
function heroSvg(c: Config) {
  const { width: W, height: H } = c.project.heroImage;
  const ground = 1240;
  const side = (y: number) => 800 + (y - 800) * 0.85; // side face recedes toward a horizon at y=800
  const levels = [1240, 1060, 880, 700, 520]; // slab heights, ground up
  const parts: string[] = [];

  for (let i = 0; i < levels.length - 1; i++) {
    const bot = levels[i];
    const top = levels[i + 1];
    parts.push(`<polygon points="760,${side(top)} 1000,${top} 1000,${bot} 760,${side(bot)}" fill="#aaa59c"/>`);
    parts.push(`<rect x="1000" y="${top}" width="800" height="${bot - top}" fill="#cfcac2"/>`);
    for (let b = 0; b < 5; b++) {
      const x = 1000 + b * 160 + 22;
      const glass = i === 0 ? "#5d676d" : "#76838b";
      parts.push(`<rect x="${x}" y="${top + 34}" width="116" height="${bot - top - 60}" fill="${glass}"/>`);
    }
    for (const [x0, x1] of [[790, 870], [900, 975]]) {
      const k0 = (x0 - 760) / 240;
      const k1 = (x1 - 760) / 240;
      const yAt = (y: number, k: number) => side(y) + (y - side(y)) * k;
      parts.push(
        `<polygon points="${x0},${yAt(top + 34, k0)} ${x1},${yAt(top + 34, k1)} ${x1},${yAt(bot - 26, k1)} ${x0},${yAt(bot - 26, k0)}" fill="#66727a"/>`,
      );
    }
    parts.push(`<rect x="1000" y="${top - 5}" width="800" height="10" fill="#ebe8e3"/>`);
    parts.push(`<polygon points="760,${side(top) - 4} 1000,${top - 5} 1000,${top + 5} 760,${side(top) + 4}" fill="#d2cec7"/>`);
  }
  // Roof parapet
  parts.push(`<rect x="1000" y="496" width="800" height="24" fill="#e2dfda"/>`);
  parts.push(`<polygon points="760,${side(496)} 1000,496 1000,520 760,${side(520)}" fill="#c4bfb7"/>`);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9d1d6"/><stop offset="1" stop-color="#eceeef"/></linearGradient>
    <pattern id="hatch" width="48" height="48" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="24" height="48" fill="#000" opacity="0.035"/></pattern>
  </defs>
  <rect width="${W}" height="${ground}" fill="url(#sky)"/>
  <rect y="${ground}" width="${W}" height="${H - ground}" fill="#b4afa6"/>
  ${parts.join("\n  ")}
  <rect width="${W}" height="${H}" fill="url(#hatch)"/>
  <text x="${W / 2}" y="300" text-anchor="middle" font-family="${FONT}" font-size="76" font-weight="700" letter-spacing="14" fill="#000" opacity="0.28">PLACEHOLDER HERO</text>
  <text x="${W / 2}" y="356" text-anchor="middle" font-family="${FONT}" font-size="28" fill="#000" opacity="0.4">Replace public/projects/${c.project.slug}/${c.project.heroImage.src} · 16:9, at least 2560 px wide</text>
</svg>`;
}

// ---------- Panorama: labelled equirectangular grid. yaw 0 = image centre, yaw grows to the right ----------
const HUES = ["#d9d4cc", "#cfd8d3", "#d6d0da", "#d2d9e0", "#dcd6c8"];

function panoSvg(c: Config, room: Room, index: number) {
  const W = 6000;
  const H = 3000;
  const x = (yaw: number) => ((((yaw + 180) % 360) + 360) % 360) * (W / 360);
  const y = (pitch: number) => (90 - pitch) * (H / 180);
  const p: string[] = [];

  p.push(`<rect width="${W}" height="${H}" fill="${HUES[index % HUES.length]}"/>`);
  p.push(`<rect y="${y(-28)}" width="${W}" height="${H - y(-28)}" fill="#000" opacity="0.08"/>`); // floor band
  p.push(`<rect width="${W}" height="${y(50)}" fill="#fff" opacity="0.35"/>`); // ceiling band

  for (let yaw = -180; yaw < 180; yaw += 15) {
    const strong = yaw % 90 === 0;
    p.push(`<line x1="${x(yaw)}" y1="0" x2="${x(yaw)}" y2="${H}" stroke="#000" stroke-opacity="${strong ? 0.35 : 0.12}" stroke-width="${strong ? 5 : 2}"/>`);
    if (yaw % 30 === 0)
      p.push(`<text x="${x(yaw) + 12}" y="${y(4)}" font-family="${FONT}" font-size="52" fill="#000" opacity="0.6">yaw ${yaw}°</text>`);
  }
  for (let pitch = -75; pitch <= 75; pitch += 15) {
    p.push(`<line x1="0" y1="${y(pitch)}" x2="${W}" y2="${y(pitch)}" stroke="#000" stroke-opacity="${pitch === 0 ? 0.45 : 0.12}" stroke-width="${pitch === 0 ? 6 : 2}"/>`);
    if (pitch !== 0)
      for (const yaw of [-165, -75, 15, 105])
        p.push(`<text x="${x(yaw)}" y="${y(pitch) - 10}" font-family="${FONT}" font-size="40" fill="#000" opacity="0.45">pitch ${pitch > 0 ? "+" : ""}${pitch}°</text>`);
  }

  for (const link of c.links.filter((l) => l.from === room.id)) {
    const to = c.rooms.find((r) => r.id === link.to)!;
    const cx = x(link.hotspot.yaw);
    const half = (11 * W) / 360;
    const door = `<rect x="${cx - half}" y="${y(22)}" width="${2 * half}" height="${y(-38) - y(22)}" fill="#fff" fill-opacity="0.55" stroke="#111" stroke-width="6"/>
      <text x="${cx}" y="${y(25)}" text-anchor="middle" font-family="${FONT}" font-size="64" font-weight="700" fill="#111">DOOR → ${esc(to.name.toUpperCase())}</text>`;
    // Drawn three times so a door near yaw ±180 wraps across the image seam.
    for (const dx of [-W, 0, W]) p.push(`<g transform="translate(${dx} 0)">${door}</g>`);
  }

  for (const yaw of [-135, -45, 45, 135]) {
    p.push(`<text x="${x(yaw)}" y="${y(50)}" text-anchor="middle" font-family="${FONT}" font-size="150" font-weight="700" fill="#000" opacity="0.55">${esc(room.name.toUpperCase())}</text>`);
    p.push(`<text x="${x(yaw)}" y="${y(43)}" text-anchor="middle" font-family="${FONT}" font-size="54" letter-spacing="8" fill="#000" opacity="0.45">PLACEHOLDER PANORAMA · ${esc(room.id)}</text>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${p.join("")}</svg>`;
}

// ---------- Floor plan: one labelled box per room, centred on its planPosition ----------
function planSvg(c: Config, floorId: string) {
  const floor = c.floors.find((f) => f.id === floorId)!;
  const boxes = c.rooms
    .filter((r) => r.floorId === floorId)
    .map((r) => {
      const [w, h] = /balcony|terrace/i.test(r.name) ? [520, 90] : /living/i.test(r.name) ? [400, 200] : [260, 220];
      const cx = (r.planPosition.x / 100) * 1000;
      const cy = (r.planPosition.y / 100) * 700;
      return `<rect x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" fill="none" stroke="#111" stroke-width="4"/>
  <text x="${cx}" y="${cy + 8}" text-anchor="middle" font-family="${FONT}" font-size="26" fill="#111">${esc(r.name)}</text>`;
    });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 700" width="1000" height="700">
  <rect width="1000" height="700" fill="#fff"/>
  <text x="20" y="40" font-family="${FONT}" font-size="22" letter-spacing="4" fill="#888">PLACEHOLDER PLAN · LEVEL ${String(floor.number).padStart(2, "0")}</text>
  ${boxes.join("\n  ")}
</svg>`;
}

// ---------- Transition clip: push into the floor on the hero, cross-fade into the start room's first view ----------
async function clip(floorId: string, out: string) {
  const floor = config.floors.find((f) => f.id === floorId)!;
  const room = config.rooms.find((r) => r.id === floor.startRoomId)!;
  const hero = path.join(dir, config.project.heroImage.src);
  const pano = path.join(dir, room.panorama);
  const xs = floor.polygon.map((p) => p[0]);
  const ys = floor.polygon.map((p) => p[1]);
  // Hero is upscaled 2× before zoompan (it moves in whole pixels; 2× hides the stepping).
  const cx = Math.min(...xs) + Math.max(...xs);
  const cy = Math.min(...ys) + Math.max(...ys);
  // Last frame = the viewer's opening view, rendered with the same rectilinear projection (ffmpeg v360).
  // PSV's vertical fov = 90 - 60 × zoom/100 (default min/max fov); the clip fills the screen by height, so
  // matching the vertical fov lines the two up on any screen up to 16:9.
  const { width: pw = 1, height: ph = 1 } = await sharp(pano).metadata();
  const vfov = 90 - (60 * room.initialView.zoom) / 100;
  const hfov = (2 * Math.atan(Math.tan((vfov * Math.PI) / 360) * (16 / 9)) * 180) / Math.PI;
  const fullW = 2 * Math.round((pw * 360) / room.coverage / 2); // a partial image is padded to a full sphere
  const { yaw, pitch } = room.initialView;
  const N = 105; // 3.5 s push at 30 fps, then 1 s cross-fade into 2 s of the room = 4.5 s
  const fc = [
    `[0:v]scale=iw*2:-1,zoompan=z='1+1.6*(1-cos(PI*on/${N}))/2':x='max(0,min(iw-iw/zoom,${cx}-iw/zoom/2))':y='max(0,min(ih-ih/zoom,${cy}-ih/zoom/2))':d=${N}:s=1920x1080:fps=30,setsar=1[a]`,
    `[1:v]pad=${fullW}:${Math.max(fullW / 2, ph)}:(ow-iw)/2:(oh-ih)/2,v360=input=e:output=flat:yaw=${yaw}:pitch=${pitch}:h_fov=${hfov.toFixed(3)}:v_fov=${vfov}:w=1920:h=1080,setsar=1,fps=30[b]`,
    `[a][b]xfade=transition=fade:duration=1:offset=2.5,scale=out_range=tv,format=yuv420p[v]`,
  ].join(";");
  const args = ["-y", "-v", "error", "-i", hero, "-loop", "1", "-t", "2", "-i", pano, "-filter_complex", fc, "-map", "[v]"];
  const enc = ["-an", "-pix_fmt", "yuv420p", "-color_range", "tv", "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-profile:v", "high", "-movflags", "+faststart", out];
  const r = spawnSync("ffmpeg", [...args, ...enc], { stdio: "inherit" });
  if (r.status !== 0) throw new Error(`ffmpeg failed for ${out}`);
}

async function main() {
  await write(config.project.heroImage.src, () => sharp(Buffer.from(heroSvg(config))).jpeg({ quality: 82 }).toBuffer());
  for (const [i, room] of config.rooms.entries()) {
    await write(room.panorama, () => sharp(Buffer.from(panoSvg(config, room, i))).jpeg({ quality: 80 }).toBuffer());
  }
  for (const floor of config.floors) if (floor.plan) await write(floor.plan, () => planSvg(config, floor.id));

  const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;
  for (const floor of config.floors) {
    if (!floor.transitionVideo) continue;
    const out = path.join(dir, floor.transitionVideo);
    if (existsSync(out)) console.log(`keep   ${out}`);
    else if (!hasFfmpeg) console.warn(`skip   ${out} (install ffmpeg to generate sample clips)`);
    else {
      await clip(floor.id, out);
      console.log(`wrote  ${out}`);
    }
  }
  console.log('Next: "pnpm assets" makes the previews.');
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
