"use client";

import { AnimatePresence, MotionConfig } from "motion/react";
import { useEffect, useReducer, useRef } from "react";
import Facade from "@/components/facade/Facade";
import Tour from "@/components/tour/Tour";
import TransitionOverlay from "@/components/transition/TransitionOverlay";
import { assetUrl, pathRoute, type Route } from "@/lib/routes";
import type { Config } from "@/lib/schema";
import { initialState, reduce, stateUrl } from "./machine";

export default function Experience({ config, heroUrl, initialRoute }: { config: Config; heroUrl: string; initialRoute: Route }) {
  const [state, dispatch] = useReducer(reduce, initialRoute, initialState);

  // State → URL, only when the state's own URL changes. Comparing with the address bar instead would
  // re-push a stale URL when an unrelated update (e.g. panorama ready) lands just after browser Back.
  const syncedUrl = useRef<string | null>(null);
  useEffect(() => {
    const url = stateUrl(state);
    if (syncedUrl.current !== null && url !== syncedUrl.current && url !== window.location.pathname)
      window.history.pushState(null, "", url);
    syncedUrl.current = url;
  }, [state]);

  // URL → state (browser back / forward).
  useEffect(() => {
    const onPop = () => dispatch({ type: "URL", route: pathRoute(config, window.location.pathname) ?? null });
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [config]);

  const inside = state.phase === "entering" || state.phase === "tour";

  return (
    <MotionConfig reducedMotion="user">
      <Facade
        config={config}
        heroUrl={heroUrl}
        selected={state.phase === "facade" ? state.selected : null}
        interactive={state.phase === "facade"}
        dispatch={dispatch}
      />
      <AnimatePresence onExitComplete={() => dispatch({ type: "EXIT_DONE" })}>
        {inside && (
          <Tour
            key="tour"
            config={config}
            floorId={state.floorId}
            roomId={state.roomId}
            previousRoomId={state.phase === "tour" ? state.trail[state.trail.length - 1] : undefined}
            visible={state.phase === "tour"}
            dispatch={dispatch}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {state.phase === "entering" && (
          <TransitionOverlay
            key="transition"
            floor={config.floors.find((f) => f.id === state.floorId)!}
            clipUrl={state.clip ? assetUrl(config, config.floors.find((f) => f.id === state.floorId)!.transitionVideo!) : null}
            waiting={state.clipDone && !state.panoReady}
            dispatch={dispatch}
          />
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
