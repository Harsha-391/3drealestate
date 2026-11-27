"use client";

import { motion } from "motion/react";
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, type Dispatch, type ReactNode } from "react";
import type { Event } from "@/components/experience/machine";
import { STATUS_LABEL, levelLabel } from "@/components/facade/FloorPanel";
import { hasWebGL } from "@/lib/device";
import { assetUrl } from "@/lib/routes";
import type { Config } from "@/lib/schema";
import type { Viewer } from "./psv";
import TourViewer from "./TourViewer";

type Props = {
  config: Config;
  floorId: string;
  roomId: string;
  previousRoomId?: string;
  /** False while entering: the tour loads invisibly under the transition overlay. */
  visible: boolean;
  dispatch: Dispatch<Event>;
};

const noSubscribe = () => () => {};

export default function Tour({ config, floorId, roomId, previousRoomId, visible, dispatch }: Props) {
  const floor = config.floors.find((f) => f.id === floorId)!;
  const room = config.rooms.find((r) => r.id === roomId)!;
  const rooms = config.rooms.filter((r) => r.floorId === floorId);
  const previous = config.rooms.find((r) => r.id === previousRoomId);

  const viewerRef = useRef<Viewer | null>(null);
  const section = useRef<HTMLElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [mode, setMode] = useState<"normal" | "fullscreen" | "immersive">("normal");
  const [roomsOpen, setRoomsOpen] = useState(false);
  // The server renders the viewer; a device without WebGL switches to still images after hydration.
  const webgl = useSyncExternalStore(noSubscribe, hasWebGL, () => true);
  const still = useRef<HTMLImageElement>(null);

  const settle = (ok: boolean) => {
    setStatus(ok ? "ready" : "error");
    dispatch({ type: "PANO_SETTLED" });
  };
  // A still image can finish loading before hydration attaches onLoad.
  const checkStill = useEffectEvent(() => {
    if (still.current?.complete && still.current.naturalWidth) settle(true);
  });
  useEffect(() => checkStill(), [webgl, roomId]);

  const go = (id: string) => {
    setRoomsOpen(false);
    dispatch({ type: "GO_ROOM", roomId: id });
  };
  const zoom = (delta: number) => {
    const v = viewerRef.current;
    if (v) v.animate({ zoom: Math.max(0, Math.min(100, v.getZoomLevel() + delta)), speed: 300 });
  };
  // Real fullscreen on the whole tour layer (so our controls stay visible). Where the API is missing
  // (iPhone Safari), fall back to an immersive mode that hides the interface around the panorama.
  const toggleFullscreen = () => {
    if (document.fullscreenEnabled) {
      if (document.fullscreenElement) document.exitFullscreen();
      else section.current?.requestFullscreen().catch(() => setMode("immersive"));
    } else setMode((m) => (m === "immersive" ? "normal" : "immersive"));
  };

  useEffect(() => {
    if (visible) backButton.current?.focus({ preventScroll: true });
  }, [visible]);

  useEffect(() => {
    const onChange = () => setMode(document.fullscreenElement ? "fullscreen" : "normal");
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []);

  const chrome = mode === "immersive" ? "pointer-events-none opacity-0" : "opacity-100";

  return (
    <motion.section
      ref={section}
      aria-label={`${room.name}, ${levelLabel(floor)}`}
      className="fixed inset-0 z-20 overflow-hidden bg-ink text-ink"
      inert={!visible}
      // A deep link starts visible with no fade-in, so the first paint is the room, not an empty frame.
      initial={visible ? false : { opacity: 0 }}
      animate={{ opacity: visible ? 1 : 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Low-res preview under the canvas: instant context while the full image loads. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- decorative placeholder, sized by CSS */}
      <img
        src={assetUrl(config, room.preview)}
        alt=""
        aria-hidden
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${status === "ready" ? "opacity-0" : "opacity-100"}`}
      />
      {webgl ? (
        // A failed load leaves PSV drawing an empty white sphere: hide it so the room preview shows instead.
        <div className={`absolute inset-0 ${status === "error" ? "invisible" : ""}`}>
          <TourViewer config={config} roomId={roomId} viewerRef={viewerRef} onHotspot={go} onSettled={settle} />
        </div>
      ) : (
        // No WebGL: a still-image gallery with the same rooms, list and details.
        // eslint-disable-next-line @next/next/no-img-element -- the panorama file itself, shown as a still
        <img
          key={room.id}
          ref={still}
          src={assetUrl(config, room.panorama)}
          alt={`${room.name}, ${levelLabel(floor)}`}
          onLoad={() => settle(true)}
          onError={() => settle(false)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}

      {!webgl && (
        <aside
          className={`absolute right-4 top-[max(1rem,env(safe-area-inset-top))] max-w-64 bg-paper px-4 py-3 text-xs leading-relaxed md:right-8 md:top-8 ${mode === "immersive" ? "hidden" : ""}`}
        >
          <p className="font-medium">Still images</p>
          <p className="text-muted">This device can&apos;t show the 360° view.</p>
          <p className="mt-2">
            {floor.configuration} · {floor.carpetArea} · {STATUS_LABEL[floor.status]}
          </p>
        </aside>
      )}

      {status !== "ready" && (
        <p role="status" className="absolute left-1/2 top-1/2 -translate-1/2 bg-paper px-4 py-2 text-sm">
          {status === "loading" ? "Loading room…" : "This room couldn't be loaded. You can still pick another room or exit."}
        </p>
      )}

      <header className={`absolute left-4 top-[max(1rem,env(safe-area-inset-top))] flex max-w-[calc(100%-2rem)] gap-px transition-opacity duration-300 md:left-8 md:top-8 ${chrome}`}>
        <button
          ref={backButton}
          type="button"
          onClick={() => dispatch({ type: "BACK" })}
          aria-label={previous ? `Back to ${previous.name}` : "Back to the building"}
          className="grid w-12 shrink-0 place-items-center bg-paper hover:bg-neutral-100"
        >
          <Icon d="M14 5L7 12l7 7" />
        </button>
        <div className="min-w-0 bg-paper px-4 py-2.5">
          <p className="truncate text-[11px] font-medium uppercase tracking-[0.2em] text-muted">
            {levelLabel(floor)} · {floor.name}
          </p>
          <h2 className="truncate font-display text-lg font-semibold tracking-tight md:text-xl">{room.name}</h2>
        </div>
      </header>

      <nav
        aria-label="Rooms"
        className={`absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 flex w-60 flex-col-reverse bg-paper transition-opacity duration-300 max-lg:w-auto md:left-8 md:bottom-8 ${chrome}`}
      >
        <button
          type="button"
          aria-expanded={roomsOpen}
          onClick={() => setRoomsOpen((o) => !o)}
          className="flex h-11 items-center gap-2 px-4 text-sm font-medium lg:hidden"
        >
          Rooms
          <Icon d={roomsOpen ? "M6 9l6 6 6-6" : "M6 15l6-6 6 6"} size={14} />
        </button>
        <div className={`${roomsOpen ? "max-lg:w-60" : "max-lg:hidden"}`}>
          {floor.plan && (
            <div className="relative border-b border-rule">
              {/* eslint-disable-next-line @next/next/no-img-element -- SVG plan, no optimisation needed */}
              <img src={assetUrl(config, floor.plan)} alt={`Floor plan, ${levelLabel(floor)}`} className="block w-full" />
              {rooms.map((r) => (
                <span
                  key={r.id}
                  aria-hidden
                  style={{ left: `${r.planPosition.x}%`, top: `${r.planPosition.y}%` }}
                  className={`absolute size-3 -translate-1/2 transition-colors duration-300 ${
                    r.id === roomId ? "bg-accent outline-4 outline-accent/25" : "border border-ink/50 bg-paper"
                  }`}
                />
              ))}
            </div>
          )}
          <ul className="py-1">
            {rooms.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  aria-current={r.id === roomId ? "location" : undefined}
                  onClick={() => go(r.id)}
                  className="flex w-full items-center gap-3 px-4 py-2 text-left text-[13px] hover:bg-neutral-100"
                >
                  <span aria-hidden className={`size-2 shrink-0 ${r.id === roomId ? "bg-accent" : "border border-ink/40"}`} />
                  <span className={r.id === roomId ? "font-medium" : ""}>{r.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <div className="absolute bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 flex gap-px md:bottom-8 md:right-8">
        <Control label="Zoom out" onClick={() => zoom(-20)} hidden={mode === "immersive"}>
          <Icon d="M5 12h14" />
        </Control>
        <Control label="Zoom in" onClick={() => zoom(20)} hidden={mode === "immersive"}>
          <Icon d="M12 5v14M5 12h14" />
        </Control>
        <Control label={mode === "normal" ? "Fullscreen" : "Exit fullscreen"} onClick={toggleFullscreen}>
          <Icon d={mode === "normal" ? "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" : "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"} />
        </Control>
        <Control label="Exit tour" onClick={() => dispatch({ type: "EXIT" })} hidden={mode === "immersive"}>
          <Icon d="M6 6l12 12M18 6L6 18" />
        </Control>
      </div>
    </motion.section>
  );
}

function Control({ label, onClick, hidden, children }: { label: string; onClick: () => void; hidden?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`grid h-11 w-11 place-items-center bg-paper hover:bg-neutral-100 ${hidden ? "hidden" : ""}`}
    >
      {children}
    </button>
  );
}

function Icon({ d, size = 18 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square">
      <path d={d} />
    </svg>
  );
}
