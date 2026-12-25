/** Talents et défauts d'un chef de guerre. Ils s'ajoutent à son caractère, sans le remplacer. */
export type MilitaryTrait =
  | "brilliantStrategist" | "defensiveExpert" | "aggressiveCommander" | "desertSpecialist" | "siegeEngineer" | "logisticsExpert" | "cautiousCommander" | "inspirationalLeader"
  | "ruthlessTactician" | "inexperienced";

/** Carrière militaire d'une personne. Absente, elle se déduit de ce que la personne est déjà. */
export interface Career {
  traits: readonly MilitaryTrait[];
  /** De 0 à 100 : acquise en campagne, jamais en caserne. */
  experience: number;
  /** De 0 à 100 : ce que les soldats et la cour racontent. */
  renown: number;
  battles: number;
  won: number;
}
