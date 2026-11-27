import { routeUrl, type Route } from "@/lib/routes";

// One source of truth for the whole experience. Events that don't fit the current phase are
// ignored, which is what makes repeat clicks during transitions harmless.
export type State =
  | { phase: "facade"; selected: string | null }
  | { phase: "entering"; floorId: string; roomId: string; clip: boolean; clipDone: boolean; panoReady: boolean }
  | { phase: "tour"; floorId: string; roomId: string; trail: string[] }
  | { phase: "exiting"; floorId: string };

export type Event =
  | { type: "SELECT"; floorId: string | null }
  | { type: "ENTER"; floorId: string; roomId: string; clip: boolean }
  | { type: "CLIP_DONE" } // ended, failed or blocked
  | { type: "PANO_SETTLED" } // loaded or failed; the tour shows its own fallback
  | { type: "SKIP" }
  | { type: "GO_ROOM"; roomId: string }
  | { type: "BACK" }
  | { type: "EXIT" }
  | { type: "EXIT_DONE" }
  | { type: "URL"; route: Route }; // browser back / forward

export const initialState = (route: Route): State =>
  route ? { phase: "tour", ...route, trail: [] } : { phase: "facade", selected: null };

export function reduce(s: State, e: Event): State {
  switch (e.type) {
    case "SELECT":
      return s.phase === "facade" && s.selected !== e.floorId ? { ...s, selected: e.floorId } : s;
    case "ENTER":
      return s.phase === "facade"
        ? { phase: "entering", floorId: e.floorId, roomId: e.roomId, clip: e.clip, clipDone: !e.clip, panoReady: false }
        : s;
    case "CLIP_DONE":
      return s.phase === "entering" ? settle({ ...s, clipDone: true }) : s;
    case "PANO_SETTLED":
      return s.phase === "entering" ? settle({ ...s, panoReady: true }) : s;
    case "SKIP":
      return s.phase === "entering" ? settle({ ...s, clipDone: true, panoReady: true }) : s;
    case "GO_ROOM":
      return s.phase === "tour" && e.roomId !== s.roomId ? { ...s, roomId: e.roomId, trail: [...s.trail, s.roomId] } : s;
    case "BACK":
      if (s.phase !== "tour") return s;
      return s.trail.length
        ? { ...s, roomId: s.trail[s.trail.length - 1], trail: s.trail.slice(0, -1) }
        : { phase: "exiting", floorId: s.floorId };
    case "EXIT":
      return s.phase === "tour" || s.phase === "entering" ? { phase: "exiting", floorId: s.floorId } : s;
    case "EXIT_DONE":
      return s.phase === "exiting" ? { phase: "facade", selected: null } : s;
    case "URL":
      return fromUrl(s, e.route);
  }
}

function settle(s: Extract<State, { phase: "entering" }>): State {
  return s.clipDone && s.panoReady ? { phase: "tour", floorId: s.floorId, roomId: s.roomId, trail: [] } : s;
}

function fromUrl(s: State, route: Route): State {
  if (!route) return s.phase === "tour" || s.phase === "entering" ? { phase: "exiting", floorId: s.floorId } : s;
  if (s.phase === "tour" && s.floorId === route.floorId) {
    if (s.roomId === route.roomId) return s;
    const last = s.trail[s.trail.length - 1];
    return last === route.roomId
      ? { ...s, roomId: last, trail: s.trail.slice(0, -1) }
      : { ...s, roomId: route.roomId, trail: [...s.trail, s.roomId] };
  }
  // A URL that points inside a floor always lands directly in the tour: no clip.
  return { phase: "tour", ...route, trail: [] };
}

/** The URL each state should show. Exiting already belongs to the facade. */
export const stateUrl = (s: State) =>
  routeUrl(s.phase === "entering" || s.phase === "tour" ? { floorId: s.floorId, roomId: s.roomId } : null);
