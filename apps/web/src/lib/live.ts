// The daily early-signals check, for the judges and scorecard pages. The snapshot that shipped with the site
// (/live-snapshot.json, a static file) is shown first; /api/live-score (worker/live.ts, the daily value from KV) replaces
// it when it answers. Neither blocks the page: until one arrives there is a placeholder, and if both fail, nothing.
import { useEffect, useState } from "react";
import { readLive, type Live } from "../../worker/live";

export type { Live, LiveSignal } from "../../worker/live";

let loaded: Promise<Live | null> | null = null;
let first: Promise<Live | null> | null = null;

const get = (url: string, source: Live["source"]) =>
  fetch(url, { headers: { accept: "application/json" } })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => readLive(j, source))
    .catch(() => null);

/** The snapshot when it arrives, then the daily value when that arrives. `undefined` while nothing has; `null` when both failed. */
export function useLive(): Live | null | undefined {
  const [live, setLive] = useState<Live | null | undefined>(undefined);
  useEffect(() => {
    let on = true;
    first ??= get("/live-snapshot.json", "snapshot");
    loaded ??= get("/api/live-score", "daily");
    let got = false;
    void first.then((s) => {
      if (on && s && !got) setLive(s);
    });
    void loaded.then(async (d) => {
      got = !!d;
      const s = await first;
      if (on) setLive(d ?? s);
    });
    return () => {
      on = false;
    };
  }, []);
  return live;
}
