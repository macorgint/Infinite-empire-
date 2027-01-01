import type { HomeClass } from "@/core/types";
import { live } from "./language";

/** Textes des habitants et de leurs logements, dans toutes les villes. */
const homes: Record<HomeClass, { name: string; text: string; eligible: string }> = {
  common: { name: "Old quarters", text: "The first streets of the city, where everyone mixes.", eligible: "Every profession" },
  basic: { name: "Basic housing", text: "Plain, cool homes for ordinary families.", eligible: "Workers, farmers and soldiers" },
  artisan: { name: "Artisan housing", text: "A home upstairs, a workshop downstairs.", eligible: "Artisans and merchants" },
  advanced: { name: "Advanced housing", text: "Comfortable terraces and towers for skilled people.", eligible: "Skilled artisans, merchants, administrators, scholars and clergy" },
  scholarly: { name: "Scholarly housing", text: "Quiet homes close to books and laboratories.", eligible: "Scholars, administrators and clergy" },
  noble: { name: "Noble residences", text: "Great houses with a name over the door.", eligible: "Nobles only" },
};
const english = {
  homes, title: "People and homes",
  movement: "This week in the city", births: "Births", deaths: "Deaths", arrivals: "Newcomers", departures: "Departures", total: "Change", rate: "Growth rate", ofPeople: "of the population each week",
  birthsNote: "Children born here", deathsNote: "Age, illness, hunger", arrivalsNote: "Families moving in", departuresNote: "Families moving out",
  why: "What drives this", perWeek: "per week", unemployed: "Without work", unemployedNote: (percent: number) => `${percent}% of those who can work`, capacity: "Homes", free: (count: string) => `${count} places free`, none: "No place left",
  housing: "Homes by class", housingNote: "People look for a home that suits their work. When none is free they squeeze in elsewhere, live less well and learn their trade more slowly.",
  kind: "Class", places: "Places", lived: "Lived in", open: "Free", meant: "Made for", comfort: "Comfort", build: "Build", standard: "Living standard", standardNote: "50 is ordinary. Better homes raise happiness and draw newcomers.",
  cramped: (count: string, group: string) => `${count} ${group} live in homes that do not suit them.`, homeless: (count: string) => `${count} people have no home of their own.`,
  nobility: "Nobility", nobles: "Nobles living here", nobilityNote: "Nobility is not a job. No ordinary home creates it. Families join it when the throne is respected, when great houses thrive, and only when a noble residence stands ready for them.",
  ennobled: (count: number) => (count === 1 ? "1 person joins the nobility each week" : `${count} people join the nobility each week`), noRooms: "No family can join the nobility: every noble residence is full.", rooms: (count: string) => `${count} places wait in noble residences`,
  nobleFactors: { custom: "Old custom", legitimacy: "Legitimacy of the throne", houses: "Great houses of the court" },
  moves: "Families also move between your cities. They leave a full or unhappy city for one with homes, work and calm.", movesTitle: "Between your cities",
  sheet: { title: "Homes", class: "Class", eligible: "Who can live here", capacity: (count: string) => `${count} places per level`, city: (used: string, all: string) => `${used} of ${all} places of this class are taken in this city`, spare: (count: string) => `${count} places free`, comfort: (points: number) => `Living standard ${points} out of 100`, letOut: "Spare places are let to other families, so a free home is never wasted.", closed: "Stays closed to everyone else, even when it is empty." },
};
export type PeopleTexts = typeof english;
const french: PeopleTexts = {
  homes: {
    common: { name: "Vieux quartiers", text: "Les premières rues de la ville, où tout le monde se mêle.", eligible: "Tous les métiers" },
    basic: { name: "Logements ordinaires", text: "Des foyers simples et frais pour les familles ordinaires.", eligible: "Ouvriers, agriculteurs et soldats" },
    artisan: { name: "Logements d'artisans", text: "Un foyer à l'étage, un atelier en bas.", eligible: "Artisans et marchands" },
    advanced: { name: "Logements avancés", text: "Des terrasses et des tours confortables pour les gens qualifiés.", eligible: "Artisans qualifiés, marchands, administrateurs, savants et prêtres" },
    scholarly: { name: "Logements de savants", text: "Des foyers calmes, près des livres et des laboratoires.", eligible: "Savants, administrateurs et prêtres" },
    noble: { name: "Résidences nobles", text: "De grandes demeures, un nom au-dessus de la porte.", eligible: "Les nobles seulement" },
  },
  title: "Habitants et logements",
  movement: "Cette semaine dans la ville", births: "Naissances", deaths: "Décès", arrivals: "Arrivées", departures: "Départs", total: "Variation", rate: "Taux de croissance", ofPeople: "de la population chaque semaine",
  birthsNote: "Enfants nés ici", deathsNote: "Âge, maladie, faim", arrivalsNote: "Familles qui s'installent", departuresNote: "Familles qui s'en vont",
  why: "Ce qui explique ces chiffres", perWeek: "par semaine", unemployed: "Sans travail", unemployedNote: (percent) => `${percent} % de ceux qui peuvent travailler`, capacity: "Logements", free: (count) => `${count} places libres`, none: "Plus aucune place",
  housing: "Logements par classe", housingNote: "Chacun cherche un foyer adapté à son métier. S'il n'en reste pas, il se serre ailleurs, vit moins bien et apprend moins vite.",
  kind: "Classe", places: "Places", lived: "Occupées", open: "Libres", meant: "Destinés à", comfort: "Confort", build: "Construire", standard: "Niveau de vie", standardNote: "50 est l'ordinaire. De meilleurs logements rendent plus heureux et attirent du monde.",
  cramped: (count, group) => `${count} ${group} vivent dans des logements qui ne leur conviennent pas.`, homeless: (count) => `${count} habitants n'ont pas de foyer à eux.`,
  nobility: "Noblesse", nobles: "Nobles installés ici", nobilityNote: "La noblesse n'est pas un métier. Aucun logement ordinaire n'en crée. Des familles y entrent quand le trône est respecté, quand les grandes maisons prospèrent, et seulement si une résidence noble les attend.",
  ennobled: (count) => (count === 1 ? "1 personne entre dans la noblesse chaque semaine" : `${count} personnes entrent dans la noblesse chaque semaine`), noRooms: "Aucune famille ne peut entrer dans la noblesse : toutes les résidences nobles sont pleines.", rooms: (count) => `${count} places attendent dans les résidences nobles`,
  nobleFactors: { custom: "Vieille coutume", legitimacy: "Légitimité du trône", houses: "Grandes maisons de la cour" },
  moves: "Des familles passent aussi d'une de vos villes à l'autre. Elles quittent une ville pleine ou malheureuse pour une autre où il y a des logements, du travail et du calme.", movesTitle: "Entre vos villes",
  sheet: { title: "Logements", class: "Classe", eligible: "Qui peut y vivre", capacity: (count) => `${count} places par niveau`, city: (used, all) => `${used} places de cette classe sur ${all} sont prises dans cette ville`, spare: (count) => `${count} places libres`, comfort: (points) => `Niveau de vie de ${points} sur 100`, letOut: "Les places en trop se louent à d'autres familles : un foyer libre n'est jamais perdu.", closed: "Reste fermé à tous les autres, même quand il est vide." },
};
export const peopleTexts = live(english, french);
