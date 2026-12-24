import type { Point } from "@/core/types";
import { smoothLine } from "./geometry";

/**
 * Tracé provisoire de Nephar, placé à la main. Le futur générateur de monde
 * remplacera ce fichier ; le reste de la carte n'en dépend que par ces exports.
 */
export interface River {
  line: Point[];
  /** Largeur à la source et à l'embouchure. */
  from: number;
  to: number;
}

const line = (...pairs: [number, number][]) =>
  smoothLine(
    pairs.map(([x, y]) => ({ x, y })),
    10,
  );

export const RIVERS: readonly River[] = [
  {
    line: line(
      [905, 1340], [880, 1220], [900, 1120], [1010, 1060], [1100, 980], [1090, 880],
      [1010, 800], [1050, 715], [1180, 712], [1310, 690], [1375, 600], [1325, 500],
      [1345, 410], [1430, 300], [1465, 60],
    ),
    from: 13,
    to: 27,
  },
  { line: line([330, 690], [440, 672], [560, 715], [690, 725], [830, 775], [1010, 800]), from: 5, to: 11 },
  { line: line([1343, 420], [1310, 330], [1262, 250], [1235, 60]), from: 9, to: 15 },
  { line: line([1420, 312], [1510, 268], [1590, 235], [1640, 60]), from: 9, to: 15 },
];

export const MOUNTAIN_RIDGES: readonly { line: Point[]; width: number }[] = [
  { line: line([60, 330], [240, 520], [300, 760], [400, 960], [430, 1150], [520, 1330]), width: 165 },
  { line: line([1960, 1330], [2120, 1130], [2330, 1040], [2440, 800], [2600, 610]), width: 135 },
];

export const OASES: readonly { center: Point; radius: number }[] = [
  { center: { x: 1660, y: 775 }, radius: 62 },
];

/** Hauteur de la côte nord, du bord gauche au bord droit. */
export const COASTLINE = line(
  [-40, 150], [220, 205], [470, 170], [730, 212], [980, 165], [1230, 200], [1450, 150],
  [1650, 215], [1840, 325], [2040, 275], [2290, 165], [2620, 130],
);

export const ROADS: readonly Point[][] = [
  line([730, 265], [900, 380], [1080, 520], [1220, 640]),
  line([1220, 655], [1300, 560], [1270, 440], [1400, 345]),
  line([1220, 655], [1160, 790], [1200, 860], [1180, 940]),
  line([1180, 940], [1080, 1090], [940, 1160], [800, 1110]),
  line([610, 780], [800, 830], [980, 900], [1180, 940]),
  line([1220, 655], [1420, 690], [1660, 760]),
  line([1660, 760], [1730, 920], [1850, 1040]),
  line([1660, 760], [1820, 580], [1960, 460], [2040, 302]),
  line([1850, 1040], [2040, 960], [2250, 900]),
];

export const BOAT_ROUTES: readonly Point[][] = [
  line([1335, 672], [1375, 600], [1325, 500], [1345, 430]),
  line([760, 130], [1040, 70], [1400, 60], [1750, 110], [2000, 175]),
  line([300, 80], [520, 95], [720, 135]),
];
