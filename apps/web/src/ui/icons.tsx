// Icons Astryx's semantic set doesn't name. Each is a plain SVG component, so <Icon icon={Globe} /> sizes and colours it.
import type { SVGProps } from "react";

const make = (d: string) =>
  function Glyph(props: SVGProps<SVGSVGElement>) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
        <path d={d} />
      </svg>
    );
  };

export const ArrowRight = make("M5 12h14m-6-6 6 6-6 6");
export const ArrowLeft = make("M19 12H5m6-6-6 6 6 6");
export const Layers = make("M12 3 2 8l10 5 10-5zM2 13l10 5 10-5M2 18l10 5 10-5");
export const Sun = make("M12 4V2m0 20v-2m8-8h2M2 12h2m13.7-5.7 1.4-1.4M4.9 19.1l1.4-1.4m0-11.4L4.9 4.9m14.2 14.2-1.4-1.4M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z");
export const Moon = make("M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z");
export const FileIcon = make("M14 3H6v18h12V7zM14 3v4h4");
export const Bolt = make("M13 3 4 14h7l-1 7 9-11h-7z");
export const Route = make("M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 15V9a4 4 0 0 1 4-4h6M18 9v6a4 4 0 0 1-4 4H8");
export const Pin = make("M12 21s-7-6.1-7-11a7 7 0 1 1 14 0c0 4.9-7 11-7 11zM12 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z");
export const Undo = make("M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3");
export const Agent = make("M9 3h6M12 3v3M5 8h14v11H5zM9 13h.01M15 13h.01M9 17h6");
export const Lock = make("M6 11h12v10H6zM8 11V7a4 4 0 1 1 8 0v4");
export const Globe = make("M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18");
export const Download = make("M12 4v11m0 0-4-4m4 4 4-4M5 20h14");
export const LinkIcon = make("M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1");
export const Play = make("M7 5v14l11-7z");
export const Leaf = make("M5 19c0-8 5-13 14-14 0 9-5 14-13 14zM5 19c2-4 5-7 9-9");
export const Shield = make("M12 3 5 6v6c0 4.4 3 7.6 7 9 4-1.4 7-4.6 7-9V6z");
export const Github = make("M9 19c-4 1.2-4-2-6-2.5M15 21v-3.2c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1-.3-3.4 1.3a12 12 0 0 0-6.4 0C6.4 3.1 5.4 3.4 5.4 3.4a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.8c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21");
export const Home = make("M3 11 12 4l9 7M5 10v10h5v-6h4v6h5V10");
export const MapIcon = make("M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14");
export const ListIcon = make("M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01");
export const Search = make("M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5");
export const Bookmark = make("M6 3h12v18l-6-4-6 4z");
export const Chat = make("M4 5h16v11H9l-5 4z");
export const Book = make("M4 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6a3 3 0 0 0-3 3");
export const Gavel = make("M14 4l6 6M11 7l6 6M8 10l5-5 6 6-5 5zM3 21l7-7");
export const Check = make("M5 12l5 5 9-10");
export const Close = make("M6 6l12 12M18 6 6 18");
export const Help = make("M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01");
export const Flag = make("M5 21V4h11l-2 4 2 4H5");
export const Trail = make("M3 12a9 9 0 1 0 2.6-6.4L3 8M3 3v5h5M12 7v5l3.5 2");
export const Printer =make("M7 9V3h10v6M7 18H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M7 14h10v7H7z");
export const PanelLeft = make("M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM9.5 4v16");
export const KeyIcon = make("M14.5 4a5.5 5.5 0 1 1-5.2 7.3L3 17.6V21h3.4v-2.2h2.2v-2.2h2.2l1.3-1.3A5.5 5.5 0 0 1 14.5 4zM16.5 8.5h.01");
export const Sparkle = make("M12 3v4M12 17v4M3 12h4M17 12h4M6.3 6.3l2.5 2.5M15.2 15.2l2.5 2.5M6.3 17.7l2.5-2.5M15.2 8.8l2.5-2.5");
