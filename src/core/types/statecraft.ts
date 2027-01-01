import type { CityId, PeopleId } from "./civilization";
import type { KingdomId } from "./geopolitics";
import type { ResourceId } from "./resources";
import type { ProvinceId } from "./world";

/*
 * Version 12 : la main-d'œuvre des villes, la grande diplomatie, le renseignement et l'accompagnement
 * du joueur. Ce qui se déduit (positions, influence, dépendance) n'est jamais enregistré.
 */

/* ---------- Main-d'œuvre ---------- */

/** Un chantier passe avant les autres, ou après. L'absence d'entrée veut dire « à son tour ». */
export type StaffPriority = 1 | -1;
export interface Workforce {
  /** Habitants de Memses par métier ; leur total suit `capital.population`. */
  capital: Readonly<Record<PeopleId, number>>;
  /** Métier qu'une ville encourage. */
  focus: Readonly<Record<CityId, PeopleId>>;
  /** Par identifiant d'ouvrage ou de bâtiment. */
  priorities: Readonly<Record<string, StaffPriority>>;
}

/* ---------- Diplomatie ---------- */

/** Position d'un royaume envers un autre : ce que le joueur lit d'abord. */
export type StandingId = "hostile" | "rival" | "tense" | "neutral" | "friendly" | "partner" | "allied" | "dependent";

export type BlocKind = "military" | "economic" | "defensive" | "scientific" | "regional";
export interface Bloc {
  id: string;
  kind: BlocKind;
  /** Nom propre, tiré une fois pour toutes. */
  name: string;
  founderId: KingdomId;
  members: readonly KingdomId[];
  /** Semaine de fondation. */
  formed: number;
  /** De 0 à 100 : à zéro, le bloc se défait. */
  cohesion: number;
  /** Puissance que le bloc surveille ; nulle pour les blocs sans adversaire. */
  against: KingdomId | null;
}
export interface BlocInvitation {
  id: string;
  blocId: string;
  from: KingdomId;
  until: number;
}

export type AccordKind = "exclusive" | "preferential" | "partnership";
/** Accord d'État sur le Summat : il fixe une livraison régulière et ce que chacun y gagne. */
export interface SummatAccord {
  id: string;
  kind: AccordKind;
  kingdomId: KingdomId;
  /** Contrat commercial qui le sert : c'est lui qui compte les livraisons. */
  agreementId: string;
  quantity: number;
  price: number;
  signed: number;
  until: number;
}
export interface ExportBan {
  /** `all` : toute exportation officielle est suspendue. */
  target: KingdomId | "all";
  since: number;
  until: number;
}

export interface Statecraft {
  nextId: number;
  blocs: readonly Bloc[];
  invitations: readonly BlocInvitation[];
  /** Derniers blocs disparus, pour l'histoire. */
  dissolved: readonly { name: string; kind: BlocKind; week: number }[];
  accords: readonly SummatAccord[];
  bans: readonly ExportBan[];
  /** Summat reçu de Nephar, moyenne qui s'efface peu à peu, par semaine. */
  supplied: Readonly<Record<KingdomId, number>>;
}

/* ---------- Renseignement ---------- */

export type SpySkillId = "infiltration" | "intelligence" | "deception" | "sabotage";
export interface Agent {
  id: string;
  name: string;
  gender: "male" | "female";
  /** De 1 à 10. */
  skills: Readonly<Record<SpySkillId, number>>;
  /** De 0 à 100. */
  loyalty: number;
  experience: number;
  recruited: number;
  /** Royaume où l'agent réside ; nul à Memses. */
  postId: KingdomId | null;
  /** Royaume qui le retient. */
  heldBy: KingdomId | null;
}
export type CovertMissionId =
  | "militaryIntel" | "stealTechnology" | "investigateFactions" | "sabotageWorks" | "disruptCommerce" | "interceptRoutes" | "supportOpposition" | "counterIntelligence" | "covertDiplomacy";
export interface SpyMission {
  id: string;
  kind: CovertMissionId;
  agentId: string;
  /** Royaume visé ; celui du joueur pour la surveillance intérieure. */
  targetId: KingdomId;
  start: number;
  end: number;
}
export interface SpyReport {
  id: string;
  day: number;
  kind: CovertMissionId;
  agent: string;
  targetId: KingdomId;
  success: boolean;
  discovered: boolean;
  /** Ce que la mission a rapporté : nombres et noms, jamais une phrase. */
  gains: Readonly<Record<string, string | number>>;
}
/** Un royaume a découvert une opération et demande des comptes. */
export interface SpyCrisis {
  id: string;
  kingdomId: KingdomId;
  kind: CovertMissionId;
  agentId: string;
  day: number;
  until: number;
}
/** Opération étrangère contre Nephar. Le joueur ne la voit qu'une fois découverte. */
export interface ForeignPlot {
  id: string;
  by: KingdomId;
  kind: Exclude<CovertMissionId, "counterIntelligence" | "covertDiplomacy">;
  landId: ProvinceId;
  start: number;
  end: number;
  known: boolean;
}
export interface Intelligence {
  nextId: number;
  agents: readonly Agent[];
  /** Personnes que l'on peut recruter ce mois-ci. */
  candidates: readonly Agent[];
  candidatesUntil: number;
  missions: readonly SpyMission[];
  reports: readonly SpyReport[];
  crises: readonly SpyCrisis[];
  plots: readonly ForeignPlot[];
  /** Réseau d'informateurs dans chaque royaume, de 0 à 100. */
  coverage: Readonly<Record<KingdomId, number>>;
}

/* ---------- Accompagnement ---------- */

export type LessonId = "map" | "capital" | "economy" | "infrastructure" | "housing" | "population" | "research" | "industry" | "trade" | "expansion" | "dynasty" | "politics";
export type HintId = "techTree" | "workers" | "tradeRoute" | "diplomacy" | "cityModel" | "espionage" | "blocs" | "summat";
export interface Mentor {
  /** Le message de bienvenue a été lu. */
  welcomed: boolean;
  /** Le joueur suit les leçons. */
  active: boolean;
  done: readonly LessonId[];
  hints: readonly HintId[];
}

export type StaffShortage = Readonly<Partial<Record<PeopleId, number>>>;
export type { ResourceId };
