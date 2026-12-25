import type { CharacterId } from "./dynasty";

export type TechBranch =
  | "energy" | "materials" | "transport" | "agriculture" | "military" | "medicine" | "computing" | "archaeology" | "architecture" | "space";
export type TechId = string;
export type Funding = "lean" | "steady" | "generous";

export interface Research {
  /** Techniques acquises, avec le jour. */
  done: readonly { id: TechId; day: number }[];
  current: TechId | null;
  /** Points déjà gagnés par chaque recherche commencée : en changer n'efface rien. */
  progress: Readonly<Record<TechId, number>>;
  /** Savants affectés aux travaux. */
  team: readonly CharacterId[];
  funding: Funding;
  /** Savoir du terrain qui attend d'être exploité. */
  insight: number;
}
