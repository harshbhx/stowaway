// The app's sections, by address: what the sidebar lists, and what a page's header names above its title.
import { Bookmark, Chat, Home, ListIcon, MapIcon, Search, Trail } from "../icons";

export const SECTIONS: { href: string; label: string; icon: typeof Home; match?: string[] }[] = [
  { href: "/dashboard", label: "Overview", icon: Home },
  { href: "/map", label: "Map of routes", icon: MapIcon, match: ["/map", "/routes"] },
  { href: "/watch", label: "Watch list", icon: ListIcon },
  { href: "/species", label: "Follow a species", icon: Search },
  { href: "/ask", label: "Ask the agent", icon: Chat },
  { href: "/shortlist", label: "Shortlist", icon: Bookmark },
  { href: "/trail", label: "Agent's trail", icon: Trail },
];

export const sectionFor = (pathname: string) => SECTIONS.find((s) => (s.match ?? [s.href]).some((m) => pathname.startsWith(m)));
