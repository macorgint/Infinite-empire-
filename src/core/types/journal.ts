import type { CharacterId } from "./dynasty";
import type { KingdomId } from "./geopolitics";
import type { ProvinceId, TileId } from "./world";

export type JournalTopic = "exploration" | "family" | "technology" | "trade" | "covert" | "dynasty" | "realm" | "city" | "industry";

/** Écran où une nouvelle se lit en détail. */
export type JournalLink =
  | { to: "view"; view: "exploration" | "technology" | "trade" | "covert" | "families" | "dynasty" | "chronicle" | "spies" | "blocs" | "ages" }
  | { to: "tile"; id: TileId }
  | { to: "land"; id: ProvinceId }
  | { to: "person"; id: CharacterId }
  | { to: "kingdom"; id: KingdomId };

export type JournalKind =
  // Exploration
  | "expeditionLeft" | "expeditionFound" | "expeditionBack" | "expeditionTrouble" | "expeditionLost" | "landsCharted" | "mysteryLocated" | "mysteryStage" | "mysterySolved"
  // Familles
  | "lifeStage" | "traitGained" | "educationDone" | "bondChanged" | "familyWish" | "familyWishMet" | "familyWishLost" | "marriageProposed" | "marriageMade" | "marriageRefused" | "familyHead" | "plotBegun" | "plotFound" | "plotDone" | "plotEnded" | "lawChanged"
  // Recherche
  | "techDone" | "researchIdle" | "insight" | "branchDone"
  // Commerce
  | "caravanIn" | "routeOpened" | "routeStopped" | "routeBuilding" | "routeEvent" | "routeProposal" | "caravanRobbed" | "contractSigned" | "contractEnded" | "contractBroken" | "marketMoved" | "contractOffer" | "postOpened" | "merchantRenowned" | "leverageUsed"
  // Contrebande
  | "smuggled" | "smugglersCaught" | "denounced" | "sanctioned" | "embargoed" | "embargoLifted" | "affairClosed" | "tolerated"
  // Villes, routes et caravanes
  | "cityFounded" | "citySettled" | "cityChartered" | "cityGrown" | "cityTroubled" | "workDone" | "roadDamaged" | "caravanLost"
  // Summat
  | "summatLaw" | "summatPolicy" | "summatDelegation" | "summatAffair"
  // Blocs et accords d'État
  | "blocFormed" | "blocJoined" | "blocLeft" | "blocDissolved" | "blocInvite" | "accordSigned" | "accordEnded" | "exportBan" | "exportBanLifted" | "concession" | "realmFractured" | "foreignEmbargo"
  // Renseignement
  | "agentRecruited" | "spyReport" | "spyCrisis" | "crisisClosed" | "foreignPlot" | "foreignPlotDone" | "agentFreed" | "agentLost"
  // Récits
  | "taleFaded" | "courtTale"
  // Âges et lignées : `params.event` dit lequel.
  | "ageReady" | "lineage"
  // Suivi
  | "goalMet"
  // Nouvelles déjà racontées par la chronique de la maison ou par le royaume : `ref` en garde l'identifiant.
  | "chronicle" | "news";

export interface JournalEntry {
  id: string;
  day: number;
  topic: JournalTopic;
  kind: JournalKind;
  /** 1 : détail, réuni dans les rapports ; 2 : à lire ; 3 : grave ou historique. */
  weight: 1 | 2 | 3;
  tone: "good" | "bad" | "plain";
  /** Noms et nombres cités par le texte. */
  params: Readonly<Record<string, string | number>>;
  link: JournalLink | null;
  ref: string | null;
  /** Une même affaire ne s'annonce pas deux fois de suite. */
  key: string | null;
}

/** Mémoire des nouvelles de tout l'empire. */
export interface Journal {
  nextId: number;
  entries: readonly JournalEntry[];
  /** Dernière nouvelle que le joueur a vue dans le registre. */
  readId: number;
}
