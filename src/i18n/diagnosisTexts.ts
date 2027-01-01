import type { Cause, Cure, CureId, Diagnosis, ProblemId } from "@/core/advisor";
import type { Campaign } from "@/core/types";
import { formatNumber, formatRate, t } from ".";
import { cityTexts } from "./cityTexts";
import { sourceName } from "./describeEconomy";
import { live } from "./language";
import { workforceTexts } from "./workforceTexts";

/*
 * Les quatre réponses d'un diagnostic, en phrases courtes : que se passe-t-il, pourquoi, et ensuite, que faire.
 */
type Problem = { title: string; what: (amount: string, place: string) => string; next: string };
const problems: Record<ProblemId, Problem> = {
  falling: { title: "The population is falling", what: (amount, place) => `${place} loses ${amount} people a week.`, next: "Fewer people means fewer hands, less tax and empty workshops." },
  stalled: { title: "The population has stopped growing", what: (_, place) => `Almost nobody new settles in ${place}.`, next: "New buildings will soon lack workers." },
  full: { title: "The homes are full", what: (_, place) => `${place} has no room left for new families.`, next: "Growth stops here, and crowded streets turn unhappy." },
  loss: { title: "The empire is losing money", what: (amount) => `${amount} cobalt more goes out than comes in each week.`, next: "With an empty treasury, crews and soldiers go unpaid and everything slows down." },
  foodLow: { title: "Food is running down", what: (amount) => `The empire eats ${amount} more food than it brings in each week.`, next: "When the granaries are empty, births stop, more people die and families leave." },
  waterLow: { title: "Water is running down", what: (amount) => `The empire uses ${amount} more water than it brings in each week.`, next: "Thirst first ruins the harvests, then drives people away." },
  understaffed: { title: "Posts stand empty", what: (amount, place) => `${place} cannot fill ${amount} posts.`, next: "A building without its people produces only part of what it could." },
  idle: { title: "This building runs slowly", what: (amount) => `It works at ${amount}% of what it could do.`, next: "You pay its full upkeep for a fraction of its output." },
};
const cures: Record<CureId, string> = {
  buildHomes: "Build homes: {work}", buildNoble: "Build a noble residence", grow: "Grow more food: {work}", buildWater: "Bring more water: {work}", calmTaxes: "Lower the taxes", buildTemple: "Build a temple: {work}", openJobs: "Create work: {work}", learnMedicine: "Research medicine: {tech}", betterHomes: "Build better homes: {work}",
  buyFood: "Buy food at the market", buyWater: "Buy water at the market", lowerExpenses: "Review your armies", raiseTaxes: "Adjust the taxes", sellGoods: "Sell your surplus", tradeRoute: "Open a trade route",
  train: "Train {group}: {work}", setPriority: "Choose who is served first", resume: "Open the building and resume work", restoreSoil: "Restore the soil: {work}", seeCity: "See the city", calmProvince: "Calm the province",
};
const english = {
  heading: "Problems and solutions", what: "What is happening", why: "Why", next: "If nothing changes", cure: "What you can do", explain: "Why?", weeks: (count: number) => (count <= 1 ? "The stores will be empty within a week." : `The stores will be empty in about ${count} weeks.`), none: "Nothing holds this city back right now.", empire: "The empire",
  problems, cures, week: "a week",
  limits: {
    homesFull: "No free home is left", paused: "You have paused this building", water: "The city has too little water for it", soil: "The soil is tired", unrest: "The province is in revolt or occupied", age: "Newer methods have overtaken it. A more recent building does the same work better.",
    schools: "Nobody here has learned these trades yet. Schools and quarters teach them.", nobility: "Nobility never comes from ordinary homes. It needs a noble residence, a respected throne and time.",
  },
  group: (count: string, group: string) => `${count} ${group} missing`,
};
type DiagnosisTexts = typeof english;
const french: DiagnosisTexts = {
  heading: "Problèmes et solutions", what: "Ce qui se passe", why: "Pourquoi", next: "Si rien ne change", cure: "Ce que vous pouvez faire", explain: "Pourquoi ?", weeks: (count) => (count <= 1 ? "Les réserves seront vides d'ici une semaine." : `Les réserves seront vides dans ${count} semaines environ.`), none: "Rien ne freine cette ville pour l'instant.", empire: "L'empire", week: "par semaine",
  problems: {
    falling: { title: "La population recule", what: (amount, place) => `${place} perd ${amount} habitants par semaine.`, next: "Moins d'habitants, c'est moins de bras, moins d'impôts et des ateliers vides." },
    stalled: { title: "La population ne grandit plus", what: (_, place) => `Presque plus personne ne s'installe à ${place}.`, next: "Les nouveaux bâtiments manqueront bientôt de travailleurs." },
    full: { title: "Les logements sont pleins", what: (_, place) => `${place} n'a plus de place pour de nouvelles familles.`, next: "La croissance s'arrête là, et les rues trop pleines deviennent malheureuses." },
    loss: { title: "L'empire perd de l'argent", what: (amount) => `Chaque semaine, il sort ${amount} cobalt de plus qu'il n'en rentre.`, next: "Quand le trésor est vide, équipes et soldats ne sont plus payés et tout ralentit." },
    foodLow: { title: "La nourriture diminue", what: (amount) => `Chaque semaine, l'empire mange ${amount} de nourriture de plus qu'il n'en rentre.`, next: "Quand les greniers sont vides, les naissances s'arrêtent, les décès augmentent et des familles partent." },
    waterLow: { title: "L'eau diminue", what: (amount) => `Chaque semaine, l'empire consomme ${amount} d'eau de plus qu'il n'en rentre.`, next: "La soif abîme d'abord les récoltes, puis fait partir les habitants." },
    understaffed: { title: "Des postes restent vides", what: (amount, place) => `${place} n'arrive pas à pourvoir ${amount} postes.`, next: "Un bâtiment sans son personnel ne produit qu'une partie de ce qu'il pourrait." },
    idle: { title: "Ce bâtiment tourne au ralenti", what: (amount) => `Il fonctionne à ${amount} % de ce qu'il pourrait faire.`, next: "Vous payez tout son entretien pour une petite part de sa production." },
  },
  cures: {
    buildHomes: "Construire des logements : {work}", buildNoble: "Construire une résidence noble", grow: "Produire plus de nourriture : {work}", buildWater: "Apporter plus d'eau : {work}", calmTaxes: "Baisser les impôts", buildTemple: "Construire un temple : {work}", openJobs: "Créer du travail : {work}", learnMedicine: "Étudier la médecine : {tech}", betterHomes: "Construire de meilleurs logements : {work}",
    buyFood: "Acheter de la nourriture au marché", buyWater: "Acheter de l'eau au marché", lowerExpenses: "Revoir vos armées", raiseTaxes: "Ajuster les impôts", sellGoods: "Vendre vos surplus", tradeRoute: "Ouvrir une route commerciale",
    train: "Former des {group} : {work}", setPriority: "Choisir qui est servi en premier", resume: "Ouvrir le bâtiment et reprendre le travail", restoreSoil: "Restaurer le sol : {work}", seeCity: "Voir la ville", calmProvince: "Apaiser la province",
  },
  limits: {
    homesFull: "Il ne reste aucun logement libre", paused: "Vous avez suspendu ce bâtiment", water: "La ville manque d'eau pour lui", soil: "Le sol est épuisé", unrest: "La province est en révolte ou occupée", age: "Des méthodes plus récentes l'ont dépassé. Un bâtiment plus moderne fait mieux le même travail.",
    schools: "Personne ici n'a encore appris ces métiers. Les écoles et les quartiers les enseignent.", nobility: "La noblesse ne vient jamais des logements ordinaires. Il lui faut une résidence noble, un trône respecté et du temps.",
  },
  group: (count, group) => `${count} ${group} manquants`,
};
export const diagnosisTexts = live(english, french);

const typeName = (type: Cure["work"]): string => (!type ? "" : type in cityTexts.works ? cityTexts.works[type as keyof typeof cityTexts.works].name : t.buildings[type as keyof typeof t.buildings].name);
export const describeCure = ({ id, work, tech, group }: Cure): string =>
  diagnosisTexts.cures[id].replace("{work}", typeName(work)).replace("{tech}", tech ? t.living.technology.technologies[tech].name : "").replace("{group}", group ? workforceTexts.groups[group].many.toLowerCase() : "");
export function describeCause(cause: Cause): { label: string; value: string | null } {
  switch (cause.kind) {
    case "factor": return { label: t.economy.growth[cause.id], value: t.economy.population.percent(formatRate(cause.points)) };
    case "expense": return { label: sourceName(cause.source), value: formatNumber(-cause.amount) };
    case "group": return { label: diagnosisTexts.group(formatNumber(cause.count), workforceTexts.groups[cause.group].many.toLowerCase()), value: null };
    case "limit": return { label: diagnosisTexts.limits[cause.id], value: null };
  }
}
export function describeDiagnosis(campaign: Campaign, { id, cityId, amount, weeks }: Diagnosis): { title: string; what: string; next: string } {
  const place = cityId ? (campaign.cities.list.find((city) => city.id === cityId)?.name ?? campaign.atlas.sites[cityId]!.name) : diagnosisTexts.empire;
  const { title, what, next } = diagnosisTexts.problems[id];
  return { title, what: what(formatNumber(Math.round(amount)), place) + (weeks !== null && weeks < 60 ? ` ${diagnosisTexts.weeks(weeks)}` : ""), next };
}
