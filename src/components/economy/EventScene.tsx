import type { ReactNode } from "react";
import { BuildingArt } from "@/components/capital/BuildingGlyph";
import { eventDefinition } from "@/core/economy";
import type { BuildingType, EconomicEventId } from "@/core/types";

const ENERGY = "#8ff5e6";
const INK = "#5c3324";

const Skiff = ({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${scale})`} stroke="#3f2a18" strokeWidth="1.3" strokeLinejoin="round">
    <path d="M-26 10H26" stroke={ENERGY} strokeWidth="3" />
    <path d="M-34-4H36L26 6h-50Z" fill="#8a5636" />
    <path d="M2-46 6-6l24-4Z" fill="#23817f" />
    <path d="M-2-46v40l-24-3Z" fill="#f7e8c3" />
  </g>
);

const Crystal = ({ x, y, size }: { x: number; y: number; size: number }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`} strokeLinejoin="round">
    <path d="M0 0-7-12-3-34 4-38 9-14Z" fill="#6fd3cb" stroke="#155f5e" />
    <path d="M0 0 1-22 4-38 9-14Z" fill="#2b9690" stroke="#155f5e" />
  </g>
);

const Person = ({ x, y, robe }: { x: number; y: number; robe: string }) => (
  <g transform={`translate(${x} ${y})`} stroke={INK} strokeWidth="1">
    <path d="M-6 0-3-16h6L6 0Z" fill={robe} />
    <circle cx="0" cy="-20" r="4" fill="#a9704a" />
  </g>
);

const Crowd = ({ x }: { x: number }) => (
  <>
    {["#f6dfae", "#a8442c", "#23817f", "#e6b04a", "#f6dfae", "#5a4a7a"].map((robe, index) => (
      <Person key={index} x={x + index * 15} y={118 + (index % 2) * 7} robe={robe} />
    ))}
  </>
);

/** Rideau de poussière poussé par la tempête. */
const Dust = () => (
  <g fill="none" stroke="#f3c988" strokeWidth="7" strokeLinecap="round" opacity=".55">
    <path d="M-10 40q70-18 130 4t130-6 150 6" />
    <path d="M-10 66q90 16 170-2t240 6" />
    <path d="M-10 92q60-14 150 2t260-6" />
  </g>
);

const Boulders = () => (
  <g stroke={INK} strokeLinejoin="round">
    <path d="M196 122 204 98l22-8 18 14 4 18Z" fill="#a9704a" />
    <path d="M196 122 204 98l14 4 4 20Z" fill="#d9a86c" />
    <path d="M250 124l8-16 18-2 10 18Z" fill="#a9704a" />
    <path d="M172 126l6-11 13 1 5 10Z" fill="#d9a86c" />
  </g>
);

const SCENES: Record<EconomicEventId, { building?: BuildingType; extra?: ReactNode }> = {
  harvest: { building: "estate", extra: <Crowd x={196} /> },
  spring: { building: "wells", extra: <path d="M190 122q30-26 60-4t70 2" stroke={ENERGY} strokeWidth="6" fill="none" /> },
  caravan: { building: "market", extra: <><Skiff x={210} y={104} /><Skiff x={284} y={112} scale={0.8} /></> },
  rockfall: { building: "quarry", extra: <Boulders /> },
  foodDemand: { building: "granary", extra: <Skiff x={232} y={106} /> },
  stoneDemand: { building: "quarry", extra: <Skiff x={232} y={106} /> },
  channels: { building: "irrigation", extra: <path d="M176 126l22-12 8 14 26-16 12 14 30-10" stroke={INK} strokeWidth="3" fill="none" /> },
  investor: { building: "administration", extra: <Crowd x={202} /> },
  vein: { building: "workshop", extra: <><Crystal x={206} y={126} size={1.2} /><Crystal x={236} y={128} size={1.7} /><Crystal x={270} y={126} size={1} /></> },
  pilgrims: { building: "temple", extra: <Crowd x={196} /> },
  dustStorm: { building: "wells", extra: <Dust /> },
  newcomers: { building: "walls", extra: <Crowd x={196} /> },
  vault: { building: "palace", extra: <><path d="M200 126V88h52v38Z" fill="#2a1a22" /><path d="M226 88v38" stroke={ENERGY} strokeWidth="4" /><circle cx="226" cy="106" r="9" fill="none" stroke="#e6b04a" strokeWidth="4" /></> },
  audit: { building: "administration", extra: <Person x={226} y={122} robe="#23817f" /> },
};

/** Illustration provisoire d'un événement, composée avec les dessins du jeu. */
export function EventScene({ event }: { event: EconomicEventId }) {
  const { building, extra } = SCENES[event];
  const { tone } = eventDefinition(event);
  const sky = tone === "bad" ? ["#3c2140", "#b0593f"] : tone === "good" ? ["#1f3d63", "#f3c07a"] : ["#1a2450", "#d98f62"];
  return (
    <svg className="event-scene" viewBox="0 0 360 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="event-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} />
          <stop offset="1" stopColor={sky[1]} />
        </linearGradient>
      </defs>
      <path d="M0 0h360v140H0Z" fill="url(#event-sky)" />
      <circle cx="300" cy="34" r="15" fill="#fbdc9c" />
      <circle cx="328" cy="22" r="5" fill="#b9d8e6" />
      <path d="M0 104V74l20-8h52l14 14 8 24ZM300 104l10-44h40l10 8v36Z" fill="#7a4550" opacity=".6" />
      <path d="M0 106q90-18 190-4t170-6v44H0Z" fill="#c98850" />
      <path d="M0 122q110-12 200-2t160-4v24H0Z" fill="#dca45c" />
      {building && (
        <g transform="translate(62 14) scale(1.95)">
          <BuildingArt type={building} />
        </g>
      )}
      {extra}
    </svg>
  );
}
