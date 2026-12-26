import type { PeopleId, StaffShortage } from "@/core/types";
import { live, localeNow } from "./language";

const groups: Record<PeopleId, { one: string; many: string; role: string }> = {
  workers: { one: "Worker", many: "Workers", role: "Ordinary hands for every workshop and building site." },
  farmers: { one: "Farmer", many: "Farmers", role: "Fields, greenhouses and Summ estates." },
  artisans: { one: "Artisan", many: "Artisans", role: "Skilled industry, crystals and Summat." },
  merchants: { one: "Merchant", many: "Merchants", role: "Markets, caravans and customs." },
  scholars: { one: "Scholar", many: "Scholars", role: "Research, medicine and laboratories." },
  administrators: { one: "Administrator", many: "Administrators", role: "Taxes, archives and government." },
  soldiers: { one: "Soldier", many: "Soldiers", role: "Garrisons, barracks and walls." },
  nobles: { one: "Noble", many: "Nobles", role: "Court, patronage and influence." },
  clergy: { one: "Priest", many: "Clergy", role: "Temples, ceremonies and comfort." },
};
const english = {
  groups,
  title: "Workforce", population: "Total population", labour: "Available workforce", employed: "Employed", unemployed: "Unemployed", openings: "Unfilled posts",
  labourNote: "Seven people in ten can work. The others are children, elders and those who care for them.",
  profession: "Profession", total: "People", canWork: "Can work", assigned: "Assigned", free: "Free", needed: "Posts", shortage: "Missing", planned: "Coming projects",
  plannedNote: "Posts that buildings under construction will open.", training: (count: string) => `Schools here aim for ${count} more`,
  short: (count: string, group: string) => `${count} posts for ${group} are empty.`, noShortage: "Every post has someone to fill it.",
  required: "Workforce required", crew: (count: string, group: string) => `${count} ${group}`, noCrew: "Any worker can build this.", crewNote: "A skilled team must be free before work starts. It stays with the building.", jobs: "Posts once built",
  unavailable: (list: string) => `Construction unavailable: ${list} required.`, additional: (count: string, group: string) => `${count} additional ${group}`,
  howTo: "How to get them", trainAt: (building: string) => `Build or raise: ${building}`, encourage: (group: string) => `Encourage ${group}`, encourageNote: "Families turn towards this profession a little faster every week.", freeSome: "Pause or lower the priority of another building that employs them.", grow: "Add housing and food: a growing city trains more people.",
  staffed: (percent: number) => `${percent}% staffed`, understaffed: "Understaffed buildings", understaffedNote: "A building without its workers produces only a part of what it could.", none: "Every building has its workers.",
  priority: "Priority", first: "First", normal: "Normal", last: "Last", priorityNote: "When people are missing, buildings marked First are served first. Everything else shares what is left.",
  automatic: "Workers go to buildings by themselves. You only step in when something matters more.", focus: "Encouraged profession", noFocus: "None", schools: "Where they learn", schoolsNote: "Schools change people's trade over several weeks. They need housing, food and room to grow.",
  output: (percent: number) => `Works at ${percent}% for now`,
};

const french: typeof english = {
  groups: {
    workers: { one: "ouvrier", many: "ouvriers", role: "Des bras pour tous les ateliers et tous les chantiers." }, farmers: { one: "agriculteur", many: "agriculteurs", role: "Champs, serres et domaines de Summ." }, artisans: { one: "artisan", many: "artisans", role: "Industrie qualifiée, cristaux et Summat." },
    merchants: { one: "marchand", many: "marchands", role: "Marchés, caravanes et douanes." }, scholars: { one: "savant", many: "savants", role: "Recherche, médecine et laboratoires." }, administrators: { one: "administrateur", many: "administrateurs", role: "Impôts, archives et gouvernement." },
    soldiers: { one: "soldat", many: "soldats", role: "Garnisons, casernes et remparts." }, nobles: { one: "noble", many: "nobles", role: "Cour, mécénat et influence." }, clergy: { one: "prêtre", many: "prêtres", role: "Temples, cérémonies et réconfort." },
  },
  title: "Main-d'œuvre", population: "Population totale", labour: "Main-d'œuvre disponible", employed: "En emploi", unemployed: "Sans emploi", openings: "Postes vacants",
  labourNote: "Sept personnes sur dix peuvent travailler. Les autres sont des enfants, des anciens et ceux qui s'occupent d'eux.",
  profession: "Métier", total: "Habitants", canWork: "Peuvent travailler", assigned: "Affectés", free: "Libres", needed: "Postes", shortage: "Manquants", planned: "Chantiers à venir",
  plannedNote: "Les postes qu'ouvriront les bâtiments en construction.", training: (count) => `Les écoles d'ici en visent ${count} de plus`,
  short: (count, group) => `${count} postes vacants : ${group}.`, noShortage: "Chaque poste a trouvé quelqu'un.",
  required: "Main-d'œuvre requise", crew: (count, group) => `${count} ${group}`, noCrew: "N'importe quel ouvrier peut le construire.", crewNote: "Une équipe qualifiée doit être libre avant le début des travaux. Elle reste ensuite dans le bâtiment.", jobs: "Postes une fois construit",
  unavailable: (list) => `Construction impossible : il manque ${list}.`, additional: (count, group) => `${count} ${group}`,
  howTo: "Comment les obtenir", trainAt: (building) => `Construire ou améliorer : ${building}`, encourage: (group) => `Encourager : ${group}`, encourageNote: "Chaque semaine, les familles se tournent un peu plus vite vers ce métier.", freeSome: "Suspendez un autre bâtiment qui les emploie, ou baissez sa priorité.", grow: "Ajoutez des logements et de la nourriture : une ville qui grandit forme plus de monde.",
  staffed: (percent) => `${percent} % des postes pourvus`, understaffed: "Bâtiments en sous-effectif", understaffedNote: "Sans son personnel, un bâtiment ne produit qu'une partie de ce qu'il pourrait.", none: "Chaque bâtiment a son personnel.",
  priority: "Priorité", first: "D'abord", normal: "Normale", last: "En dernier", priorityNote: "Quand le personnel manque, les bâtiments marqués « D'abord » sont servis en premier. Les autres se partagent le reste.",
  automatic: "Les travailleurs rejoignent les bâtiments d'eux-mêmes. Vous n'intervenez que lorsqu'une chose compte davantage.", focus: "Métier encouragé", noFocus: "Aucun", schools: "Où ils apprennent", schoolsNote: "Les écoles font changer de métier en quelques semaines. Il leur faut des logements, de la nourriture et de la place.",
  output: (percent) => `Fonctionne à ${percent} % pour l'instant`,
};
export const workforceTexts = live(english, french);

const count = (value: number) => Math.ceil(value).toLocaleString(localeNow());
const many = (id: PeopleId) => workforceTexts.groups[id].many;
const one = (id: PeopleId) => workforceTexts.groups[id].one;
/** « 10 additional Artisans » : ce qui manque, et combien. */
export const describeCrew = (missing: StaffShortage): string => (Object.entries(missing) as [PeopleId, number][]).map(([id, value]) => workforceTexts.additional(count(value), Math.ceil(value) === 1 ? one(id) : many(id))).join(", ");
export const describeShortage = (missing: StaffShortage): string => workforceTexts.unavailable(describeCrew(missing));
