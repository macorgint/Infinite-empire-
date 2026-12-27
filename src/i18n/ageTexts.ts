import type { AgeId, AgeMeasure, HistoricPath, InstitutionId } from "@/core/types";
import type { CourtReaction, ProclaimRefusal } from "@/core/ages";
import { ageTextsFr } from "./fr/ageTexts";
import { live } from "./language";

export interface AgeText {
  name: string;
  /** Identité de l'âge, en une phrase. */
  motto: string;
  text: string;
  /** Techniques, architecture, politique, armées, économie. */
  technology: string;
  architecture: string;
  politics: string;
  military: string;
  economy: string;
  opportunity: string;
  challenge: string;
  dynasty: string;
}

const ages: Readonly<Record<AgeId, AgeText>> = {
  firstCrowns: {
    name: "Age of First Crowns", motto: "A city, a well, and someone who dares to rule.",
    text: "Nephar begins as a handful of thrones around the water. Memses is one of them, and nobody owes it anything yet.",
    technology: "Water, stone and the first crystals, handled with gloves.", architecture: "Low houses of sandstone, a palace that is also a granary.", politics: "The ruler knows most petitioners by name.",
    military: "Guards who go home for the harvest.", economy: "Barter, wells and one good market.", opportunity: "Free lands wait beyond the last field.", challenge: "One bad season can empty the city.", dynasty: "A family becomes a dynasty the day someone inherits.",
  },
  greatDynasties: {
    name: "Age of Great Dynasties", motto: "Names begin to weigh more than walls.",
    text: "Families have learnt to count their ancestors, and courts to count their allies. Every wedding is now a message.",
    technology: "Genealogies, seals and archives that can prove a claim.", architecture: "Houses put their emblem above the door. The Hall of Lineages opens.", politics: "Great houses speak at court and expect to be heard.",
    military: "Sons and daughters of the houses lead the first standing companies.", economy: "Dowries and privileges move as much cobalt as caravans.", opportunity: "Marriages open doors that envoys cannot.", challenge: "Every house you favour has a rival that noticed.", dynasty: "Titles, branches and claims now follow a person for life.",
  },
  monumentalExpansion: {
    name: "Age of Monumental Expansion", motto: "What we build will speak when we cannot.",
    text: "The realm grows in stone. Quarries work at night, and distant cities learn the measures of Memses.",
    technology: "Geometry fine enough to lift a hall without pillars.", architecture: "Processional ways, dynastic monuments, cities planned before they are lived in.", politics: "Masons and priests argue over who will sign the walls.",
    military: "Armies protect sites as often as borders.", economy: "Stone and labour are worth more than rare goods.", opportunity: "New cities rise faster and further.", challenge: "Great works eat the treasury before they feed it.", dynasty: "A monument remembers the ruler who ordered it, and the one who could not finish.",
  },
  imperialConsolidation: {
    name: "Age of Imperial Consolidation", motto: "One law, many accents.",
    text: "The provinces are no longer far away. Roads, codes and governors turn a collection of lands into an empire.",
    technology: "Provincial codes, couriers and shared measures.", architecture: "The Hall of Measures, courthouses and road stations.", politics: "Governors gain power, and old houses lose some of theirs.",
    military: "Permanent garrisons and a real chain of command.", economy: "Taxes arrive on time, which surprises everyone.", opportunity: "Well held provinces give their full strength.", challenge: "Local customs do not disappear by decree.", dynasty: "A dynastic confederation with another crown becomes thinkable.",
  },
  scientificAwakening: {
    name: "Age of Scientific Awakening", motto: "The question is now a respectable profession.",
    text: "Scholars stop asking permission. Old mysteries turn into instruments, and temples learn to share the night sky.",
    technology: "Simulation, crystal fabrication and the study of ancient machines.", architecture: "Houses of Discovery, observatories, open lecture halls.", politics: "Learned families rise. Keepers of custom take notes.",
    military: "Engineers sit in the war council.", economy: "Workshops start to look like laboratories.", opportunity: "Knowledge opens faster than ever.", challenge: "Old workshops fall behind, and tradition feels insulted.", dynasty: "A scholar in the family is worth a general.",
  },
  advancedCivilization: {
    name: "Age of Advanced Civilization", motto: "The desert has become a choice.",
    text: "Climate, power and transport obey plans. Cities think about comfort, and neighbours think about catching up.",
    technology: "Power grids, climate buildings and imperial networks.", architecture: "Harmonic districts, shaded towers, gardens in the air.", politics: "Assemblies expect explanations as well as orders.",
    military: "Fewer soldiers, better machines, longer reach.", economy: "Industry and grand markets feed one another.", opportunity: "Large populations live well, and trade follows them.", challenge: "Comfort is thirsty, and it is noticed when it stops.", dynasty: "Two crowns that trust each other may one day become one realm.",
  },
  crystalRenaissance: {
    name: "Crystal Renaissance", motto: "The first light, understood at last.",
    text: "Crystal is no longer only burned, cut or sold. Nephar learns to listen to it, and finds its own beginnings there.",
    technology: "Resonance, conversion and crystal harmony.", architecture: "Spires that keep the evening light until morning.", politics: "The throne speaks for a civilization, and is judged as one.",
    military: "The Radiant Guard is seen more often than it fights.", economy: "Crystal carries value, energy and memory.", opportunity: "The other realms look towards Memses.", challenge: "There is no older example left to follow.", dynasty: "The family tree is now read like a history of the world.",
  },
};
const institutions: Readonly<Record<InstitutionId, { name: string; text: string }>> = {
  councilOfHouses: { name: "Council of Houses", text: "The great houses gain a seat, and a reason to keep the peace." }, crownCourt: { name: "Crown Court", text: "All honours pass through the palace." }, scribalOrder: { name: "Scribal Order", text: "What is written down is no longer lost." },
  guildOfMasons: { name: "Guild of Masons", text: "Builders share their secrets with the crown, and only with it." }, sacredEnclosures: { name: "Sacred Enclosures", text: "Each city keeps a place where nobody hurries." }, royalRoads: { name: "Royal Roads", text: "Armies and harvests use the same straight lines." },
  provincialGovernors: { name: "Provincial Governors", text: "The provinces manage themselves, and send the difference." }, codeOfLaws: { name: "Code of Laws", text: "The same fault has the same price everywhere." }, standingHost: { name: "Standing Host", text: "Soldiers who train even when nothing threatens." },
  freeAcademies: { name: "Free Academies", text: "Anyone who passes the door may ask a question." }, royalLaboratories: { name: "Royal Laboratories", text: "The crown pays, and reads the results first." }, militarySciences: { name: "Military Sciences", text: "Battles are studied before they are fought." },
  civicAssemblies: { name: "Civic Assemblies", text: "Cities debate their own affairs, loudly." }, grandMarkets: { name: "Grand Markets", text: "Prices are posted, and strangers are welcome." }, hiddenService: { name: "Hidden Service", text: "Officially, it does not exist and has no budget." },
  crystalConcord: { name: "Crystal Concord", text: "The realms agree on how crystal may be used." }, eternalArchive: { name: "Eternal Archive", text: "Everything Nephar knows, kept in light." }, radiantGuard: { name: "Radiant Guard", text: "They shine, and nobody tests whether it is only for show." },
};
const measures: Readonly<Record<AgeMeasure, string>> = {
  maturity: "Weeks in the present age", techs: "Technologies mastered", keyTechs: "Key technologies", people: "People of the capital and cities", cities: "Cities", lands: "Provinces", works: "Total level of works", calm: "Satisfaction", order: "Average stability of the provinces", legitimacy: "Legitimacy", line: "People in the line of succession",
  army: "Soldiers", treaties: "Active treaties", routes: "Trade routes", discoveries: "Places studied and mysteries advanced", monuments: "Palace, temples and monuments", prestige: "Prestige of the dynasty", knowledge: "Advanced technologies", houses: "Great houses at 20 or above",
};
const paths: Readonly<Record<HistoricPath, { name: string; text: string }>> = {
  military: { name: "By the sword", text: "Campaigns and sieges marked these years." }, scholarly: { name: "By knowledge", text: "Discoveries and technologies marked these years." }, diplomatic: { name: "By the word", text: "Treaties and alliances marked these years." },
  commercial: { name: "By trade", text: "Routes and markets marked these years." }, builder: { name: "By stone", text: "Cities and great works marked these years." }, dynastic: { name: "By blood", text: "Weddings, births and successions marked these years." }, balanced: { name: "By patience", text: "No single force marked these years, and none was missing." },
};
const reactions: Readonly<Record<CourtReaction, string>> = { admiration: "admires it and says so", envy: "praises it with clenched teeth", alarm: "counts its soldiers", indifference: "says nothing" };
const refusals: Readonly<Record<Exclude<ProclaimRefusal["reason"], "resources">, string>> = {
  complete: "There is no later age in the histories of Nephar.", needs: "The empire does not meet every requirement yet.", institution: "Choose one of the institutions of this age.", succession: "The throne must have a ruler first.",
};

const englishAgeTexts = {
  ages, institutions, measures, paths, reactions, refusals,
  title: "Ages of Nephar", intro: "An age is not bought. It recognises what your empire has become, in every field.",
  current: "Present age", since: (when: string) => `Since ${when}`, next: "Next age", last: "Your empire has reached the last age known to history.", progress: "Progress", ready: "Ready to be proclaimed", notReady: "Still to be earned",
  foundations: "Required", pathsTitle: (count: number) => `Your own way: at least ${count} of these`, met: "Met", missing: "Missing", keyTechs: "Key technologies", known: "Known", unknown: "Not known yet",
  gives: "What the age brings", costs: "What it demands every week", works: "New buildings", techs: "New technologies", institution: "Founding institution", chooseInstitution: "Choose the institution that will carry this age. Only one, and for good.",
  proclaim: (age: string) => `Proclaim the ${age}`, ceremony: "Cost of the ceremonies", consequences: "Consequences", consequenceList: ["Older works stay where they are. Some fall behind and produce 12% less.", "Your oldest great work becomes a historic monument, a source of influence and pride.", "Great houses, neighbours and the family will react."],
  adopt: "Found this institution", inferred: "Recognised from an earlier game", institutionOpen: "This age still waits for its institution.",
  traits: { technology: "Knowledge", architecture: "Architecture", politics: "Politics", military: "Armies", economy: "Economy", opportunity: "Opportunity", challenge: "Challenge", dynasty: "Dynasty" },
  courtFactors: { knowledge: "Knowledge", lands: "Provinces", cities: "Cities and roads", order: "Stability", ties: "Treaties", trouble: "Crisis", temper: "Character of the court" },
  history: "The road so far", historyEntry: (when: string, ruler: string) => (ruler ? `${when}, under ${ruler}` : when), monuments: "Historic monuments", monumentEntry: (name: string, place: string) => `${name}, ${place}`, noMonuments: "No work of your empire is old enough yet.",
  realms: "The other realms", realmsText: "Each realm moves at its own pace, by its lands, its peace and its character.", ahead: "Ahead of you", behind: "Behind you", level: "Same age as you", unknownRealm: "Unknown", effects: "What a difference of age changes", effectsText: "A realm in a later age fights better, trades more and listens less to a court it finds old-fashioned.",
  timeline: "The seven ages", obsolete: "Outdated in this age", obsoleteHelp: (work: string) => `This work produces 12% less since your empire changed age. ${work} does better.`, historic: "Historic monument", dismiss: "Continue", announced: "A new age begins",
  entries: {
    proclaimed: { title: "The {age} begins", text: "{name} proclaimed the {age} and founded the {institution}. {path}" }, monument: { title: "{work} becomes a monument", text: "In {place}, people now lower their voices in front of it: {work} belongs to history." },
    institution: { title: "Foundation: {institution}", text: "The {age} received its institution, late but in good order." },
  },
  notes: { ready: "The empire is ready for a new age: the {age}. The throne can proclaim it." },
  news: { newAge: "{k} enters the {age}.", reaction: "{k} hears that Nephar has entered the {age}: its court {reaction}." },
};
export type AgeTexts = typeof englishAgeTexts;
export const ageTexts = live(englishAgeTexts, ageTextsFr);
