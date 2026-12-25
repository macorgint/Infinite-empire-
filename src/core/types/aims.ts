import type { ResourceAmounts } from "./resources";

export type AimField = "exploration" | "dynasty" | "science" | "commerce" | "covert" | "expansion";
/** Manière de régner que le joueur préfère : elle oriente les desseins proposés, sans rien interdire. */
export type Playstyle = "balanced" | "peaceful" | "commercial" | "scientific" | "expansionist";

export type AimId =
  | "chartLands" | "solveMystery" | "findDeposit" | "openDeposits" | "trainExplorers"
  | "raiseChildren" | "foreignUnion" | "endFeud" | "loyalHouses"
  | "learnTechniques" | "masterBranch" | "ancientScience" | "leadLearning"
  | "tradeNetwork" | "greatExporter" | "merchantHouse" | "tradingPosts" | "honourContracts"
  | "covertContact" | "quietBusiness"
  | "growRealm" | "strongArmy";

/** Dessein en cours, né de l'état de la partie. `from` et `goal` se mesurent de la même façon que son avancement. */
export interface Aim {
  /** Numéro stable : un dessein atteint ne se récompense qu'une fois. */
  id: string;
  kind: AimId;
  since: number;
  from: number;
  goal: number;
  /** Lieu, maison, royaume ou branche visé, quand il y en a un. */
  subject: string | null;
}

export interface AimReward {
  prestige: number;
  insight?: number;
  gain?: ResourceAmounts;
}

export interface Aims {
  nextId: number;
  style: Playstyle;
  active: readonly Aim[];
  /** Desseins menés à bien, du plus ancien au plus récent. */
  done: readonly { kind: AimId; subject: string | null; week: number }[];
  /** Semaine où chaque sorte de dessein a quitté la liste : elle ne revient pas aussitôt. */
  left: Readonly<Partial<Record<AimId, number>>>;
}
