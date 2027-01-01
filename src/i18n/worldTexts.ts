import { live } from "./language";

/** La vie des royaumes étrangers, telle que leur fiche la montre. */
export const worldTexts = live({
  family: "Royal family", familyHelp: "Real people: they grow up, marry, have children and die, even when you do nothing.", noFamily: "No other member of this family is known.",
  wed: "Married", single: "Unmarried",
  larder: "Food", fed: "The granaries are filling.", steady: (weeks: string) => `The granaries will last about ${weeks} more.`, short: (weeks: string) => `Food is running out: about ${weeks} left. This court is looking for grain.`,
  hungry: "Famine. The people are angry, cities shrink and no soldier can be recruited. A gift would be remembered.",
}, {
  family: "Famille royale", familyHelp: "De vraies personnes : elles grandissent, se marient, ont des enfants et meurent, même quand vous ne faites rien.", noFamily: "On ne connaît personne d'autre dans cette famille.",
  wed: "Union prononcée", single: "Sans alliance",
  larder: "Vivres", fed: "Les greniers se remplissent.", steady: (weeks) => `Les greniers tiendront encore ${weeks} environ.`, short: (weeks) => `Les vivres s'épuisent : ${weeks} environ. Cette cour cherche du grain.`,
  hungry: "Famine. Le peuple gronde, les villes se vident et plus personne ne peut être recruté. Un cadeau resterait dans les mémoires.",
});
