// The site's pulse: a few public, anonymous counts the Worker keeps in Cloudflare KV (worker/pulse.ts), so the start
// page can say what other visitors are doing this week. The records and everything else stay in the tab; the only
// thing a visit sends is which place's list was opened, at most once per place per day, with no cookie and no id.
// A browser that sends Global Privacy Control or Do Not Track sends nothing at all.
import { useEffect, useState } from "react";

export interface Pulse {
  /** the ISO week the counts are for, "2026-W50" */
  week: string;
  /** lists opened this week, on every page that opens one */
  lists: number;
  /** the places whose lists were opened most this week, most first (at most 5) */
  places: { id: number; n: number }[];
  /** questions Claude answered on the site's key this week */
  answers: number;
  /** of those, how many came straight from the cache of earlier answers */
  cached: number;
}

let loaded: Promise<Pulse | null> | null = null;

const isPulse = (x: unknown): x is Pulse =>
  !!x && typeof x === "object" && typeof (x as Pulse).week === "string" && typeof (x as Pulse).lists === "number" && Array.isArray((x as Pulse).places);

/** This week's pulse, fetched once per page load; null while it loads, or when there is none (offline, no Worker). */
export function usePulse(): Pulse | null {
  const [pulse, setPulse] = useState<Pulse | null>(null);
  useEffect(() => {
    let live = true;
    loaded ??= fetch("/api/pulse", { headers: { accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : null))
      .then((x: unknown) => (isPulse(x) ? x : null))
      .catch(() => null);
    void loaded.then((p) => live && setPulse(p));
    return () => {
      live = false;
    };
  }, []);
  return pulse;
}

const SENT = "stowaway.pulse.sent";
const quiet = () =>
  typeof navigator !== "undefined" && ((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true || navigator.doNotTrack === "1");

/** Count one opened list for the pulse: at most once per place per day in this browser, and never under GPC or DNT. */
export function countList(place: number) {
  if (quiet() || !Number.isInteger(place)) return;
  const day = new Date().toISOString().slice(0, 10);
  try {
    const sent = JSON.parse(localStorage.getItem(SENT) ?? "{}") as { day?: string; places?: number[] };
    const today = sent.day === day ? (sent.places ?? []) : [];
    if (today.includes(place)) return;
    localStorage.setItem(SENT, JSON.stringify({ day, places: [...today, place] }));
  } catch {
    return; // storage refused: don't count rather than count twice
  }
  void fetch("/api/pulse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "list", place }), keepalive: true }).catch(() => {});
}
