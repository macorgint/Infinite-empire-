import type { AnnalCategory, JournalKind, MilestoneKind, NewsKind } from "@/core/types";
import type { ReignFact, ReignTheme } from "@/core/annals";
import { CAPITAL_NAME } from "@/core/world/capital";
import { live } from "./language";

type Titles<K extends string> = Readonly<Partial<Record<K, string>>>;

const some = (one: string, many: string) => (count: number): string => (count === 1 ? one : many.replace("#", String(count)));
const nb = (one: string, many: string) => (count: number): string => (count < 2 ? one : many.replace("#", String(count)));

const facts: Readonly<Record<ReignFact, (count: number) => string>> = {
  warsDeclared: some("declared 1 war", "declared # wars"), warsSuffered: some("was attacked once", "was attacked # times"), victories: some("won 1 battle", "won # battles"), defeats: some("lost 1 battle", "lost # battles"), conquests: some("conquered 1 province", "conquered # provinces"),
  landsJoined: some("gathered 1 free land", "gathered # free lands"), landsLost: some("lost 1 province", "lost # provinces"), peaces: some("made peace once", "made peace # times"), alliances: some("sealed 1 alliance", "sealed # alliances"), treaties: some("signed 1 treaty", "signed # treaties"),
  broken: some("saw 1 treaty broken", "saw # treaties broken"), reforms: some("passed 1 reform", "passed # reforms"), decisions: some("settled 1 affair of state", "settled # affairs of state"), tales: some("brought 1 great affair to its end", "brought # great affairs to their end"),
  births: some("welcomed 1 child", "welcomed # children"), marriages: some("celebrated 1 marriage", "celebrated # marriages"), buildings: some("completed 1 work", "completed # works"), cities: some("founded 1 city", "founded # cities"), techs: some("mastered 1 technology", "mastered # technologies"),
  crises: some("went through 1 political crisis", "went through # political crises"), revolts: some("faced 1 revolt", "faced # revolts"), shortages: some("suffered 1 shortage", "suffered # shortages"), scandals: some("suffered 1 scandal", "suffered # scandals"),
};
const themes: Readonly<Record<ReignTheme, { name: string; text: string }>> = {
  conqueror: { name: "A reign of conquest", text: "During the reign of {name}, the borders of Nephar moved with its armies." }, builder: { name: "A reign of builders", text: "During the reign of {name}, Nephar was a land of scaffolds and new walls." },
  diplomat: { name: "A reign of treaties", text: "During the reign of {name}, Nephar grew by its word more than by its sword." }, scholar: { name: "A reign of knowledge", text: "During the reign of {name}, the lamps of the scholars burned longer than any others." },
  reformer: { name: "A reign of decisions", text: "During the reign of {name}, the realm changed by the decisions of its throne." }, troubled: { name: "A troubled reign", text: "The reign of {name} is remembered for its trials." },
  brief: { name: "A brief reign", text: "The reign of {name} was too short for history to judge it." }, quiet: { name: "A quiet reign", text: "The reign of {name} was calm, and calm leaves few traces." },
};
const milestones: Readonly<Record<MilestoneKind, { title: string; text: string }>> = {
  summat: { title: "Summat: {count}", text: "The plants of Nephar have produced {count} Summat in all." }, lands: { title: "{count} provinces", text: "Nephar now governs {count} provinces." },
  people: { title: `${CAPITAL_NAME}: {count} people`, text: `The capital has reached {count} people.` }, cities: { title: "Cities of the empire: {count}", text: `Cities under the crown, besides ${CAPITAL_NAME}: {count}.` },
};

/** Titres des nouvelles que l'historien recopie du registre : la phrase entière suit. */
const noted: Titles<JournalKind> = {
  techDone: "New knowledge", branchDone: "A field of knowledge mastered", mysterySolved: "A mystery solved", cityFounded: "A city is founded", cityChartered: "A city receives its charter", cityGrown: "A city grows", workDone: "A work is completed",
  lineage: "Affairs of the family", ageReady: "A new age is near", summatLaw: "A new law on Summat", summatPolicy: "A new Summat policy", summatAffair: "A Summat affair", plotFound: "A plot uncovered", plotDone: "A plot succeeds", lawChanged: "A new law of succession",
  blocFormed: "A bloc is born", blocJoined: "A bloc grows", blocLeft: "A bloc loses a member", blocDissolved: "End of a bloc", accordSigned: "A Summat accord", accordEnded: "A Summat accord ends", exportBan: "Exports are closed", embargoed: "Embargo against Nephar", embargoLifted: "An embargo is lifted",
  foreignEmbargo: "Trade is cut", sanctioned: "Sanctions against Nephar", denounced: "Nephar is denounced", affairClosed: "An affair is closed", realmFractured: "A realm breaks apart", spyCrisis: "A spy crisis", crisisClosed: "A crisis is settled", foreignPlotDone: "A foreign plot succeeds",
  agentLost: "An agent is lost", merchantRenowned: "A merchant of renown", postOpened: "A new trading post", courtTale: "Elsewhere in the world",
};
const worldNews: Titles<NewsKind> = {
  warDeclared: "War between {k} and {o}", peace: "Peace between {k} and {o}", newRuler: "A new ruler in {k}", successionCrisis: "Succession crisis in {k}", kingdomFell: "The fall of {k}", vassalFreed: "{k} is free again", landSeceded: "{l} breaks away", summit: "The Council of Thrones meets",
  famineAbroad: "Famine in {k}", royalUnionAbroad: "A royal wedding between {k} and {o}", newAge: "{k} changes age", throneContested: "A throne is shaken in {k}", councilVerdict: "The Council of Thrones has judged", cityFoundedAbroad: "A new city abroad", siegeEnded: "End of the siege of {l}", commanderFamed: "A commander of renown", battleWon: "Victory at {l}", battleLost: "Defeat at {l}",
};

export const annalTexts = live({
  title: "Imperial Chronicle", tabs: { annals: "History of the empire", reigns: "Reigns", registry: "News of the empire" }, intro: "What the empire will remember, from the first day to this one.",
  categories: { dynastic: "Dynasty", military: "War", diplomacy: "Diplomacy", economy: "Economy", construction: "Construction", technology: "Knowledge", political: "Politics", ages: "Ages", marriages: "Marriages", succession: "Succession", characters: "Characters" } as Readonly<Record<AnnalCategory, string>>,
  filter: "Show", all: "Great moments", major: "Major events", minor: "Include smaller moments", people: "People", places: "Places", realms: "Realms", none: "Nothing of this kind has entered history yet.", more: (count: number) => `Show ${count} older`, year: (year: number) => `Year ${year}`, reignOf: (name: string) => `Reign of ${name}`,
  count: (count: number) => (count === 1 ? "1 entry" : `${count} entries`),
  legacy: { title: "The legacy of {name}", facts: (list: string) => `The throne ${list}.`, nothing: "No great deed was recorded.", grown: (before: string, after: string) => `The empire went from ${before} to ${after}.`, lands: some("1 province", "# provinces"), marks: (list: string) => `What was decided then still lasted at its end: ${list}.` },
  reign: { duration: "Length", now: "Still reigning", achievements: "Achievements", failures: "Failures", choices: "Decisions that counted", wars: "Wars and battles", alliances: "Alliances and treaties", reforms: "Reforms", family: "Dynasty", works: "Works and knowledge", noAchievements: "Nothing great to remember yet.", noFailures: "No failure on record.", noChoices: "No decision of weight yet.", quiet: "Nothing to report." },
  facts, themes, milestones, noted, worldNews,
}, {
  title: "Chronique impériale", tabs: { annals: "Histoire de l'empire", reigns: "Règnes", registry: "Nouvelles de l'empire" }, intro: "Ce dont l'empire se souviendra, du premier jour à aujourd'hui.",
  categories: { dynastic: "Dynastie", military: "Guerre", diplomacy: "Diplomatie", economy: "Économie", construction: "Construction", technology: "Savoir", political: "Politique", ages: "Âges", marriages: "Mariages", succession: "Succession", characters: "Personnages" },
  filter: "Afficher", all: "Grands moments", major: "Événements majeurs", minor: "Inclure les petits moments", people: "Personnes", places: "Lieux", realms: "Royaumes", none: "Rien de ce genre n'est encore entré dans l'histoire.", more: (count) => `Voir ${count} entrées plus anciennes`, year: (year) => `An ${year}`, reignOf: (name) => `Règne de ${name}`,
  count: (count) => (count < 2 ? `${count} entrée` : `${count} entrées`),
  legacy: { title: "L'héritage de {name}", facts: (list) => `Le trône ${list}.`, nothing: "Aucun haut fait n'a été consigné.", grown: (before, after) => `L'empire est passé de ${before} à ${after}.`, lands: nb("1 province", "# provinces"), marks: (list) => `Ce qui fut décidé alors durait encore à sa fin : ${list}.` },
  reign: { duration: "Durée", now: "Règne en cours", achievements: "Réussites", failures: "Échecs", choices: "Décisions qui ont compté", wars: "Guerres et batailles", alliances: "Alliances et traités", reforms: "Réformes", family: "Dynastie", works: "Ouvrages et savoir", noAchievements: "Rien de grand à retenir pour l'instant.", noFailures: "Aucun échec consigné.", noChoices: "Aucune décision de poids pour l'instant.", quiet: "Rien à signaler." },
  facts: {
    warsDeclared: nb("a déclaré 1 guerre", "a déclaré # guerres"), warsSuffered: nb("a été attaqué une fois", "a été attaqué # fois"), victories: nb("a gagné 1 bataille", "a gagné # batailles"), defeats: nb("a perdu 1 bataille", "a perdu # batailles"), conquests: nb("a conquis 1 province", "a conquis # provinces"),
    landsJoined: nb("a rallié 1 terre libre", "a rallié # terres libres"), landsLost: nb("a perdu 1 province", "a perdu # provinces"), peaces: nb("a conclu la paix 1 fois", "a conclu la paix # fois"), alliances: nb("a scellé 1 alliance", "a scellé # alliances"), treaties: nb("a signé 1 traité", "a signé # traités"),
    broken: nb("a vu 1 traité rompu", "a vu # traités rompus"), reforms: nb("a adopté 1 réforme", "a adopté # réformes"), decisions: nb("a tranché 1 affaire d'État", "a tranché # affaires d'État"), tales: nb("a mené 1 grande affaire à son terme", "a mené # grandes affaires à leur terme"),
    births: nb("a accueilli 1 enfant", "a accueilli # enfants"), marriages: nb("a célébré 1 mariage", "a célébré # mariages"), buildings: nb("a achevé 1 ouvrage", "a achevé # ouvrages"), cities: nb("a fondé 1 ville", "a fondé # villes"), techs: nb("a maîtrisé 1 technologie", "a maîtrisé # technologies"),
    crises: nb("a traversé 1 crise politique", "a traversé # crises politiques"), revolts: nb("a affronté 1 révolte", "a affronté # révoltes"), shortages: nb("a subi 1 pénurie", "a subi # pénuries"), scandals: nb("a subi 1 scandale", "a subi # scandales"),
  },
  themes: {
    conqueror: { name: "Un règne de conquêtes", text: "Sous le règne de {name}, les frontières de Nephar suivirent ses armées." }, builder: { name: "Un règne de bâtisseurs", text: "Sous le règne de {name}, Nephar fut un pays d'échafaudages et de murs neufs." },
    diplomat: { name: "Un règne de traités", text: "Sous le règne de {name}, Nephar grandit par sa parole plus que par l'épée." }, scholar: { name: "Un règne de savoir", text: "Sous le règne de {name}, les lampes des savants brûlèrent plus tard que toutes les autres." },
    reformer: { name: "Un règne de décisions", text: "Sous le règne de {name}, le royaume changea par les décisions de son trône." }, troubled: { name: "Un règne troublé", text: "On se souvient du règne de {name} pour ses épreuves." },
    brief: { name: "Un règne bref", text: "Le règne de {name} fut trop court pour que l'histoire le juge." }, quiet: { name: "Un règne paisible", text: "Le règne de {name} fut calme, et le calme laisse peu de traces." },
  },
  milestones: {
    summat: { title: "Summat : {count}", text: "Les usines de Nephar ont produit {count} Summat en tout." }, lands: { title: "{count} provinces", text: "Nephar gouverne maintenant {count} provinces." },
    people: { title: `${CAPITAL_NAME} : {count} habitants`, text: "La capitale a atteint {count} habitants." }, cities: { title: "Villes de l'empire : {count}", text: `Villes sous la couronne, en plus de ${CAPITAL_NAME} : {count}.` },
  },
  noted: {
    techDone: "Un nouveau savoir", branchDone: "Un domaine du savoir maîtrisé", mysterySolved: "Un mystère résolu", cityFounded: "Une ville est fondée", cityChartered: "Une ville reçoit sa charte", cityGrown: "Une ville grandit", workDone: "Un ouvrage est achevé",
    lineage: "Affaires de la famille", ageReady: "Un nouvel âge est proche", summatLaw: "Une nouvelle loi sur le Summat", summatPolicy: "Une nouvelle politique du Summat", summatAffair: "Une affaire de Summat", plotFound: "Un complot découvert", plotDone: "Un complot réussit", lawChanged: "Une nouvelle loi de succession",
    blocFormed: "Un bloc est né", blocJoined: "Un bloc s'agrandit", blocLeft: "Un bloc perd un membre", blocDissolved: "Fin d'un bloc", accordSigned: "Un accord sur le Summat", accordEnded: "Fin d'un accord sur le Summat", exportBan: "Les exportations sont fermées", embargoed: "Embargo contre Nephar", embargoLifted: "Un embargo est levé",
    foreignEmbargo: "Le commerce est coupé", sanctioned: "Sanctions contre Nephar", denounced: "Nephar est dénoncé", affairClosed: "Une affaire est close", realmFractured: "Un royaume se brise", spyCrisis: "Une crise d'espionnage", crisisClosed: "Une crise est réglée", foreignPlotDone: "Un complot étranger réussit",
    agentLost: "Un agent est perdu", merchantRenowned: "Un marchand de renom", postOpened: "Un nouveau comptoir", courtTale: "Ailleurs dans le monde",
  },
  worldNews: {
    warDeclared: "Guerre entre {k} et {o}", peace: "Paix entre {k} et {o}", newRuler: "{k} : un nouveau règne", successionCrisis: "{k} : une succession disputée", kingdomFell: "La chute de {k}", vassalFreed: "{k} retrouve sa liberté", landSeceded: "{l} fait sécession", summit: "Le Conseil des Trônes se réunit",
    famineAbroad: "{k} : la famine", royalUnionAbroad: "Un mariage royal unit {k} et {o}", newAge: "Un nouvel âge : {k}", throneContested: "Un trône vacille : {k}", councilVerdict: "Le Conseil des Trônes a jugé", cityFoundedAbroad: "Une ville nouvelle à l'étranger", siegeEnded: "{l} : fin du siège", commanderFamed: "Un commandant de renom", battleWon: "Victoire : {l}", battleLost: "Défaite : {l}",
  },
});
