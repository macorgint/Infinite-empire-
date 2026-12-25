import type { AimField, AimId, Aims, Playstyle } from "@/core/types";

export const NO_AIMS: Aims = { nextId: 1, style: "balanced", active: [], done: [], left: {} };
export const PLAYSTYLES: readonly Playstyle[] = ["balanced", "peaceful", "commercial", "scientific", "expansionist"];

export const FIELD_OF: Readonly<Record<AimId, AimField>> = {
  chartLands: "exploration", solveMystery: "exploration", findDeposit: "exploration", openDeposits: "exploration", trainExplorers: "exploration",
  raiseChildren: "dynasty", foreignUnion: "dynasty", endFeud: "dynasty", loyalHouses: "dynasty",
  learnTechniques: "science", masterBranch: "science", ancientScience: "science", leadLearning: "science",
  tradeNetwork: "commerce", greatExporter: "commerce", merchantHouse: "commerce", tradingPosts: "commerce", honourContracts: "commerce",
  covertContact: "covert", quietBusiness: "covert",
  growRealm: "expansion", strongArmy: "expansion",
};

/** Vérifie des desseins relus : sortes connues, numéros sans doublon et nombres sains. */
export function isSoundAims(aims: Aims | undefined): boolean {
  if (!aims || !Number.isInteger(aims.nextId) || !PLAYSTYLES.includes(aims.style) || !Array.isArray(aims.active) || !Array.isArray(aims.done)) return false;
  return new Set(aims.active.map(({ id }) => id)).size === aims.active.length && aims.active.every(({ kind, from, goal, since }) => kind in FIELD_OF && [from, goal, since].every(Number.isFinite)) && aims.done.every(({ kind }) => kind in FIELD_OF);
}
