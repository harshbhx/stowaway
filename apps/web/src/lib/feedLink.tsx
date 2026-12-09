// The early-signals feed for a place (worker/feeds.ts): its address, a <link rel="alternate"> in the page head so feed
// readers and browsers find it, and the "Follow this list" control that shows and copies the address.
import { useEffect } from "react";

export const feedPath = (place: number | null | undefined) => (place ? `/feeds/${place}.xml` : "/feeds/all.xml");

/** Puts <link rel="alternate" type="application/atom+xml"> for the place in the page head while the page is open. */
export function useFeedLink(place: number | null | undefined, name?: string | null) {
  useEffect(() => {
    if (!place) return;
    const link = document.createElement("link");
    link.rel = "alternate";
    link.type = "application/atom+xml";
    link.title = `STOWAWAY early signals: ${name ?? `place ${place}`}`;
    link.href = `${location.origin}${feedPath(place)}`;
    document.head.appendChild(link);
    return () => link.remove();
  }, [place, name]);
}
