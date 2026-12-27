import { CAPITAL_NAME } from "@/core/world/capital";
import { explorationTextsFr } from "./fr/explorationTexts";
import { live, type Full } from "./language";
import type { Compass } from "@/core/atlas";
import type { ExplorerSkill } from "@/core/exploration";
import type {
  ChartedBy, DiscoveryKind, EscortId, Expedition, ExpeditionGoal, ExplorerRole, MysteryChoice, MysteryId, MysteryStage, RiskLevel, SupplyId, TroubleId, Visibility,
} from "@/core/types";

interface Named { name: string; text: string }
interface MysteryText {
  name: string;
  /** Ce que l'on en sait à chaque étape : rien n'est dévoilé d'avance. */
  rumour: string;
  located: string;
  investigated: string;
  recovered: string;
  choices: Record<MysteryChoice, Named>;
  settled: Record<MysteryChoice, string>;
}

const roles: Record<ExplorerRole, Named> = {
  royalExplorer: { name: "Royal Explorer", text: "Speaks for the throne. One quarter more prestige on return." },
  cartographer: { name: "Cartographer", text: "Sees one tile further along the whole road." },
  desertScout: { name: "Desert Scout", text: "Travels faster and avoids the worst of the desert." },
  archaeologist: { name: "Archaeological Leader", text: "Finds hidden ruins and learns more from old places." },
  researcher: { name: "Scientific Researcher", text: "Learns more from every place that is studied." },
  reconnaissance: { name: "Reconnaissance Officer", text: "Sees one tile further and moves quickly." },
};
const goals: Record<ExpeditionGoal, Named> = {
  chart: { name: "Chart unknown lands", text: "Walk past the edge of the map and draw what is there." },
  prospect: { name: "Search for deposits", text: "Survey a province tile by tile, rare veins included." },
  study: { name: "Study a place", text: "Stay at a known site and learn its lasting lesson." },
  scout: { name: "Observe a kingdom", text: "Exact knowledge of its strength for two seasons." },
  recover: { name: "Recover a secret", text: "Bring back what an investigated mystery still holds." },
};
const escorts: Record<EscortId, string> = { none: "Leader alone", guides: "Desert guides", guards: "Palace guards", company: "Armed company" };
const supplies: Record<SupplyId, string> = { light: "Light", standard: "Standard", ample: "Ample", equipped: "Ample, with field equipment" };
const risks: Record<RiskLevel, string> = { low: "Low", moderate: "Moderate", high: "High", extreme: "Extreme" };
const troubles: Record<TroubleId, string> = {
  storm: "a sandstorm", thirst: "a shortage of water", raiders: "raiders", illness: "illness in the camp", trespass: "border guards who asked for papers", lostTrail: "a lost trail",
};
const stages: Record<Expedition["stage"], string> = { outbound: "On the way out", working: "At work on site", returning: "On the way home", back: "Returned" };
const compass: Record<Compass, string> = { north: "north", northEast: "north-east", east: "east", southEast: "south-east", south: "south", southWest: "south-west", west: "west", northWest: "north-west" };
const visibility: Record<Visibility, string> = { unknown: "Unknown", discovered: "Known, out of sight", visible: "In sight" };
const charted: Record<ChartedBy, string> = { home: `Known since the foundation of ${CAPITAL_NAME}`, patrol: "Seen by your patrols", envoy: "Described by your envoys", expedition: "Charted by an expedition", archive: "Known from the old maps" };
const skills: Record<ExplorerSkill, string> = { exploration: "Exploration", intelligence: "Intelligence", survival: "Survival", leadership: "Leadership", curiosity: "Curiosity" };
const kinds: Record<DiscoveryKind, string> = { geographical: "Geographical", historical: "Historical", scientific: "Scientific", strategic: "Strategic" };
const mysteryStages: Record<MysteryStage, string> = { hidden: "Unheard of", rumoured: "A rumour", located: "Located", investigated: "Investigated", recovered: `Its secret is in ${CAPITAL_NAME}`, settled: "Settled" };

const mysteries: Record<MysteryId, MysteryText> = {
  buriedComplex: {
    name: "The Halls Beneath", rumour: "Herders speak of doors in the bedrock, older than the first dynasty.",
    located: "Straight corridors run under the sand. No known dynasty cut stone this way.",
    investigated: "The halls were a place of research. Their builders measured stone, light and patience.",
    recovered: `Measuring rods, moulds and wall plans have reached ${CAPITAL_NAME}. The halls await your decision.`,
    choices: {
      exploit: { name: "Reopen the workshops", text: "The halls serve the quarries and the refineries." },
      preserve: { name: "Seal and honour them", text: "A place of pilgrimage that no tool may touch." },
      study: { name: "Give them to the scholars", text: "Every wall is copied before anything is moved." },
    },
    settled: { exploit: "The old workshops ring with hammers again.", preserve: "Pilgrims now walk the silent corridors.", study: `The scholars of ${CAPITAL_NAME} work among the ancient plans.` },
  },
  ancientEngine: {
    name: "The Warm Engine", rumour: "Caravans avoid a place where the ground stays warm through the night.",
    located: "A machine of black stone and crystal still draws heat from the depths. Nobody knows for whom.",
    investigated: "The engine turns the heat of the earth into a steady current. Most of its channels are intact.",
    recovered: "One regulator and three conductors have been brought back, unbroken. They open the energy studies.",
    choices: {
      exploit: { name: "Wake the engine", text: "Its current feeds the refineries." },
      preserve: { name: "Let it sleep", text: "The warmth remains a wonder shared by all." },
      study: { name: "Take its measure", text: "Learn the principle before using the machine." },
    },
    settled: { exploit: `The Warm Engine now feeds the refineries of ${CAPITAL_NAME}.`, preserve: "The engine sleeps under guard, warm as ever.", study: `The principle of the engine is taught in ${CAPITAL_NAME}.` },
  },
  sunkenCity: {
    name: "The City Below", rumour: "Wells in the far provinces sometimes return the echo of a street.",
    located: "Terraces descend under an overhang, far below the reach of the sun. They are empty and well kept.",
    investigated: "Thousands lived here on a hidden river. They left in good order, carrying their records.",
    recovered: `Water gates, seals and house registers have reached ${CAPITAL_NAME}. The city awaits your decision.`,
    choices: {
      exploit: { name: "Settle families there", text: "New homes and the trade that follows." },
      preserve: { name: "Keep it as it was left", text: "A shared memory that steadies the realm." },
      study: { name: "Follow the hidden river", text: "Learn how a city lived on so little water." },
    },
    settled: { exploit: "Lamps burn again in the City Below.", preserve: "The City Below is kept exactly as it was found.", study: "The hidden river has taught its lesson to your engineers." },
  },
  silentMonument: {
    name: "The Unfinished Answer", rumour: "Travellers describe a monument that casts no shadow at noon on one day of the year.",
    located: "A vast structure stands alone, aligned on nothing the astronomers can name.",
    investigated: "The monument marks distances. Lines cut in its base point to places far beyond the known roads.",
    recovered: `Rubbings of all its lines have been laid side by side in ${CAPITAL_NAME}. The monument awaits your decision.`,
    choices: {
      exploit: { name: "Quarry the outer ring", text: "Fine stone and crystal inlays." },
      preserve: { name: "Declare it sacred", text: "The whole empire recognises the sign." },
      study: { name: "Read its distances", text: "Its lines guide every later expedition." },
    },
    settled: { exploit: `The outer ring now stands in the walls of ${CAPITAL_NAME}.`, preserve: "The Unfinished Answer is sacred ground.", study: "Explorers now steer by the monument's lines." },
  },
  sealedArchive: {
    name: "The Archive of Patience", rumour: "An old song counts the steps to a library that was closed on purpose.",
    located: "A door without a handle, covered with the same sentence in nine scripts.",
    investigated: "The archive is intact. It was sealed so that nobody would read it too early.",
    recovered: `The first shelves have been opened and copied in ${CAPITAL_NAME}. The rest awaits your decision.`,
    choices: {
      exploit: { name: "Sell copies abroad", text: "Every court will pay to read it." },
      preserve: { name: "Teach from it slowly", text: "Schools gain more than workshops." },
      study: { name: "Open every shelf", text: "The largest gift ever made to your scholars." },
    },
    settled: { exploit: "Copies of the archive are sold in every capital.", preserve: "The archive opens one shelf a year, for the schools.", study: "Every shelf of the archive has been read." },
  },
  lostRoads: {
    name: "The Roads Under Sand", rumour: "After great storms, a straight line shows for one morning across the dunes.",
    located: "A paved way lies under the sand, wide enough for ten carts and still level.",
    investigated: "The roads joined far cities. Relay halls stand along them at one day's distance.",
    recovered: `The plan of the whole network has been redrawn in ${CAPITAL_NAME}. The roads await your decision.`,
    choices: {
      exploit: { name: "Reopen them to trade", text: "Caravans travel faster and earn more." },
      preserve: { name: "Mark them as heritage", text: "Each relay hall becomes a shrine." },
      study: { name: "Copy how they were built", text: "Armies and expeditions gain speed." },
    },
    settled: { exploit: "Caravans roll on the ancient roads once more.", preserve: "The relay halls are shrines along the old way.", study: "Your engineers build as the ancients did." },
  },
};

const englishExplorationTexts = {
  tabs: { expeditions: "Expeditions", discoveries: "Discoveries", mysteries: "Mysteries", deposits: "Deposits" },
  sections: "Exploration sections",
  expedition: "Expedition",
  roles, goals, escorts, supplies, risks, troubles, stages, compass, visibility, charted, skills, kinds, mysteryStages, mysteries,
  known: "World charted",
  progress: (tiles: string) => `${tiles} land tiles charted`,
  active: "Expeditions under way",
  noneActive: "No expedition is travelling. Prepare one below.",
  slots: (used: number, max: number) => `${used} of ${max} expeditions`,
  prepare: "Prepare an expedition",
  goal: "Objective", destination: "Destination", leader: "Leader", role: "Role", escort: "Escort", supply: "Supplies",
  noTarget: { chart: "Every reachable land is already charted.", prospect: "Every province has been surveyed.", study: "No known place is left to study. Chart new lands first.", scout: "No foreign city has been seen yet. Chart new lands or sign a treaty.", recover: "No investigated mystery is waiting." } satisfies Record<ExpeditionGoal, string>,
  noLeader: "Nobody is free to travel. Members of the house and the court need health of 35 and no other duty.",
  unknownLand: (direction: string) => `Unknown land to the ${direction}`,
  chosenTile: "The tile chosen on the map",
  away: (distance: number, direction: string) => `${distance} tiles ${direction}`,
  estimate: "Estimate",
  days: (days: number) => (days === 1 ? "1 day" : `${days} days`),
  duration: "Duration", durationParts: (out: number, work: number, back: number) => `${out} out, ${work} on site, ${back} back`,
  risk: "Risk", riskHelp: "Trouble delays or hurts. Three troubles force the expedition to turn back.",
  unknownShare: (share: number) => `${share}% of the road is uncharted`,
  rewards: "Possible rewards",
  rewardsFor: {
    chart: "Map, places, prestige and a little insight for research.", prospect: "Every deposit of the province, rare veins included.", study: "Insight, prestige and a lasting effect.",
    scout: "Exact estimates of that kingdom and its city on the map.", recover: "The next chapter of the mystery, and a lasting decision.",
  } satisfies Record<ExpeditionGoal, string>,
  launch: "Send the expedition",
  recall: "Call them back",
  recallWarning: "They return with what they already know. The objective is lost.",
  recallConfirm: "Call them back", recallKeep: "Let them go on",
  homeIn: (days: number) => (days <= 1 ? "Home tomorrow" : `Home in ${days} days`),
  arriveIn: (days: number) => (days <= 1 ? "Arrives tomorrow" : `Arrives in ${days} days`),
  journal: "Travel report",
  past: "Past expeditions",
  noPast: "No expedition has returned yet.",
  kitNote: (needed: number, held: string) => `Field equipment takes ${needed} advanced equipment from the warehouse (${held} in store). It makes remote and dangerous land much safer.`,
  relicsFound: (count: number) => ` ${count} ancient ${count === 1 ? "relic goes" : "relics go"} to the warehouse, to sell or to study.`, minerals: (amount: string) => `and ${amount} rare minerals a week for the warehouse`,
  summary: (tiles: number, sites: number, prestige: number, insight: number) => `${tiles} tiles charted, ${sites} ${sites === 1 ? "place" : "places"} found, ${prestige} prestige, ${insight} insight.`,
  reports: {
    left: `The expedition leaves ${CAPITAL_NAME}.`, back: `The expedition enters ${CAPITAL_NAME}.`, turned: "Too many losses. The expedition turns back.",
    arrived: (land: string) => `They reach their goal in ${land}.`, province: (land: string) => `${land} is fully surveyed.`, site: (site: string) => `They find ${site}.`,
    studied: (site: string) => `The study of ${site} is complete.`, trouble: (trouble: string) => `They are delayed by ${trouble}.`, mystery: (mystery: string, stage: string) => `${mystery}: ${stage.toLowerCase()}.`,
  },
  nowhere: "open country", oldPlace: "an old place", deposit: (kind: string) => `${kind} deposit`,
  noDiscoveries: "Nothing has been found yet. Expeditions write their discoveries here.",
  discoveredBy: (name: string, day: number) => `${name}, day ${day}`,
  foundOn: (day: number) => `Day ${day}`,
  studied: "Studied", notStudied: "Can still be studied", studyIt: "Send a study expedition",
  lasting: "Lasting effect",
  mysteryIntro: "Six ancient mysteries lie on this map. Only rumours reach you until somebody goes to look.",
  untold: (count: number) => (count === 1 ? "One more mystery has not been heard of yet." : `${count} more mysteries have not been heard of yet.`),
  nextStep: { hidden: "", rumoured: "Chart the lands around it.", located: "Send an expedition to study it.", investigated: "Send an expedition to recover its secret.", recovered: "Decide its fate. The choice is final.", settled: "" } satisfies Record<MysteryStage, string>,
  rumourArea: (distance: number, direction: string) => `Somewhere to the ${direction}, about ${distance} tiles from ${CAPITAL_NAME}.`,
  decide: "Decide its fate",
  minesIntro: "Deposits in your own provinces can be opened. Each open deposit costs more than the last and produces every week.",
  mineOpen: "Open", mineYield: (amount: string) => `${amount} each week`, openMine: "Open this deposit", noDeposits: "No known deposit lies in your provinces.",
  uncharted: { title: "Uncharted land", lead: "No map of the empire shows this place. What lies here is unknown.", send: "Send an expedition", distance: `Distance from ${CAPITAL_NAME}`, tip: "Uncharted land" },
  knowledge: "Knowledge", state: "State", knownHow: "Source", since: (day: number) => `day ${day}`,
  refusals: {
    kit: "The warehouse needs 4 advanced equipment for a field kit.", leader: "This person cannot travel now.", route: "No road leads there.", site: "There is nothing left to do at this place.", limit: "Every expedition team is already travelling.", tooClose: `This place is at the gates of ${CAPITAL_NAME}. Your patrols already watch it.`,
    open: "This deposit is already open.", unknown: "This deposit has not been found yet.", foreign: "This land does not belong to you.",
  },
  insight: "insight", prestige: "prestige",
};
export const explorationTexts = live(englishExplorationTexts, explorationTextsFr);
export type ExplorationTexts = Full<typeof englishExplorationTexts>;
