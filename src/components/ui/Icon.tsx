import type { ReactNode } from "react";
import type { DispatchCategory, ResourceId, ViewId } from "@/core/types";

export type IconName =
  | ResourceId
  | ViewId
  | DispatchCategory
  | "plus"
  | "minus"
  | "home"
  | "close"
  | "locate"
  | "lock"
  | "people"
  | "check"
  | "alert"
  | "back"
  | "hourglass"
  | "forward"
  | "terrain"
  | "stability"
  | "tile"
  | "play"
  | "pause"
  | "covert"
  | "calendar"
  | "scroll"
  | "heart"
  | "mind"
  | "crown"
  | "gear";

const soft = { fill: "currentColor", fillOpacity: 0.28 };
const solid = { fill: "currentColor", stroke: "none" };

/** Pictogrammes provisoires, tracés dans un carré de 24 × 24. */
const PATHS: Record<IconName, ReactNode> = {
  ages: (
    <>
      <path d="M3 20h18M5 20v-5h4v5M10 20V10h4v10M15 20V5h4v15" {...soft} />
      <path d="M3 20h18M5 20v-5h4v5M10 20V10h4v10M15 20V5h4v15M17 2v3" />
    </>
  ),
  crown: (
    <>
      <path d="M4 17 3 7l5 4 4-6 4 6 5-4-1 10Z" {...soft} />
      <path d="M4 17 3 7l5 4 4-6 4 6 5-4-1 10ZM4 20h16" />
    </>
  ),
  exploration: (
    <>
      <circle cx="12" cy="12" r="9" {...soft} />
      <path d="m15.8 8.200-2.300 5.300-5.300 2.300 2.300-5.300Z" fill="currentColor" stroke="none" />
      <path d="M12 3v2.200M12 18.800V21M3 12h2.200M18.800 12H21" />
    </>
  ),
  technology: (
    <>
      <path d="M12 3 5 7v10l7 4 7-4V7Z" {...soft} />
      <circle cx="12" cy="12" r="2.600" {...solid} />
      <path d="M12 3v6.400M5 7l4.800 3.500M19 7l-4.800 3.500M5 17l4.800-3.500M19 17l-4.800-3.500M12 21v-6.400" />
    </>
  ),
  gear: (
    <>
      <path d="m10.200 3-.5 2.300-1.700 1-2.300-.7-1.800 3.100 1.700 1.600v2l-1.700 1.600 1.800 3.100 2.300-.7 1.700 1 .5 2.300h3.600l.5-2.300 1.700-1 2.300.7 1.800-3.100-1.700-1.600v-2l1.700-1.600-1.800-3.100-2.300.7-1.700-1-.5-2.300Z" {...soft} />
      <circle cx="12" cy="11.300" r="2.700" />
    </>
  ),
  play: <path d="M7 4.500v15l12-7.500Z" {...solid} />,
  pause: <path d="M7 5h3.500v14H7ZM13.500 5H17v14h-3.500Z" {...solid} />,
  covert: (
    <>
      <path d="M3 9.500c3-1.500 6-2 9-2s6 .5 9 2c0 5-2.500 8-5.500 8-2 0-2.500-2-3.500-2s-1.500 2-3.500 2C5.500 17.500 3 14.500 3 9.500Z" {...soft} />
      <path d="M6.500 11.500c1.300-.6 2.600-.4 3.700.6M17.500 11.500c-1.300-.6-2.600-.4-3.700.6" />
    </>
  ),
  calendar: (
    <>
      <path d="M4 6h16v14H4Z" {...soft} />
      <path d="M4 10.500h16M8 3.500V8M16 3.500V8M8 14h2M14 14h2M8 17h2" />
    </>
  ),
  scroll: (
    <>
      <path d="M6 3.500h12v17H6Z" {...soft} />
      <path d="M9 8h6M9 12h6M9 16h3.500" />
    </>
  ),
  heart: <path d="M12 20c-5-3.800-8-6.800-8-10.500C4 7 5.800 5 8.200 5c1.600 0 3 .9 3.800 2.300C12.800 5.900 14.200 5 15.800 5 18.200 5 20 7 20 9.500c0 3.700-3 6.700-8 10.500Z" {...soft} />,
  mind: (
    <>
      <path d="M12 3a7 7 0 0 0-4 12.700V18h8v-2.300A7 7 0 0 0 12 3Z" {...soft} />
      <path d="M9.500 21h5M12 8v4M10 10h4" />
    </>
  ),
  gold: (
    <>
      <circle cx="12" cy="12" r="9" {...soft} />
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 5.2v1.6M12 17.2v1.6M5.2 12h1.6M17.2 12h1.6M7.2 7.2l1.1 1.1M15.7 15.7l1.1 1.1M16.8 7.2l-1.1 1.1M8.3 15.7l-1.1 1.1" />
    </>
  ),
  food: (
    <>
      <path d="M12 22V8" />
      <path d="M12 9c-2-1.4-2-4.6 0-7 2 2.4 2 5.6 0 7Z" {...soft} />
      <path d="M12 13.500c-3 .2-5-1.5-5.2-4.7 3-.2 5 1.5 5.2 4.700ZM12 13.500c3 .2 5-1.5 5.2-4.7-3-.2-5 1.5-5.2 4.700Z" {...soft} />
      <path d="M12 18.500c-3 .2-5-1.5-5.2-4.7 3-.2 5 1.5 5.2 4.700ZM12 18.500c3 .2 5-1.5 5.2-4.7-3-.2-5 1.5-5.2 4.700Z" {...soft} />
    </>
  ),
  water: (
    <>
      <path d="M12 2.500c4 5 6.5 8.3 6.5 12a6.5 6.5 0 0 1-13 0c0-3.7 2.5-7 6.5-12Z" {...soft} />
      <path d="M8.5 14.500a3.5 3.5 0 0 0 3 3.5" />
    </>
  ),
  stone: (
    <>
      <path d="M3 9.5 12 5l9 4.5-9 4.500Z" {...soft} />
      <path d="M3 9.500V16l9 4.5 9-4.500V9.500M12 14v6.5" />
      <path d="M7.5 11.800v6.4" />
    </>
  ),
  influence: (
    <>
      <path d="M9 22V9.500C9 5 11 2.5 14 2.500s4.5 2 4.5 4.300S17 10.5 15 10.500s-2.5-1.3-2.5-2.5" />
      <path d="M6.5 13h5M6.5 16.500h5" />
    </>
  ),
  crystals: (
    <>
      <path d="m12 2 5 6-5 14L7 8Z" {...soft} />
      <path d="M7 8h10M12 2v20" />
      <path d="m18.5 12 2.5 3-3.5 7M5.5 12 3 15l3.5 7" />
    </>
  ),
  map: (
    <>
      <path d="M3 5.5 9 3l6 2.500L21 3v15.500L15 21l-6-2.500L3 21Z" {...soft} />
      <path d="M9 3v15.500M15 5.500V21" />
    </>
  ),
  capital: (
    <>
      <path d="M2.5 20 12 7l9.5 13Z" {...soft} />
      <path d="m12 7 3 13" />
      <circle cx="12" cy="3.4" r="1.5" {...solid} />
    </>
  ),
  provinces: (
    <>
      <path d="M6 21V8a6 6 0 0 1 12 0v13Z" {...soft} />
      <path d="M3.5 21h17M9 10h6M9 13.500h6M9 17h3.5" />
    </>
  ),
  economy: (
    <>
      <path d="M9 3h6M9.8 3v3.500C7 8 5.8 10.2 5.8 12.500c0 3.5 2.7 6 4.2 8.500h4c1.5-2.5 4.2-5 4.2-8.5 0-2.3-1.2-4.5-4-6V3" {...soft} />
      <path d="M6.3 11h11.400M9.8 5C6 4 4.5 6.5 6.8 9M14.2 5c3.8-1 5.3 1.5 3 4" />
    </>
  ),
  dynasty: (
    <>
      <path d="M4 18 3 8l5 4 4-8 4 8 5-4-1 10Z" {...soft} />
      <path d="M4 21h16" />
    </>
  ),
  government: (
    <>
      <path d="M3 21h18M4.500 9h15L12 3.500Z" {...soft} />
      <path d="M6.5 9.500V18M10.200 9.500V18M13.800 9.500V18M17.500 9.500V18M4.500 18h15" />
    </>
  ),
  military: (
    <>
      <path d="M12 2.500c3 2 5.5 2.5 7.5 2.5 0 8-2 13-7.5 16.500C6.5 18 4.5 13 4.5 5c2 0 4.5-.5 7.5-2.500Z" {...soft} />
      <path d="M12 7v9M8.5 10.500h7" />
    </>
  ),
  diplomacy: (
    <>
      <path d="M6 3h12v11H6Z" {...soft} />
      <path d="M9 6.500h6M9 9.500h4" />
      <circle cx="12" cy="16.5" r="2.8" {...soft} />
      <path d="m10.5 19-1 3 2.5-1.3 2.5 1.3-1-3" />
    </>
  ),
  chronicle: (
    <>
      <path d="M6.5 5.500h11v13h-11Z" {...soft} />
      <path d="M4 5.500a2 2 0 0 1 2-2h12a2 2 0 0 1 0 4H6a2 2 0 0 1-2-2ZM4 18.500a2 2 0 0 1 2-2h12a2 2 0 0 1 0 4H6a2 2 0 0 1-2-2Z" />
      <path d="M9.5 10.500h5M9.5 13.500h3" />
    </>
  ),
  court: <path d="M4 18 3 8l5 4 4-8 4 8 5-4-1 10ZM4 21h16" />,
  trade: (
    <>
      <path d="M12 3v17M7 20.500h10M4 7h16" />
      <path d="M4 7 1.8 13h4.400ZM20 7l-2.2 6h4.400Z" {...soft} />
    </>
  ),
  war: <path d="M4 3c6 1 11 5 13 12M20 3C14 4 9 8 7 15M14 17l5-3M10 17l-5-3M17 16l3 5M7 16l-3 5" />,
  works: (
    <>
      <path d="M3 21h18M5 21v-5h14v5M7.5 16v-5h9v5M10 11V6h4v5" />
    </>
  ),
  omen: (
    <>
      <path d="M2 12c3-5 6.3-7 10-7s7 2 10 7c-3 4-6 6-10 6S5 16 2 12Z" {...soft} />
      <circle cx="12" cy="11.5" r="2.8" {...solid} />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  home: (
    <>
      <circle cx="12" cy="12" r="6.5" />
      <path d="M12 2v5M12 17v5M2 12h5M17 12h5" />
      <circle cx="12" cy="12" r="1.5" {...solid} />
    </>
  ),
  close: <path d="m6 6 12 12M18 6 6 18" />,
  locate: (
    <>
      <path d="M12 22c4.5-5.5 7-8.8 7-12.500a7 7 0 0 0-14 0C5 13.2 7.5 16.5 12 22Z" {...soft} />
      <circle cx="12" cy="9.5" r="2.5" />
    </>
  ),
  lock: (
    <>
      <path d="M5.5 11h13v9.500h-13Z" {...soft} />
      <path d="M8.5 11V7.500a3.5 3.5 0 0 1 7 0V11" />
    </>
  ),
  check: <path d="m4.5 12.500 5 5L19.5 7" />,
  alert: (
    <>
      <path d="M12 3 2.5 20h19Z" {...soft} />
      <path d="M12 9.500v5M12 17.200v.1" />
    </>
  ),
  hourglass: (
    <>
      <path d="M6 3h12M6 21h12" />
      <path d="M7.5 3v4c0 2.5 4.5 3.5 4.5 5s-4.5 2.5-4.5 5v4h9v-4c0-2.5-4.5-3.5-4.5-5s4.5-2.5 4.5-5V3Z" {...soft} />
    </>
  ),
  terrain: (
    <>
      <path d="m2 20 7-13 4 7 2.5-4L22 20Z" {...soft} />
      <path d="m7 10.700 2 1.600 2-1.600" />
    </>
  ),
  stability: (
    <>
      <path d="M12 4v15M7.5 20.500h9M4 7.500h16" />
      <path d="M12 4 9.5 7.500h5Z" {...solid} />
      <path d="M2 15a3.5 3.5 0 0 0 7 0L5.500 8.500ZM15 15a3.5 3.5 0 0 0 7 0l-3.500-6.500Z" {...soft} />
    </>
  ),
  tile: (
    <>
      <path d="m12 2.500 8.200 4.750v9.500L12 21.500l-8.200-4.750v-9.500Z" {...soft} />
      <path d="M8 14.500 12 9l4 5.500" />
    </>
  ),
  forward: <path d="m5 5 7 7-7 7M13 5l7 7-7 7" />,
  back: <path d="M20 12H5M11 5l-7 7 7 7" />,
  people: (
    <>
      <circle cx="9" cy="8" r="3.5" {...soft} />
      <path d="M2.5 20c0-4 2.5-6.5 6.5-6.500s6.5 2.5 6.5 6.500M15 4.800a3.5 3.5 0 0 1 0 6.400M17.5 14c2.5.8 4 3 4 6" />
    </>
  ),
};

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}
