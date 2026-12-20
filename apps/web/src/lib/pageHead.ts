// What each page puts in the document head: its name in the tab ("Watch list · STOWAWAY") and its canonical
// address. index.html ships one canonical link, the start page's; without this, every page would tell search
// engines it is a copy of the start page.

/** The live site. Canonical addresses always name it, in development and previews too. */
export const SITE = "https://stowaway.byharsh.cv";

/** Every page but the start page, by path. */
export const PAGES: Record<string, string> = {
  "/judges": "For judges", "/scorecard": "The scorecard", "/engine": "The engine room", "/dashboard": "Overview", "/map": "Map of routes", "/routes": "Map of routes",
  "/watch": "Watch list", "/species": "Follow a species", "/ask": "Ask the agent", "/shortlist": "Shortlist", "/trail": "The agent's trail", "/bulletin": "Watch bulletin",
};

/** Pages with a second address: the canonical one is the first's. */
const SAME_AS: Record<string, string> = { "/routes": "/map" };

const trim = (pathname: string) => (pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname);

/** The page's name for the tab, or null for the start page, which keeps its full title. */
export function pageName(pathname: string): string | null {
  const path = trim(pathname);
  if (path === "/") return null;
  return PAGES[path] ?? (path.startsWith("/s/") ? "Watch list" : "Page not found");
}

/** The page's canonical address, or null for a page that doesn't exist. A shared list (/s/<id>) opens the watch list. */
export function canonicalUrl(pathname: string): string | null {
  const path = trim(pathname);
  if (path === "/") return `${SITE}/`;
  if (path.startsWith("/s/")) return `${SITE}/watch`;
  if (!(path in PAGES)) return null;
  return `${SITE}${SAME_AS[path] ?? path}`;
}
