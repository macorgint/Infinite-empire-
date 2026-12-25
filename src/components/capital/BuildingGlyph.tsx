import type { ReactNode } from "react";
import type { BuildingType } from "@/core/types";

const LIGHT = "#f6dfae";
const MID = "#d9a86c";
const SHADE = "#a9704a";
const DARK = "#2a1a22";
const TEAL = "#23817f";
const ENERGY = "#8ff5e6";
const GOLD = "#e6b04a";

/** Dessins provisoires des bâtiments, posés sur la ligne y = 54 d'un carré de 64 × 64. */
const ART: Record<BuildingType, ReactNode> = {
  estate: (
    <>
      {[[20, 44, 15], [46, 49, 12]].map(([x, y, size]) => (
        <g key={x}>
          <ellipse cx={x} cy={y} rx={size} ry={size! * 0.5} fill="#7f9a4e" />
          <ellipse cx={x} cy={y} rx={size! * 0.66} ry={size! * 0.33} fill="#c9b45e" />
          <ellipse cx={x} cy={y} rx={size! * 0.32} ry={size! * 0.16} fill={ENERGY} />
        </g>
      ))}
      <path d="M32 36V22h14v14Z" fill={LIGHT} />
      <path d="M46 36V22l5-3v14Z" fill={SHADE} />
      <path d="M31 22h15l6-4H37Z" fill={TEAL} />
    </>
  ),
  granary: [14, 32, 50].map((x) => (
    <g key={x}>
      <path d={`M${x - 8} 54V30q0-12 8-14 8 2 8 14v24Z`} fill={LIGHT} />
      <path d={`M${x + 1} 54V16q7 3 7 14v24Z`} fill={SHADE} />
      <path d={`M${x - 8} 36h16v4h-16Z`} fill={TEAL} />
      <path d={`M${x - 2} 54v-7h5v7Z`} fill={DARK} />
    </g>
  )),
  market: (
    <>
      <path d="M8 54V38h48v16Z" fill={MID} />
      {[8, 24, 40].map((x, index) => (
        <g key={x}>
          <path d={`M${x} 38l8-14 8 14Z`} fill={index === 1 ? GOLD : "#a8442c"} />
          <path d={`M${x + 8} 24l8 14h-8Z`} fill="#000" opacity=".2" />
          <path d={`M${x + 4} 54V43h8v11Z`} fill={DARK} />
          <circle cx={x + 8} cy="20" r="2.2" fill={ENERGY} stroke="none" />
        </g>
      ))}
    </>
  ),
  quarry: (
    <>
      <path d="M4 54 12 22 26 14 34 24 42 54Z" fill={SHADE} />
      <path d="M12 54V44h12V34h12V24h12l10 30Z" fill={LIGHT} />
      <path d="M12 44h12v4H12ZM24 34h12v4H24ZM36 24h12v4H36Z" fill={MID} />
      <path d="M46 54V44h10v10Z" fill={GOLD} />
      <path d="M50 24V8M50 9H34v9" stroke={DARK} strokeWidth="2" fill="none" />
      <path d="M30 18h8v6h-8Z" fill={MID} />
      <path d="M41 40v10" stroke={ENERGY} strokeWidth="2.5" />
    </>
  ),
  warehouse: (
    <>
      <path d="M6 54V32h40v22Z" fill={LIGHT} />
      <path d="M46 54V32l10-5v23Z" fill={SHADE} />
      <path d="M4 32 26 16l22 16Z" fill={TEAL} />
      <path d="M26 16h10l22 11-10 5Z" fill="#155f5e" />
      <path d="M17 54V38h18v16Z" fill={DARK} />
      <path d="M20 54v-7h6v7ZM27 54v-5h5v5Z" fill={GOLD} />
      <circle cx="26" cy="26" r="3" fill={ENERGY} />
    </>
  ),
  wells: (
    <>
      <path d="M12 54 16 40h32l4 14Z" fill={LIGHT} />
      <path d="M40 40h8l4 14h-9Z" fill={SHADE} />
      <ellipse cx="32" cy="40" rx="16" ry="5" fill="#2fb0ab" />
      <path d="M18 40V16M46 40V16" stroke={MID} strokeWidth="4" />
      <path d="M12 18 32 6l20 12Z" fill={TEAL} />
      <path d="M32 14v22" stroke={ENERGY} strokeWidth="2.5" />
      <path d="M28 26h8v7h-8Z" fill={GOLD} />
    </>
  ),
  workshop: (
    <>
      <path d="M8 54V34l14-8v8l14-8v28Z" fill={LIGHT} />
      <path d="M36 54V26l6 4v24Z" fill={SHADE} />
      <path d="M46 54V12h6v42Z" fill={MID} />
      <path d="M49 14H30v3h19Z" fill={SHADE} />
      <path d="m31 17-4 7 4 8 4-8Z" fill={ENERGY} />
      <path d="M14 54V42h10v12Z" fill={DARK} />
    </>
  ),
  irrigation: (
    <>
      {[8, 24, 40, 56].map((x) => (
        <path key={x} d={`M${x - 3} 54V30h6v24Z`} fill={MID} />
      ))}
      <path d="M4 24h56v8H4Z" fill={LIGHT} />
      <path d="M4 26h56" stroke={ENERGY} strokeWidth="3" />
      <path d="M46 32q4 10 0 20" stroke={ENERGY} strokeWidth="3" fill="none" />
    </>
  ),
  roads: (
    <>
      <path d="M22 54 29 20h6l7 34Z" fill={LIGHT} />
      <path d="M32 24v5M32 34v6M32 45v7" stroke={SHADE} strokeWidth="2" />
      <path d="M10 54 13 26l3 28ZM48 54l3-28 3 28Z" fill={GOLD} />
      <path d="M13 26v-5M51 26v-5" stroke={ENERGY} strokeWidth="2.5" />
    </>
  ),
  reservoir: (
    <>
      <path d="M4 40 18 30h28l14 10-14 14H18Z" fill={SHADE} />
      <path d="M4 37 18 27h28l14 10-14 12H18Z" fill={LIGHT} />
      <path d="m13 37 8-6h22l8 6-8 7H21Z" fill="#2fb0ab" />
      <path d="M22 36h12M30 40h12" stroke={ENERGY} strokeWidth="1.6" />
      <path d="M32 30V14" stroke={ENERGY} strokeWidth="2.5" />
    </>
  ),
  palace: (
    <>
      {[0, 1, 2, 3].map((tier) => (
        <g key={tier}>
          <path d={`M${8 + tier * 6} ${54 - tier * 9}h${30 - tier * 6}v-9H${10 + tier * 6}Z`} fill={LIGHT} />
          <path d={`M38 ${54 - tier * 9}h${18 - tier * 4}l-2-9H38Z`} fill={SHADE} />
        </g>
      ))}
      <path d="M31 53V20" stroke={ENERGY} strokeWidth="3" />
      <circle cx="33" cy="10" r="6" fill="none" stroke={GOLD} strokeWidth="2.6" />
      <circle cx="33" cy="10" r="1.8" fill={ENERGY} />
    </>
  ),
  administration: (
    <>
      <path d="M8 54V26h42v28Z" fill={LIGHT} />
      <path d="M50 54V26l6-4v28Z" fill={SHADE} />
      <path d="M6 26h45l7-5H13Z" fill={TEAL} />
      {[13, 22, 31, 40].map((x) => (
        <path key={x} d={`M${x} 54V32h4v22Z`} fill={MID} />
      ))}
      <path d="M26 54V40h6v14Z" fill={DARK} />
      <path d="M31 21v-9h10l-3 4 3 4H31" fill={GOLD} />
    </>
  ),
  temple: (
    <>
      <path d="M6 54 10 24h14l2 30ZM38 54l2-30h14l4 30Z" fill={LIGHT} />
      <path d="M20 54V24h4l2 30ZM50 54l-1-30h5l4 30Z" fill={SHADE} />
      <path d="M26 54V34h12v20Z" fill={DARK} />
      <path d="M9 24h16v-4H8ZM39 24h16l1-4H39Z" fill={TEAL} />
      <circle cx="32" cy="22" r="6" fill={GOLD} />
      <path d="M32 54V38" stroke={ENERGY} strokeWidth="3" />
    </>
  ),
  training: (
    <>
      <path d="M6 46 14 34h36l8 12-8 8H14Z" fill={MID} />
      <path d="m14 45 5-7h26l5 7-5 5H19Z" fill="#ecd29c" />
      {[14, 50].map((x) => (
        <g key={x}>
          <path d={`M${x} 40V12`} stroke={DARK} strokeWidth="2" />
          <path d={`M${x} 13h11l-3 5 3 5H${x}Z`} fill="#a8442c" />
        </g>
      ))}
      <path d="M32 47V34M27 38h10" stroke={DARK} strokeWidth="2" />
    </>
  ),
  walls: (
    <>
      <path d="M16 54V34h32v20Z" fill={MID} />
      <path d="M16 34h4v-5h5v5h5v-5h5v5h5v-5h5v5h3v5H16Z" fill={LIGHT} />
      {[4, 46].map((x) => (
        <g key={x}>
          <path d={`M${x} 54l2-34h9l3 34Z`} fill={LIGHT} />
          <path d={`M${x + 9} 54V20h2l3 34Z`} fill={SHADE} />
          <path d={`M${x + 1} 20h12v-4H${x + 1}Z`} fill={TEAL} />
        </g>
      ))}
      <path d="M27 54V42h10v12Z" fill={DARK} />
    </>
  ),
  observatory: (
    <>
      <path d="M10 54V38h44v16Z" fill={LIGHT} />
      <path d="M42 54V38h12v16Z" fill={SHADE} />
      <path d="M14 38a18 18 0 0 1 36 0Z" fill={TEAL} />
      <path d="M29 38 46 10l7 4-14 24Z" fill={GOLD} />
      <circle cx="50" cy="11" r="4" fill={ENERGY} />
      <path d="M27 54V44h9v10Z" fill={DARK} />
    </>
  ),
  sunwell: (
    <>
      <ellipse cx="32" cy="46" rx="27" ry="9" fill={SHADE} />
      <ellipse cx="32" cy="43" rx="24" ry="7.500" fill={GOLD} />
      <ellipse cx="32" cy="43" rx="14" ry="4.500" fill={ENERGY} />
      <path d="M28 42 30 16h4l2 26Z" fill={LIGHT} />
      <path d="m32 4 7 8-7 8-7-8Z" fill={ENERGY} />
      {[10, 54].map((x) => <path key={x} d={`M${x - 3} 50V30h6v20Z`} fill={MID} />)}
    </>
  ),
  foundry: (
    <>
      <path d="M6 54V34l14-8v8l14-8v8l14-8v28Z" fill={MID} />
      <path d="M48 54V12h9v42Z" fill={SHADE} />
      <path d="M46 12h13V8H46Z" fill={TEAL} />
      <path d="M12 54V43h12v11ZM29 54V43h12v11Z" fill={DARK} />
      <path d="M14 54v-7h8v7ZM31 54v-7h8v7Z" fill="#ff9a4a" />
    </>
  ),
  infirmary: (
    <>
      <path d="M8 54V32h48v22Z" fill={LIGHT} />
      <path d="M44 54V32h12v22Z" fill={SHADE} />
      <path d="M18 32a14 14 0 0 1 28 0Z" fill={TEAL} />
      <path d="M14 54V40q4-6 8 0v14ZM42 54V40q4-6 8 0v14Z" fill={DARK} />
      <path d="M32 54V37M26 43h12" stroke={ENERGY} strokeWidth="4" />
    </>
  ),
};

/** Partie dessinée seule, pour la placer aussi dans la vue de la ville. */
export function BuildingArt({ type }: { type: BuildingType }) {
  return (
    <g stroke="#5c3324" strokeWidth="1" strokeLinejoin="round">
      {ART[type]}
    </g>
  );
}

export function BuildingGlyph({ type, size = 56 }: { type: BuildingType; size?: number }) {
  return (
    <svg className="building-glyph" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <ellipse cx="32" cy="55" rx="29" ry="5" fill="#5c3324" opacity=".22" />
      <BuildingArt type={type} />
    </svg>
  );
}
