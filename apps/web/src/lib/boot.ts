// The first paint is drawn by index.html, in the page's own layout. Once the app's first page has painted,
// that boot layer fades out over it, so the swap reads as one picture coming into focus, not two screens.
import { useEffect } from "react";

declare global {
  interface Window {
    __bootDone?: () => void;
  }
}

/** Fade the boot layer out after the next two frames: by then the page under it has painted. */
export function bootDone() {
  requestAnimationFrame(() => requestAnimationFrame(() => window.__bootDone?.()));
}

/** Rendered with a page: when the page commits (after its code has loaded), the boot layer goes. */
export function Booted() {
  useEffect(bootDone, []);
  return null;
}
