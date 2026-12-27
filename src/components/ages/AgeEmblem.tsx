import type { AgeId } from "@/core/types";

/** Un signe par âge, tracé dans un carré de 48 × 48 : de la première couronne à la flèche de crystal. */
const SIGNS: Readonly<Record<AgeId, string>> = {
  firstCrowns: "M12 32 10 17l8 6 6-10 6 10 8-6-2 15ZM12 36h24",
  greatDynasties: "M24 12v10M24 22H13v8M24 22h11v8M24 22v8M20 8h8v5h-8ZM9 30h8v6H9ZM20 30h8v6h-8ZM31 30h8v6h-8Z",
  monumentalExpansion: "M8 37 24 10l16 27ZM24 10v27M15 25h18M11.500 31h25",
  imperialConsolidation: "M10 38h28M13 38V20M20 38V20M28 38V20M35 38V20M9 20h30L24 10Z",
  scientificAwakening: "M24 9a15 15 0 1 0 0 30 15 15 0 0 0 0-30ZM9 24h30M24 9c-7 8-7 22 0 30 7-8 7-22 0-30ZM24 5v4",
  advancedCivilization: "M8 38h32M11 38V24h7v14M20 38V13h8v25M30 38V20h7v18M24 13V7M14 24v-4M33 20v-4M22 19h4M22 25h4M22 31h4",
  crystalRenaissance: "M24 6 33 18 24 42 15 18ZM15 18h18M24 6v36M8 12l3 3M40 12l-3 3M7 27h4M37 27h4",
};

export function AgeEmblem({ age, size = 56 }: { age: AgeId; size?: number }) {
  return (
    <svg className="age-emblem" viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      <circle cx="24" cy="24" r="22.500" className="age-disc" />
      <path d={SIGNS[age]} transform="translate(4.800 4.800) scale(0.800)" className="age-sign" />
    </svg>
  );
}
