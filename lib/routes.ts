import type { Config } from "./schema";

/** null = facade. */
export type Route = { floorId: string; roomId: string } | null;

export const routeUrl = (r: Route) => (r ? `/floor/${r.floorId}/${r.roomId}` : "/");

/** undefined = not a valid URL for this project. */
export function parseRoute(c: Config, segments: string[] | undefined): Route | undefined {
  if (!segments?.length) return null;
  const [kind, floorId, roomId, ...rest] = segments;
  if (kind !== "floor" || rest.length) return undefined;
  const room = c.rooms.find((r) => r.id === roomId && r.floorId === floorId);
  return room ? { floorId: room.floorId, roomId: room.id } : undefined;
}

export const pathRoute = (c: Config, pathname: string) => parseRoute(c, pathname.split("/").filter(Boolean));

export const assetUrl = (c: Config, path: string) => `/projects/${c.project.slug}/${path}`;
