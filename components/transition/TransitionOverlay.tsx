"use client";

import { motion } from "motion/react";
import { useEffect, useRef, type Dispatch } from "react";
import type { Event } from "@/components/experience/machine";
import { levelLabel } from "@/components/facade/FloorPanel";
import { clipElement } from "@/lib/device";
import type { Floor } from "@/lib/schema";

const SLOW_START_MS = 2500;

type Props = {
  floor: Floor;
  /** null = no clip (none configured, reduced motion, data saver, slow connection): simple fade. */
  clipUrl: string | null;
  /** The clip is over but the panorama isn't ready yet. */
  waiting: boolean;
  dispatch: Dispatch<Event>;
};

// Sits above the (still invisible) tour while the first panorama loads underneath. When the state
// machine moves to "tour", this fades out as the tour fades in: the cross-fade.
export default function TransitionOverlay({ floor, clipUrl, waiting, dispatch }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const skip = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    skip.current?.focus({ preventScroll: true });
    if (!clipUrl || !box.current) return;

    const v = clipElement(clipUrl);
    v.className = "absolute inset-0 h-full w-full object-cover transition-opacity duration-300";
    v.style.opacity = "0"; // stays hidden until frames actually play, so a failure never flashes black
    v.currentTime = 0;
    box.current.appendChild(v);

    let over = false;
    const finish = (keepLastFrame: boolean) => {
      if (over) return;
      over = true;
      window.clearTimeout(slow);
      if (!keepLastFrame) {
        v.pause();
        v.style.opacity = "0";
      }
      dispatch({ type: "CLIP_DONE" });
    };
    const ended = () => finish(true); // the last frame matches the room's first view: hold it
    const failed = () => finish(false);
    const playing = () => {
      window.clearTimeout(slow);
      v.style.opacity = "1";
    };
    const slow = window.setTimeout(failed, SLOW_START_MS); // slow network: don't make people wait for a clip

    v.addEventListener("playing", playing);
    v.addEventListener("ended", ended);
    v.addEventListener("error", failed);
    v.play().catch(failed); // autoplay blocked

    return () => {
      window.clearTimeout(slow);
      v.removeEventListener("playing", playing);
      v.removeEventListener("ended", ended);
      v.removeEventListener("error", failed);
      v.pause();
      v.remove();
    };
  }, [clipUrl, dispatch]);

  return (
    <motion.div
      className="fixed inset-0 z-30"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
    >
      {!clipUrl && <div className="absolute inset-0 bg-black/25" />}
      <div ref={box} className="absolute inset-0" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-linear-to-t from-black/50 to-transparent" />

      <motion.div
        className="absolute bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-4 text-white md:bottom-10 md:left-8"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <p className="font-display text-4xl font-semibold tracking-tight md:text-6xl">{levelLabel(floor)}</p>
        <p className="mt-2 text-[11px] font-medium uppercase tracking-[0.2em] md:text-xs">Entering residence</p>
        <p role="status" className="mt-3 min-h-5 text-sm">
          {waiting ? "Loading room…" : ""}
        </p>
      </motion.div>

      <button
        ref={skip}
        type="button"
        onClick={() => dispatch({ type: "SKIP" })}
        className="absolute bottom-[max(1.5rem,env(safe-area-inset-bottom))] right-4 h-11 bg-paper px-5 text-sm font-medium text-ink hover:bg-neutral-100 md:bottom-10 md:right-8"
      >
        Skip
      </button>
    </motion.div>
  );
}
