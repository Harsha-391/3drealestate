import { z } from "zod";

const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "use lowercase letters, digits and single dashes");
// Paths are relative to public/projects/<slug>/ so a project folder can be copied as-is.
const asset = z.string().regex(/^(?!\/)(?!.*\.\.)[\w\-./]+$/, "relative path inside public/projects/<slug>/");
const text = z.string().min(1);
// Degrees: easier to read and to copy from the dev editor than radians.
const view = z.object({ yaw: z.number().min(-360).max(360), pitch: z.number().min(-90).max(90) });

export const projectSchema = z
  .object({
    project: z.object({
      slug: id,
      name: text,
      city: text,
      description: text,
      heroImage: z.object({ src: asset, width: z.number().int().positive(), height: z.number().int().positive() }),
      whatsappNumber: z.string().regex(/^\+[1-9]\d{7,14}$/, "E.164 format, e.g. +919812345678"),
      disclaimer: text,
      reraNumber: text.optional(),
    }),
    floors: z
      .array(
        z.object({
          id,
          number: z.number().int(),
          name: text,
          description: text,
          configuration: text,
          carpetArea: text,
          status: z.enum(["available", "limited", "sold"]),
          /** Points in hero-image pixels (natural size). */
          polygon: z.array(z.tuple([z.number(), z.number()])).min(3),
          transitionVideo: asset.optional(),
          plan: asset.optional(),
          startRoomId: id,
        }),
      )
      .min(1),
    rooms: z
      .array(
        z.object({
          id,
          floorId: id,
          name: text,
          panorama: asset,
          preview: asset,
          /** zoom: PSV zoom level, 0 (widest) to 100 (closest). */
          initialView: view.extend({ zoom: z.number().min(0).max(100) }),
          /** Percent of the floor plan's width / height. */
          planPosition: z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) }),
          /**
           * Horizontal degrees the image spans. 360 = full equirectangular (2:1).
           * Less = partial panorama centred on yaw 0; vertical span follows the image's aspect ratio.
           */
          coverage: z.number().min(60).max(360).default(360),
        }),
      )
      .min(1),
    links: z.array(z.object({ from: id, to: id, hotspot: view, arrivalView: view })),
  })
  .superRefine((c, ctx) => {
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });
    const dupes = (ids: string[]) => ids.filter((v, i) => ids.indexOf(v) !== i);

    for (const d of dupes(c.floors.map((f) => f.id))) issue(["floors"], `duplicate floor id "${d}"`);
    for (const d of dupes(c.rooms.map((r) => r.id))) issue(["rooms"], `duplicate room id "${d}"`);

    const rooms = new Map(c.rooms.map((r) => [r.id, r]));
    const floorIds = new Set(c.floors.map((f) => f.id));
    const { width, height } = c.project.heroImage;

    c.floors.forEach((f, i) => {
      const start = rooms.get(f.startRoomId);
      if (!start) issue(["floors", i, "startRoomId"], `unknown room "${f.startRoomId}"`);
      else if (start.floorId !== f.id) issue(["floors", i, "startRoomId"], `room "${start.id}" is on floor "${start.floorId}"`);
      if (f.polygon.some(([x, y]) => x < 0 || y < 0 || x > width || y > height))
        issue(["floors", i, "polygon"], `points must lie inside the ${width}×${height} hero image`);
    });
    c.rooms.forEach((r, i) => {
      if (!floorIds.has(r.floorId)) issue(["rooms", i, "floorId"], `unknown floor "${r.floorId}"`);
    });
    c.links.forEach((l, i) => {
      const from = rooms.get(l.from);
      const to = rooms.get(l.to);
      if (!from) issue(["links", i, "from"], `unknown room "${l.from}"`);
      if (!to) issue(["links", i, "to"], `unknown room "${l.to}"`);
      if (from && to && from.floorId !== to.floorId) issue(["links", i], `links must stay on one floor`);
      if (l.from === l.to) issue(["links", i], `a room cannot link to itself`);
    });
  });

export type ProjectInput = z.input<typeof projectSchema>;
export type Config = z.output<typeof projectSchema>;
export type Floor = Config["floors"][number];
export type Room = Config["rooms"][number];
export type Link = Config["links"][number];

export function parseProject(raw: unknown): Config {
  const r = projectSchema.safeParse(raw);
  if (!r.success) throw new Error(`content/project.ts is invalid:\n${z.prettifyError(r.error)}`);
  return r.data;
}

/** Every asset file the config references, relative to the project folder. */
export function referencedAssets(c: Config): string[] {
  return [
    c.project.heroImage.src,
    ...c.floors.flatMap((f) => [f.transitionVideo, f.plan].filter((p): p is string => !!p)),
    ...c.rooms.flatMap((r) => [r.panorama, r.preview]),
  ];
}
