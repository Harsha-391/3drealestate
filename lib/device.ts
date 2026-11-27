// Client-only device checks. Each runs once per page load.

let webgl: boolean | undefined;

/** Probes with a throwaway context and releases it straight away (browsers cap live contexts). */
export function hasWebGL() {
  if (webgl === undefined) {
    const gl = document.createElement("canvas").getContext("webgl2") ?? document.createElement("canvas").getContext("webgl");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    webgl = !!gl;
  }
  return webgl;
}

type Connection = { saveData?: boolean; effectiveType?: string };

/** Clips are skipped for reduced motion, data saver and slow connections: those get the simple fade. */
export function clipsAllowed() {
  const c = (navigator as Navigator & { connection?: Connection }).connection;
  return (
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    !c?.saveData &&
    !["slow-2g", "2g", "3g"].includes(c?.effectiveType ?? "")
  );
}

const clips = new Map<string, HTMLVideoElement>();

/**
 * One <video> per clip, created on hover / first tap so it starts buffering early, and reused for
 * playback so the buffered data isn't thrown away. Muted + playsinline is what lets it autoplay.
 */
export function clipElement(url: string) {
  let v = clips.get(url);
  if (!v) {
    v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.setAttribute("muted", "");
    v.setAttribute("playsinline", "");
    v.setAttribute("aria-hidden", "true");
    v.src = url;
    clips.set(url, v);
  }
  return v;
}
