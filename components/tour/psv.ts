// Loaded with import() only when a tour opens, so the viewer library and its CSS stay out of the first page load.
import "@photo-sphere-viewer/core/index.css";
import "@photo-sphere-viewer/markers-plugin/index.css";

import { Viewer } from "@photo-sphere-viewer/core";
import { MarkersPlugin } from "@photo-sphere-viewer/markers-plugin";
import { VisibleRangePlugin } from "@photo-sphere-viewer/visible-range-plugin";
import { assetUrl } from "@/lib/routes";
import type { Config, Room } from "@/lib/schema";

export { Viewer, MarkersPlugin };

const deg = (d: number) => `${d}deg`;
export const position = (v: { yaw: number; pitch: number }) => ({ yaw: deg(v.yaw), pitch: deg(v.pitch) });

/** Panorama definition. A partial image is placed on the sphere centred on yaw 0 and the view is locked to it. */
export function panorama(c: Config, room: Room) {
  const path = assetUrl(c, room.panorama);
  if (room.coverage >= 360) return path;
  return {
    path,
    data: (img: HTMLImageElement) => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const fullWidth = 2 * Math.round((w * 360) / room.coverage / 2);
      const fullHeight = Math.max(fullWidth / 2, h);
      return { fullWidth, fullHeight, croppedWidth: w, croppedHeight: h, croppedX: (fullWidth - w) / 2, croppedY: Math.round((fullHeight - h) / 2) };
    },
  };
}

export function hotspotHtml(label: string) {
  const safe = label.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return `<div class="hotspot"><span class="hotspot-ring"></span><span class="hotspot-label">${safe}</span></div>`;
}

export function createViewer(container: HTMLElement, c: Config, room: Room) {
  return new Viewer({
    container,
    panorama: panorama(c, room),
    defaultYaw: deg(room.initialView.yaw),
    defaultPitch: deg(room.initialView.pitch),
    defaultZoomLvl: room.initialView.zoom,
    navbar: false, // custom controls live in the tour UI
    loadingTxt: "",
    canvasBackground: "transparent", // the room preview shows through until the texture is ready
    keyboard: "always",
    touchmoveTwoFingers: false,
    mousewheelCtrlKey: false,
    plugins: [MarkersPlugin, VisibleRangePlugin.withConfig({ usePanoData: true })],
  });
}

/** PSV disposes three.js but keeps the WebGL context alive until GC; browsers cap live contexts (~16). */
export function destroyViewer(viewer: Viewer) {
  const canvas = viewer.container.querySelector("canvas");
  const gl = canvas?.getContext("webgl2") ?? canvas?.getContext("webgl");
  viewer.destroy();
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
}
