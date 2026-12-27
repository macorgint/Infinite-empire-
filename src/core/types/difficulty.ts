export type DifficultyId = "noble" | "prince" | "pharaoh";

/** Difficulté d'une partie. Elle s'enregistre avec elle, et garde la trace de chaque changement. */
export interface Difficulty {
  id: DifficultyId;
  /** Changements faits en cours de route : ils n'ont jamais touché au passé. */
  changes: readonly { day: number; from: DifficultyId; to: DifficultyId }[];
}

/**
 * Tout ce que la difficulté peut changer. Chaque nombre a un seul lecteur, nommé en face.
 * Les règles marquées « tous » s'appliquent aux royaumes étrangers comme au joueur.
 */
export interface DifficultyRules {
  economy: {
    /** Réserves du premier jour, en part de celles de Prince. */
    start: number;
    /** Entretien des bâtiments de la capitale, en pour cent : une ligne visible du bilan. */
    upkeep: number;
    /** Tous : entretien de chaque province. Un empire trop vite étendu s'épuise. */
    provinces: number;
    /** Vivres et eau perdus dans les réserves chaque semaine. */
    waste: number;
    /** Part de la pression que le marché garde d'une semaine à l'autre. */
    marketMemory: number;
  };
  population: {
    /** Pas le plus grand de l'humeur, vers le haut et vers le bas, en une semaine. */
    calmStep: number;
    angerStep: number;
    /** Semaines de pénurie avant que des habitants ne partent. */
    patience: number;
    /** Naissances, en points de croissance. */
    births: number;
    /** Poids de ce qui va mal dans l'humeur des villes. */
    hardship: number;
  };
  construction: {
    /** Prix des travaux de la capitale, en points de pourcentage. */
    cost: number;
    /** Part de la production qu'un ouvrage sans bras perd. */
    understaffed: number;
  };
  research: {
    /** Tous : allure du savoir. */
    pace: number;
  };
  diplomacy: {
    /** Tous : allure à laquelle les torts et les amitiés s'effacent. */
    forgive: number;
    forget: number;
    /** Ce qu'une cour ajoute à son jugement quand le joueur propose un traité. */
    goodwill: number;
    /** Part de la crainte qu'inspire un empire plus grand que tous ses voisins. */
    containment: number;
  };
  military: {
    /** Semaine avant laquelle aucun royaume n'attaque le joueur. */
    grace: number;
    /** Envie de guerre à chaque délibération. */
    warlust: number;
    /** Marge de force qu'une cour demande avant de frapper. */
    margin: number;
    /** Réserve de monnaie qu'elle rassemble d'abord : une guerre mal préparée se perd. */
    warChest: number;
    /** Part de son revenu qu'une cour consacre à ses armées. */
    effort: number;
    /** 0 : combat sans plan ; 1 : choisit son approche ; 2 : choisit aussi les places mal gardées. */
    cunning: 0 | 1 | 2;
  };
  rivals: {
    /** Semaine à partir de laquelle on se dispute les terres proches de la capitale. */
    landRush: number;
    /** Embargos, ruptures et complots étrangers. */
    pressure: number;
  };
  politics: {
    /** Seuil sous lequel une faction réclame, et semaines avant qu'elle ne passe à la crise. */
    demandBelow: number;
    crisisAfter: number;
    /** Allure et fréquence des intrigues des maisons. */
    intrigue: number;
    /** Droits contestés à la mort d'un souverain : légitimité ajoutée ou retirée. */
    succession: number;
  };
  /** Âges de Nephar : part des mesures sans limite que chaque seuil demande. */
  ages: { demand: number };
  lineage: {
    /** Ce qu'une famille ajoute à son jugement quand le trône négocie. */
    bargain: number;
    /** Résistance d'un pays à une couronne étrangère, en points par saison. */
    resistance: number;
    /** Droits que l'on conteste quand un trône étranger s'ouvre. */
    contest: number;
    /** Allure à laquelle un secret s'évente. */
    gossip: number;
  };
  recovery: {
    /** Tous : réparation des provinces abîmées. */
    repair: number;
  };
  events: {
    /** Fréquence des événements et des récits. */
    frequency: number;
    /** Penchant du sort pour les épreuves. */
    adversity: number;
    /** Force et durée de ce qu'ils laissent. */
    weight: number;
  };
}
