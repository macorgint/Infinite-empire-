import type { ReactNode } from "react";
import type { TechBranch, Technology } from "@/core/types";

/** Signe de chaque tradition scientifique, tracé dans un carré de 24 × 24. */
const SIGNS: Record<TechBranch, ReactNode> = {
  energy: <><circle cx="12" cy="12" r="3.500" /><path d="M12 3v3.500M12 17.500V21M3 12h3.500M17.500 12H21M5.600 5.600l2.500 2.500M15.900 15.900l2.500 2.500M18.400 5.600l-2.500 2.500M8.100 15.900l-2.500 2.500" /></>,
  materials: <><path d="M12 3.500 19 8v8l-7 4.500L5 16V8Z" /><path d="M5 8l7 4 7-4M12 12v8.500" /></>,
  transport: <><path d="M3 14.500 7 9h9l5 5.500Z" /><path d="M5 18h3M10.500 18h3M16 18h3M10 9l1.500-3.500h3" /></>,
  agriculture: <><path d="M12 21V9" /><path d="M12 12C7.500 12 5 9.500 5 5c4.500 0 7 2.500 7 7ZM12 15c4 0 6.500-2 7-6-4 0-7 2-7 6Z" /></>,
  military: <><path d="M12 3.500 19 6v6c0 4.500-3 7-7 8.500C8 19 5 16.500 5 12V6Z" /><path d="M12 8v8M8.500 12h7" /></>,
  arms: <><path d="M4 20 16.500 7.500M13.500 4.500l6 6M15 9l3.500-5.500M9.500 11.500l3 3" /><path d="m4 20 1-4 3 3Z" /></>,
  armoured: <><path d="M6 10h12v5H6ZM9 10V6.500h6V10M15 8h6" /><path d="M7.500 15 5 20.500M16.500 15l2.500 5.500M10.500 15v5.500M13.500 15v5.500" /></>,
  medicine: <><path d="M12 20.500c-5-4-7.500-7-7.500-11 0-6 7.500-6 7.500-1 0-5 7.500-5 7.500 1 0 4-2.500 7-7.500 11Z" /><path d="M7.500 12.500h2.500l1.500-3 2 5 1.200-2h2" /></>,
  computing: <><circle cx="12" cy="12" r="2.500" /><circle cx="5" cy="6" r="1.700" /><circle cx="19" cy="6" r="1.700" /><circle cx="5" cy="18" r="1.700" /><circle cx="19" cy="18" r="1.700" /><path d="m6.400 7.200 3.600 3M17.600 7.200l-3.600 3M6.400 16.800l3.600-3M17.600 16.800l-3.600-3" /></>,
  archaeology: <><path d="M4 20h16M6 20v-9h12v9M4.500 11 12 5l7.500 6Z" /><path d="M10 20v-5h4v5" /></>,
  architecture: <><path d="M4 20 9 7h6l5 13ZM7 14h10M9 7l3-4 3 4" /></>,
  heritage: <><path d="M6 3h12M6 21h12M7.500 3c0 5 3.500 6 4.500 9-1 3-4.500 4-4.500 9M16.500 3c0 5-3.500 6-4.500 9 1 3 4.500 4 4.500 9" /><path d="M10 18.500h4" /></>,
  space: <><circle cx="12" cy="12" r="4.500" /><ellipse cx="12" cy="12" rx="10" ry="3.500" transform="rotate(-24 12 12)" /><circle cx="19.500" cy="5" r="1" /></>,
};

export function BranchSign({ branch, size = 26 }: { branch: TechBranch; size?: number }) {
  return <svg className="branch-sign" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">{SIGNS[branch]}</svg>;
}

const CORNERS = Array.from({ length: 6 }, (_, index) => {
  const angle = (Math.PI / 3) * index - Math.PI / 2;
  return [32 + Math.cos(angle) * 29, 32 + Math.sin(angle) * 29] as const;
});

/** Médaillon d'une technique : le signe de sa branche, et une perle allumée par âge. */
export function TechGlyph({ tech: { branch, tier, lane }, size = 58 }: { tech: Technology; size?: number }) {
  return (
    <svg className="tech-glyph" data-branch={branch} viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <path className="tech-hex" d={`M${CORNERS.map((corner) => corner.join(" ")).join("L")}Z`} />
      <circle className="tech-ring" cx="32" cy="32" r={lane ? 19.5 : 21} strokeDasharray={lane ? "4 3" : undefined} />
      <g transform="translate(18.5 18.5) scale(1.125)" className="tech-sign">{SIGNS[branch]}</g>
      {CORNERS.slice(0, 5).map(([x, y], index) => <circle key={index} className="tech-pearl" data-lit={index < tier} cx={x} cy={y} r="3.300" />)}
    </svg>
  );
}
