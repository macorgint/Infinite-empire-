import { BuildingArt } from "@/components/capital/BuildingGlyph";
import type { Building, BuildingType, CapitalLevel } from "@/core/types";
import { t } from "@/i18n";

const LIGHT = "#f6dfae";
const SHADE = "#a9704a";
const ENERGY = "#8ff5e6";

/** Tour en gradins : largeur et hauteur, avec une fente d'énergie au centre. */
function Citadel({ x, half, height }: { x: number; half: number; height: number }) {
  const base = 214;
  const tiers = [0, 1, 2, 3, 4];
  return (
    <g>
      {tiers.map((tier) => {
        const low = base - (height * tier) / tiers.length;
        const high = base - (height * (tier + 1)) / tiers.length;
        const wide = half * (1 - tier * 0.18);
        const narrow = wide - half * 0.07;
        return (
          <g key={tier}>
            <path d={`M${x - wide} ${low}H${x + wide * 0.25}L${x + narrow * 0.25} ${high}H${x - narrow}Z`} fill={LIGHT} />
            <path d={`M${x + wide * 0.25} ${low}H${x + wide}L${x + narrow} ${high}H${x + narrow * 0.25}Z`} fill={SHADE} />
            <path d={`M${x - narrow - 3} ${high}H${x + narrow + 3}v5H${x - narrow - 3}Z`} fill="#23817f" />
          </g>
        );
      })}
      <path d={`M${x - half * 0.14} ${base - 6}V${base - height + 8}`} stroke={ENERGY} strokeWidth="4" />
      <path d={`M${x - half * 0.14} ${base - 6}V${base - height + 8}`} stroke={ENERGY} strokeWidth="11" opacity=".3" />
    </g>
  );
}

/** Place de chaque bâtiment dans la ville : centre, sol et taille. Le palais est dessiné à part. */
const PLOTS: Record<Exclude<BuildingType, "palace">, readonly { x: number; y: number; size: number }[]> = {
  estate: [{ x: 180, y: 236, size: 78 }, { x: 96, y: 232, size: 66 }, { x: 262, y: 244, size: 66 }],
  irrigation: [{ x: 318, y: 226, size: 72 }],
  granary: [{ x: 640, y: 222, size: 62 }, { x: 700, y: 226, size: 54 }],
  workshop: [{ x: 800, y: 232, size: 66 }, { x: 866, y: 236, size: 60 }],
  reservoir: [{ x: 736, y: 246, size: 70 }, { x: 40, y: 246, size: 60 }],
  quarry: [{ x: 836, y: 226, size: 74 }, { x: 896, y: 220, size: 58 }],
  warehouse: [{ x: 676, y: 246, size: 62 }, { x: 360, y: 248, size: 54 }],
  wells: [{ x: 228, y: 226, size: 48 }, { x: 138, y: 250, size: 52 }, { x: 14, y: 226, size: 46 }],
  administration: [{ x: 610, y: 214, size: 92 }],
  temple: [{ x: 372, y: 214, size: 100 }],
  market: [{ x: 566, y: 238, size: 76 }],
  training: [{ x: 924, y: 240, size: 68 }],
  walls: [{ x: 420, y: 240, size: 64 }],
  roads: [{ x: 487, y: 256, size: 64 }],
  observatory: [{ x: 312, y: 208, size: 76 }],
  sunwell: [{ x: 768, y: 208, size: 64 }, { x: 56, y: 212, size: 56 }],
  foundry: [{ x: 706, y: 206, size: 74 }],
  infirmary: [{ x: 250, y: 206, size: 66 }],
};

/** Ordre de dessin : ce qui est au fond d'abord. */
const BACK_TO_FRONT = (Object.keys(PLOTS) as (keyof typeof PLOTS)[]).sort((a, b) => PLOTS[a][0]!.y - PLOTS[b][0]!.y);

function CityBuildings({ buildings }: { buildings: readonly Building[] }) {
  return BACK_TO_FRONT.flatMap((type) =>
    buildings
      .filter((building) => building.type === type)
      .slice(0, PLOTS[type].length)
      .map(({ id, level, project }, index) => {
        const { x, y, size } = PLOTS[type][index]!;
        // Un bâtiment grandit avec son niveau ; un chantier reste une silhouette.
        const scale = (size * (1 + Math.max(0, level - 1) * 0.08)) / 64;
        return (
          <g key={id} transform={`translate(${x - 32 * scale} ${y - 54 * scale}) scale(${scale})`}>
            <g opacity={level === 0 ? 0.4 : 1}>
              <BuildingArt type={type} />
            </g>
            {project && (
              <path d="M6 54V14M22 54V14M42 54V14M58 54V14M6 26h52M6 40h52M6 14h52" stroke="#6a3f22" strokeWidth="1.6" fill="none" />
            )}
          </g>
        );
      }),
  );
}

/** Maisons du peuple, plus nombreuses à chaque niveau de la capitale. */
const HOUSES = [
  [424, 214, 30], [528, 216, 26], [330, 212, 28], [668, 212, 30], [290, 216, 24], [716, 214, 26], [760, 212, 32],
  [250, 214, 28], [800, 214, 24], [214, 214, 24], [836, 212, 28], [172, 212, 26], [876, 214, 26], [128, 214, 28], [914, 212, 28],
] as const;

/** Vue provisoire de la capitale, avec ses bâtiments réels ; à remplacer par des images de `public/assets`. */
export function CapitalVista({ level, buildings }: { level: CapitalLevel; buildings: readonly Building[] }) {
  const palace = buildings.find(({ type }) => type === "palace")?.level ?? 1;
  return (
    <svg
      className="vista"
      viewBox="0 0 960 260"
      preserveAspectRatio="xMidYMax slice"
      role="img"
      aria-label={t.capital.illustration}
    >
      <defs>
        <linearGradient id="vista-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a2450" />
          <stop offset=".45" stopColor="#8a5a72" />
          <stop offset=".85" stopColor="#f3b873" />
        </linearGradient>
        <linearGradient id="vista-sand" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dca45c" />
          <stop offset="1" stopColor="#a8683c" />
        </linearGradient>
      </defs>
      <path d="M0 0h960v260H0Z" fill="url(#vista-sky)" />
      <circle cx="196" cy="66" r="34" fill="#fbdc9c" />
      <circle cx="262" cy="42" r="11" fill="#b9d8e6" opacity=".85" />
      {/* Mesas géantes à l'horizon */}
      <path d="M0 190V122l22-12h96l18 20 12 60ZM650 190l14-70 30-14h120l26 22 10 62ZM868 190l8-88 20-12h64v100Z" fill="#a35f50" opacity=".75" />
      <path d="M0 140h140M656 150h190M872 122h88" stroke="#6f3c3e" strokeWidth="5" opacity=".4" />
      <path d="M0 196q120-26 250-6t240-4 230 2 240-6v78H0Z" fill="#c98850" />
      {/* Conduite monumentale qui alimente la ville */}
      <g fill="#c99a68">
        {[20, 84, 148, 212, 276].map((x) => (
          <path key={x} d={`M${x} 214v-34h12v34Z`} />
        ))}
        <path d="M0 172h330v10H0Z" />
      </g>
      <path d="M0 173h330" stroke={ENERGY} strokeWidth="3" />
      <g stroke="#5c3324" strokeWidth="1" strokeLinejoin="round">
        {HOUSES.slice(0, level * 3).map(([x, y, width]) => (
          <g key={x}>
            <path d={`M${x} ${y}v-14h${width}v14Z`} fill={LIGHT} />
            <path d={`M${x + width} ${y}v-14l6-4v15Z`} fill={SHADE} />
            <path d={`M${x} ${y - 14}h${width}l6-4H${x + 6}Z`} fill="#e8c78d" />
          </g>
        ))}
      </g>
      <g stroke="#5c3324" strokeWidth="1.1" strokeLinejoin="round">
        <Citadel x={486} half={58 + palace * 7} height={92 + palace * 13} />
      </g>
      {/* Anneau solaire en suspension */}
      <g fill="none">
        <circle cx="480" cy="42" r="31" stroke="#5c3324" strokeWidth="9" />
        <circle cx="480" cy="42" r="31" stroke="#e6b04a" strokeWidth="6" />
        <circle cx="480" cy="42" r="42" stroke={ENERGY} strokeWidth="1.5" opacity=".7" />
      </g>
      <circle cx="480" cy="42" r="8" fill={ENERGY} />
      <g fill="#e8c78d" stroke="#5c3324" strokeWidth="1.1" strokeLinejoin="round">
        <path d="M424 222 436 158h26l6 64ZM504 222l6-64h26l12 64Z" />
        <path d="M468 222v-34h36v34Z" />
        <path d="M478 222v-24h16v24Z" fill="#2a1a22" />
        <path d="M432 158h34v-7h-38ZM506 158h34l4-7h-38Z" fill="#23817f" />
      </g>
      <path d="M0 220q240-10 480-2t480-4v46H0Z" fill="url(#vista-sand)" />
      <path d="M40 240q90-16 190-2M300 250q120-18 250-4M610 238q110-14 240 2" stroke="#7e4a30" strokeWidth="2" fill="none" opacity=".4" />
      <CityBuildings buildings={buildings} />
      {/* Glisseurs des sables */}
      <g stroke="#3f2a18" strokeWidth="1.3" strokeLinejoin="round">
        {[[262, 200], [844, 196]].map(([x, y]) => (
          <g key={x} transform={`translate(${x} ${y}) scale(.55)`}>
            <path d="M-26 10H26" stroke={ENERGY} strokeWidth="3" opacity=".8" />
            <path d="M-34-4H36L26 6h-50Z" fill="#8a5636" />
            <path d="M2-46 6-6l24-4Z" fill="#23817f" />
            <path d="M-2-46v40l-24-3Z" fill="#f7e8c3" />
          </g>
        ))}
      </g>
    </svg>
  );
}
