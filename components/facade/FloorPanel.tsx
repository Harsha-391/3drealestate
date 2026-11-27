"use client";

import { motion } from "motion/react";
import type { RefObject } from "react";
import type { Config, Floor } from "@/lib/schema";

export const STATUS_LABEL: Record<Floor["status"], string> = {
  available: "Available",
  limited: "Limited availability",
  sold: "Sold out",
};

export const levelLabel = (f: Floor) => `Level ${String(f.number).padStart(2, "0")}`;

type Props = {
  config: Config;
  floor: Floor;
  exploreRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onEnter: () => void;
};

export default function FloorPanel({ config, floor, exploreRef, onClose, onEnter }: Props) {
  const rows: [string, string][] = [
    ["Configuration", floor.configuration],
    ["Carpet area", floor.carpetArea],
    ["Availability", STATUS_LABEL[floor.status]],
  ];

  return (
    <motion.aside
      id="floor-panel"
      aria-labelledby="floor-panel-title"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="fixed z-10 flex flex-col overflow-y-auto bg-paper p-5 max-lg:inset-x-0 max-lg:bottom-0 max-lg:max-h-[62dvh] max-lg:border-t max-lg:border-rule max-lg:pb-[max(1.25rem,env(safe-area-inset-bottom))] md:px-8 lg:right-0 lg:top-0 lg:h-dvh lg:w-[400px] lg:border-l lg:border-rule lg:p-10"
    >
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-muted">{levelLabel(floor)}</p>
        <button type="button" onClick={onClose} aria-label="Close floor details" className="-mr-2 grid h-10 w-10 place-items-center hover:bg-neutral-100">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M3 3l10 10M13 3L3 13" />
          </svg>
        </button>
      </div>

      <h2 id="floor-panel-title" className="mt-1 font-display text-2xl font-semibold tracking-tight lg:text-3xl">
        {floor.name}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted lg:mt-3">{floor.description}</p>

      <dl className="mt-5 border-t border-rule text-sm lg:mt-8">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 border-b border-rule py-2.5 lg:py-3">
            <dt className="text-muted">{k}</dt>
            <dd className="text-right">
              {k === "Availability" && <StatusMark status={floor.status} />}
              {v}
            </dd>
          </div>
        ))}
      </dl>

      <button
        ref={exploreRef}
        type="button"
        onClick={onEnter}
        className="mt-5 flex h-12 shrink-0 items-center justify-between rounded-ui bg-accent px-5 text-sm font-medium text-paper transition-colors duration-200 hover:bg-ink"
      >
        Explore this floor
        <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M0 6h16M11 1l5 5-5 5" />
        </svg>
      </button>

      <p className="mt-4 text-[11px] leading-relaxed text-muted lg:mt-6 lg:text-xs">
        <span className="font-medium text-ink">Indicative information.</span> {config.project.disclaimer}
        {config.project.reraNumber && <span className="mt-2 block">RERA: {config.project.reraNumber}</span>}
      </p>
    </motion.aside>
  );
}

function StatusMark({ status }: { status: Floor["status"] }) {
  const style = { available: "bg-accent", limited: "border border-accent", sold: "bg-neutral-300" }[status];
  return <span aria-hidden className={`mr-2 inline-block h-2 w-2 align-middle ${style}`} />;
}
