// The visitor's own place: picked once, kept in this browser, used by every page of the app as its starting
// point. A page with ?place= in its address shows that place instead (shared links keep working), and picking a
// place anywhere in the app makes it the visitor's place.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePlaces, type PlaceRow } from "./data";
import { localeCountry, placeForCountry } from "./lists";
import { fetchPlace } from "./precomputed";

const KEY = "stowaway.place.v1";
const FALLBACK = "IN";

function saved(): number | null {
  try {
    const v = Number(localStorage.getItem(KEY));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

interface HomeCtx { id: number | null; place: PlaceRow | null; places: PlaceRow[] | null; setHome: (id: number) => void }
const Ctx = createContext<HomeCtx>({ id: null, place: null, places: null, setHome: () => {} });

export function HomePlaceProvider({ children }: { children: ReactNode }) {
  const places = usePlaces();
  const [id, setId] = useState<number | null>(saved);
  // no saved place yet: start on the country the browser's language names, else India
  useEffect(() => {
    if (id != null || !places) return;
    setId((placeForCountry(places, localeCountry()) ?? placeForCountry(places, FALLBACK))?.id ?? null);
  }, [id, places]);
  const setHome = useCallback((next: number) => {
    setId(next);
    try {
      localStorage.setItem(KEY, String(next));
    } catch {
      /* storage blocked: the choice lasts for this visit */
    }
  }, []);
  // the place's precomputed answers start on their way as soon as the place is known (lib/precomputed.ts)
  useEffect(() => {
    if (id != null) void fetchPlace(id);
  }, [id]);
  const place = useMemo(() => places?.find((p) => p.id === id) ?? null, [places, id]);
  const value = useMemo(() => ({ id, place, places, setHome }), [id, place, places, setHome]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useHome = () => useContext(Ctx);
