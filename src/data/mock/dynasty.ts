import type { DynastyMember, Ruler } from "@/core/types";

/** Lieux et personnages du monde généré que citent les données d'exemple. */
export interface DynastyPlaces {
  vassal: string;
  vassalRuler: string;
  governed: string;
}

export const RULER: Ruler = {
  name: "Tahenra III",
  epithet: "Empress of the Two Horizons",
  dynasty: "House Akhemar",
  age: 34,
  accessionYear: 301,
  legitimacy: 78,
  traits: [
    { name: "Shrewd", effect: "Reads a negotiation before it starts." },
    { name: "Devout", effect: "Respected by the temples of the deep wells." },
    { name: "Patient", effect: "Prefers long works to quick wars." },
    { name: "Proud", effect: "Rarely forgives a broken oath." },
  ],
  stats: { statecraft: 16, stewardship: 14, warfare: 8, devotion: 13, intrigue: 11 },
};

export const createDynasty = ({ vassal, vassalRuler, governed }: DynastyPlaces): readonly DynastyMember[] => [
  {
    id: "rahotep",
    name: "Rahotep Sen",
    role: "Emperor, father",
    birthYear: 246,
    deathYear: 301,
    generation: 0,
    note: "Built the Great Cisterns.",
  },
  {
    id: "merytes",
    name: "Merytes",
    role: "Dowager Empress, mother",
    birthYear: 253,
    generation: 0,
    note: "Still advises the temples.",
  },
  {
    id: "tahenra",
    name: "Tahenra III",
    role: "Reigning Empress",
    birthYear: 278,
    generation: 1,
    isRuler: true,
    note: "Crowned in year 301.",
  },
  {
    id: "kaelun",
    name: `Kaelun of ${vassal}`,
    role: "Consort",
    birthYear: 276,
    generation: 1,
    note: `Cousin of ${vassalRuler}.`,
  },
  {
    id: "menkhet",
    name: "Menkhet",
    role: "Prince, brother",
    birthYear: 281,
    generation: 1,
    successionRank: 3,
    note: `Governor of ${governed}.`,
  },
  {
    id: "iseret",
    name: "Iseret",
    role: "Crown Princess",
    birthYear: 305,
    generation: 2,
    successionRank: 1,
    note: "Studies law and star charts.",
  },
  {
    id: "sahuren",
    name: "Sahuren",
    role: "Prince",
    birthYear: 308,
    generation: 2,
    successionRank: 2,
    note: "Prefers sand skiffs to lessons.",
  },
];
