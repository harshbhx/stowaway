// On a narrow screen the page is one long column: what a tap on the map opens (the "From <place>" card in the
// route panel) can sit screens below it. This brings the card into view once it has rendered.
import { NARROW } from "../ui/app/AppPage";

export function revealPicked(selector = ".picked") {
  if (typeof window === "undefined" || !window.matchMedia(NARROW).matches) return;
  const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let tries = 0;
  const look = () => {
    const el = document.querySelector<HTMLElement>(selector);
    if (el) el.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" });
    else if (tries++ < 30) requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}
