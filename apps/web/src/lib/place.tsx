// The visitor's own place: picked once, kept in this browser, used by every page of the app as its starting
// point. An address with ?place= (a shared link, a link from another page) makes that place the visitor's place, as
// if picked, so the sidebar's picker and every page name it; picking a place anywhere in the app does the same.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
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

/** The place an address names (?place=), if any. */
function linked(search: string): number | null {
  const v = Number(new URLSearchParams(search).get("place"));
  return Number.isInteger(v) && v > 0 ? v : null;
}

function keep(id: number) {
  try {
    localStorage.setItem(KEY, String(id));
  } catch {
    /* storage blocked: the choice lasts for this visit */
  }
}

export function HomePlaceProvider({ children }: { children: ReactNode }) {
  const places = usePlaces();
  const { search } = useLocation();
  const link = linked(search);
  // a place named in the address wins from the first frame, so nothing names another place first
  const [id, setId] = useState<number | null>(() => link ?? saved());
  useEffect(() => {
    if (link != null) setId(link);
  }, [link]);
  // kept as the visitor's place once the places confirm it exists; an address naming no place falls back to the
  // one kept before, or the browser's country
  useEffect(() => {
    if (id == null || !places) return;
    if (!places.some((p) => p.id === id)) {
      const before = saved();
      setId(before !== id ? before : null);
    } else if (id === link) keep(id);
  }, [id, link, places]);
  // no saved place yet: start on the country the browser's language names, else India
  useEffect(() => {
    if (id != null || !places) return;
    setId((placeForCountry(places, localeCountry()) ?? placeForCountry(places, FALLBACK))?.id ?? null);
  }, [id, places]);
  const setHome = useCallback((next: number) => {
    setId(next);
    keep(next);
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
