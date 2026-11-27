"use client";

import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";
import type { Config } from "@/lib/schema";
import type { Viewer } from "./psv";

type Psv = typeof import("./psv");

type Props = {
  config: Config;
  roomId: string;
  viewerRef: RefObject<Viewer | null>;
  /** First panorama loaded (true) or failed (false). */
  onSettled: (ok: boolean) => void;
  onHotspot: (roomId: string) => void;
};

export default function TourViewer({ config, roomId, viewerRef, onSettled, onHotspot }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const psv = useRef<Psv | null>(null);
  const shown = useRef<string | null>(null); // room currently on screen
  const run = useRef(0); // latest room switch wins
  const busy = useRef(false); // hotspot clicks during a switch are ignored
  const failed = useRef(false); // the room on screen failed to load: no zoom animation, no cross-fade
  const [ready, setReady] = useState(false);

  const roomOf = (id: string) => config.rooms.find((r) => r.id === id)!;

  const showMarkers = (m: Psv, viewer: Viewer, id: string) => {
    viewer.getPlugin<InstanceType<Psv["MarkersPlugin"]>>(m.MarkersPlugin).setMarkers(
      config.links
        .filter((l) => l.from === id)
        .map((l) => ({
          id: `${l.from}>${l.to}`,
          position: m.position(l.hotspot),
          html: m.hotspotHtml(roomOf(l.to).name),
          data: { to: l.to },
        })),
    );
    // Warm the cache for every room one step away.
    for (const l of config.links.filter((l) => l.from === id))
      viewer.textureLoader.preloadPanorama(m.panorama(config, roomOf(l.to))).catch(() => {});
  };

  const mount = useEffectEvent((m: Psv, el: HTMLDivElement) => {
    const room = roomOf(roomId);
    const viewer = m.createViewer(el, config, room);
    viewerRef.current = viewer;
    shown.current = room.id;
    viewer.getPlugin<InstanceType<Psv["MarkersPlugin"]>>(m.MarkersPlugin).addEventListener("select-marker", ({ marker }) => {
      if (!busy.current) onHotspot((marker.data as { to: string }).to);
    });
    viewer.addEventListener(
      "ready",
      () => {
        showMarkers(m, viewer, room.id);
        setReady(true);
        onSettled(true);
      },
      { once: true },
    );
    viewer.addEventListener(
      "panorama-error",
      () => {
        // The first room failed: still allow switching rooms, so the room list can rescue the visit.
        failed.current = true;
        setReady(true);
        onSettled(false);
      },
      { once: true },
    );
    return viewer;
  });
  const fail = useEffectEvent(() => onSettled(false));
  const report = useEffectEvent((ok: boolean) => onSettled(ok));

  useEffect(() => {
    let viewer: Viewer | undefined;
    let cancelled = false;
    import("./psv")
      .then((m) => {
        if (cancelled || !container.current) return;
        psv.current = m;
        viewer = mount(m, container.current);
      })
      .catch(fail); // chunk failed to load
    return () => {
      cancelled = true;
      if (viewer) psv.current?.destroyViewer(viewer);
      viewerRef.current = null;
    };
  }, [viewerRef]);

  // Room switch: zoom toward the door, then cross-fade into the next room already facing its arrival view.
  useEffect(() => {
    const viewer = viewerRef.current;
    const m = psv.current;
    if (!ready || !viewer || !m || shown.current === roomId) return;
    const from = shown.current!;
    shown.current = roomId;
    const token = ++run.current;
    busy.current = true;
    const to = roomOf(roomId);
    const link = config.links.find((l) => l.from === from && l.to === roomId);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    (async () => {
      viewer.getPlugin<InstanceType<Psv["MarkersPlugin"]>>(m.MarkersPlugin).clearMarkers();
      if (link && !calm && !failed.current)
        await viewer.animate({ ...m.position(link.hotspot), zoom: Math.min(100, viewer.getZoomLevel() + 35), speed: 450 });
      if (token !== run.current) return;
      await viewer.setPanorama(m.panorama(config, to), {
        position: m.position(link?.arrivalView ?? to.initialView),
        zoom: to.initialView.zoom,
        transition: failed.current ? false : { speed: calm ? 250 : 650, rotation: false, effect: "fade" },
        showLoader: false,
      });
      if (token !== run.current) return;
      failed.current = false;
      showMarkers(m, viewer, roomId);
      busy.current = false;
      report(true);
    })().catch(() => {
      if (token !== run.current) return;
      failed.current = true;
      busy.current = false;
      report(false);
    });
    // roomOf/config are stable for the life of the tour
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, ready, viewerRef]);

  // isolate: PSV's internal z-indexes must never climb above the tour's own controls.
  return <div ref={container} className="absolute inset-0 isolate" />;
}
