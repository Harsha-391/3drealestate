"use client";

import Image from "next/image";
import { AnimatePresence } from "motion/react";
import { useEffect, useRef, type Dispatch } from "react";
import type { Event } from "@/components/experience/machine";
import { clipElement, clipsAllowed } from "@/lib/device";
import { assetUrl } from "@/lib/routes";
import type { Config, Floor } from "@/lib/schema";
import FloorPanel, { STATUS_LABEL, levelLabel } from "./FloorPanel";

type Props = { config: Config; heroUrl: string; selected: string | null; interactive: boolean; dispatch: Dispatch<Event> };

export default function Facade({ config, heroUrl, selected, interactive, dispatch }: Props) {
  const { project, floors } = config;
  const { width: W, height: H } = project.heroImage;
  const pointer = useRef("mouse");
  const listButtons = useRef(new Map<string, HTMLButtonElement>());
  const exploreButton = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);
  const selectedFloor = floors.find((f) => f.id === selected) ?? null;

  const pending = useRef<{ id: string; timer: number } | null>(null);
  const cancelHover = () => {
    if (pending.current) window.clearTimeout(pending.current.timer);
    pending.current = null;
  };
  const select = (floorId: string | null) => {
    cancelHover();
    if (floorId && floorId !== selected) warm(floors.find((f) => f.id === floorId)!);
    dispatch({ type: "SELECT", floorId });
  };
  // On hover / first tap: fetch the viewer code and start buffering this floor's clip.
  const warm = (f: Floor) => {
    void import("@/components/tour/psv");
    if (f.transitionVideo && clipsAllowed()) clipElement(assetUrl(config, f.transitionVideo));
  };
  // Hover intent: with a panel open, crossing another floor on the way to the panel must not switch it.
  const hover = (id: string) => {
    if (!selected || selected === id) return select(id);
    if (pending.current?.id === id) return;
    cancelHover();
    pending.current = { id, timer: window.setTimeout(() => select(id), 120) };
  };
  const enter = (f: Floor) =>
    dispatch({ type: "ENTER", floorId: f.id, roomId: f.startRoomId, clip: !!f.transitionVideo && clipsAllowed() });
  const close = () => {
    const id = selected;
    closing.current = true; // returning focus to the list must not reopen the panel
    select(null);
    if (id && document.activeElement?.closest("#floor-panel")) listButtons.current.get(id)?.focus();
    closing.current = false;
  };

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Below lg the panel is a bottom sheet: slide the hero up so the chosen floor stays in view above it.
  // Reads window only once a floor is selected, which never happens during server rendering.
  let shift = 0;
  let visibleRight = W; // right edge of the visible image (cropped, minus the desktop panel), in hero pixels
  if (selectedFloor) {
    const s = Math.max(window.innerWidth / W, window.innerHeight / H);
    const panel = window.innerWidth >= 1024 ? 400 : 0;
    visibleRight = (window.innerWidth - panel - (window.innerWidth - W * s) / 2) / s;
    if (window.innerWidth < 1024) {
      const ys = selectedFloor.polygon.map((p) => p[1]);
      const centre = (window.innerHeight - H * s) / 2 + ((Math.min(...ys) + Math.max(...ys)) / 2) * s;
      shift = Math.max(0, centre - window.innerHeight * 0.2);
    }
  }

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-neutral-300" inert={!interactive}>
      <div
        className="absolute inset-0 transition-transform duration-500 ease-calm"
        style={shift ? { transform: `translateY(${-shift}px)` } : undefined}
      >
      <Image
        src={heroUrl}
        alt={`${project.name}, exterior`}
        fill
        preload
        // object-fit: cover can render the image wider than the viewport (portrait), so size by both axes.
        sizes={`max(100vw, ${((W / H) * 100).toFixed(2)}vh)`}
        className="object-cover"
      />

      {/* Same viewBox as the image and "slice" = object-fit: cover, so polygons stay aligned at every size. */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        aria-hidden
        onClick={(e) => e.target === e.currentTarget && select(null)}
      >
        {floors.map((f) => {
          const on = f.id === selected;
          return (
            <g key={f.id}>
              <polygon
                data-floor={f.id}
                points={f.polygon.map((p) => p.join(",")).join(" ")}
                // Accent tint, not white: white vanishes on pale stone and glass.
                fillOpacity={on ? 0.42 : 0}
                stroke="#fff"
                strokeOpacity={on ? 0.95 : 0}
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
                className="cursor-pointer fill-accent transition-[fill-opacity,stroke-opacity] duration-300 ease-calm"
                // Move, not enter: a pointer already resting here when hydration finishes still selects.
                // Repeat selects of the same floor are no-ops in the reducer.
                onPointerMove={(e) => e.pointerType !== "touch" && hover(f.id)}
                onPointerLeave={() => pending.current?.id === f.id && cancelHover()}
                onPointerDown={(e) => (pointer.current = e.pointerType)}
                // Touch: first tap selects, the panel button enters. Mouse: click enters.
                onClick={() => (pointer.current === "touch" ? select(f.id) : enter(f))}
              />
              {on && <FloorTag floor={f} maxX={visibleRight} />}
            </g>
          );
        })}
      </svg>
      </div>

      <header
        className={`absolute left-4 top-[max(1rem,env(safe-area-inset-top))] max-w-[calc(100%-2rem)] bg-paper px-5 py-4 transition-opacity duration-300 md:left-8 md:top-8 md:max-w-md md:px-6 md:py-5 ${
          selectedFloor ? "max-lg:pointer-events-none max-lg:opacity-0" : ""
        }`}
      >
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-muted">{project.city}</p>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight md:text-4xl">{project.name}</h1>
        <p className="mt-2 text-sm leading-snug text-muted">{project.description}</p>
      </header>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-black/45 to-transparent" />
      <div className="absolute inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] flex flex-col-reverse items-start gap-3 md:inset-x-8 md:bottom-8 md:flex-row md:items-center md:justify-between">
        <nav aria-label="Floors" className="flex items-stretch bg-paper">
          <span className="flex items-center px-3 text-[11px] font-medium uppercase tracking-[0.2em] text-muted">Floors</span>
          <ul className="flex">
            {floors.map((f) => (
              <li key={f.id} className="border-l border-rule">
                <button
                  ref={(el) => void (el ? listButtons.current.set(f.id, el) : listButtons.current.delete(f.id))}
                  type="button"
                  aria-label={`${levelLabel(f)}, ${f.name}, ${STATUS_LABEL[f.status]}`}
                  aria-expanded={f.id === selected}
                  aria-controls="floor-panel"
                  onFocus={() => !closing.current && select(f.id)}
                  onMouseEnter={() => select(f.id)}
                  onClick={() => {
                    select(f.id);
                    requestAnimationFrame(() => exploreButton.current?.focus());
                  }}
                  className={`grid h-11 w-11 place-items-center text-sm font-medium tabular-nums transition-colors duration-200 ${
                    f.id === selected ? "bg-ink text-paper" : "hover:bg-neutral-100"
                  }`}
                >
                  {String(f.number).padStart(2, "0")}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <p className="text-sm text-white" aria-hidden>
          <span className="pointer-coarse:hidden">Hover a floor to explore. Click to step inside.</span>
          <span className="pointer-fine:hidden">Tap a floor to explore.</span>
        </p>
      </div>

      <AnimatePresence>
        {selectedFloor && (
          <FloorPanel
            config={config}
            floor={selectedFloor}
            exploreRef={exploreButton}
            onClose={close}
            onEnter={() => enter(selectedFloor)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function FloorTag({ floor, maxX }: { floor: Floor; maxX: number }) {
  const xs = floor.polygon.map((p) => p[0]);
  const ys = floor.polygon.map((p) => p[1]);
  const x = Math.min(Math.max(...xs), maxX) - 24;
  const y = (Math.min(...ys) + Math.max(...ys)) / 2;
  return (
    <g transform={`translate(${x} ${y})`} pointerEvents="none">
      <rect x={-140} y={-26} width={140} height={52} fill="#fff" />
      <text x={-70} y={9} textAnchor="middle" fontSize={24} fontWeight={600} letterSpacing={2} fill="#111">
        {levelLabel(floor).toUpperCase()}
      </text>
    </g>
  );
}
