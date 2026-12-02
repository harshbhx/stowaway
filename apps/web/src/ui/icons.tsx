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
