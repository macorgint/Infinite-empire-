import { CAPITAL_NAME } from "@/core/world/capital";
import { noteTextsFr } from "./fr/noteTexts";
import { live } from "./language";
import type { ConcessionId } from "@/core/statecraft";
import type { CrisisAnswer } from "@/core/intelligence";
import type { AgeId, AccordKind, AimId, BlocKind, Campaign, CovertMissionId, CityStage, SummatAffairId, SummatLaw, SummatPolicy, WorkId, ForeignReaction, GoodId, IncidentOutcome, JournalKind, MysteryId, MysteryStage, RouteEventId, SuccessionLaw, TaleId, TechBranch, TechId, TraitId, TroubleId } from "@/core/types";
import { aimSubject, aimTexts as a } from "./aimTexts";
import { dynastyTexts } from "./dynastyTexts";
import { explorationTexts as x } from "./explorationTexts";
import { familyTexts as f } from "./familyTexts";
import { describeUnlock } from "./describeResearch";
import { technologyTexts as s } from "./technologyTexts";
import { technology } from "@/core/research/technologies";
import { siteNameOf } from "./siteNames";
import { cityTexts as c } from "./cityTexts";
import { summatTexts as su } from "./summatTexts";
import { covertTexts as cv } from "./covertTexts";
import { goodName } from "./goodNames";
import { grandTexts as g } from "./grandTexts";
import { statecraftTexts as sc } from "./statecraftTexts";
import { intelligenceTexts as sp } from "./intelligenceTexts";
import { tradeTexts } from "./tradeTexts";
import { storyTexts as st } from "./storyTexts";
import { formatNumber, formatSigned } from ".";
import { ageTexts } from "./ageTexts";
import { tellLineageNote } from "./describeLineage";
import { fillNames } from "./fillNames";
import { inText } from "./inText";

const tr = tradeTexts.notes;

const names = (params: Readonly<Record<string, string | number>>) => params as Readonly<Record<string, string>>;

export { fillNames };

export type Params = Readonly<Record<string, string | number>>;
type Teller = (params: Params, campaign: Campaign) => string;
export type NoteTexts = Partial<Record<JournalKind, Teller>>;

const TRAIT_NAMES = (id: string) => dynastyTexts.traits[id as TraitId].name.toLowerCase();
const LAW_NAMES = (id: string) => dynastyTexts.laws[id as SuccessionLaw].name.toLowerCase();

const G = (id: string | number | undefined) => goodName(id as GoodId);
const M = (id: string | number | undefined) => sp.missions[id as CovertMissionId].name;
const signed = (value: string | number | undefined) => formatSigned(Number(value));

/** Une phrase par nouvelle des systèmes vivants. */
const englishNotes: NoteTexts = {
  // Ces deux lignes lisent des livres qui suivent déjà la langue.
  ageReady: ({ age }) => fillNames(ageTexts.notes.ready, { age: ageTexts.ages[age as AgeId].name }), lineage: tellLineageNote,
  expeditionLeft: ({ name, goal, days }) => `${name} leaves ${CAPITAL_NAME} to ${x.goals[goal as keyof typeof x.goals].name.toLowerCase()}. Return expected in ${days} days.`,
  expeditionFound: ({ name, site }, campaign) => `${name} has found ${siteNameOf(campaign, String(site))}.`,
  expeditionBack: ({ name, tiles, sites, prestige, insight, relics }) => `${name} is back in ${CAPITAL_NAME}. ${x.summary(Number(tiles), Number(sites), Number(prestige), Number(insight))}${Number(relics) > 0 ? x.relicsFound(Number(relics)) : ""}`,
  expeditionTrouble: ({ name, trouble, days }) => `The expedition of ${name} met ${x.troubles[trouble as TroubleId]}${Number(days) > 0 ? ` and lost ${x.days(Number(days))}` : ""}.`,
  landsCharted: ({ tiles }) => `Patrols and envoys have added ${tiles} tiles to the map.`,
  mysteryLocated: ({ name, mystery }) => `${name} has located ${x.mysteries[mystery as MysteryId].name}. ${x.mysteries[mystery as MysteryId].located}`,
  mysteryStage: ({ mystery, stage }) => {
    const told = x.mysteries[mystery as MysteryId];
    return stage === "rumoured" ? `A rumour reaches ${CAPITAL_NAME}. ${told.rumour}` : `${told.name}. ${told[stage as Extract<MysteryStage, "investigated" | "recovered">]}`;
  },
  lifeStage: ({ name, stage, age }) => (stage === "elderly" ? `${name} turns ${age} and joins the elders of the house.` : stage === "child" ? `${name} is old enough to begin lessons. Choose a path of education.` : `${name} is now ${age}: childhood is ending.`),
  educationDone: ({ name, path, grade, trait }) => `${name} completes a ${f.paths[path as keyof typeof f.paths].name.toLowerCase()} education with ${f.grades[grade as keyof typeof f.grades].toLowerCase()} results${trait ? ` and is now known as ${TRAIT_NAMES(String(trait))}` : ""}.`,
  bondChanged: (params) => {
    const { matter, choice, first, second } = params;
    if (matter === "bond") return choice === "loving" ? `${first} and ${second} have become inseparable.` : `Things are now ${f.bonds[choice as keyof typeof f.bonds].toLowerCase()} between ${first} and ${second}.`;
    const told = f.matters[matter as keyof typeof f.matters];
    return choice ? `${told.title(names(params))}: ${told.choices[String(choice)]!.name.toLowerCase()}.` : `${told.title(names(params))}. The family awaits your word.`;
  },
  familyWish: ({ house, wish }) => `House ${house} hopes for ${f.wishes[wish as keyof typeof f.wishes].ask}.`,
  familyWishMet: ({ house, wish }) => `House ${house} has received ${f.wishes[wish as keyof typeof f.wishes].ask}. It will remember.`,
  familyWishLost: ({ house, wish }) => `House ${house} waited in vain for ${f.wishes[wish as keyof typeof f.wishes].ask}.`,
  marriageProposed: ({ name, partner, from, house, days }) =>
    from === "throne" ? `Envoys leave to ask for the hand of ${partner} for ${name}. Answer in ${days} days.` : from === "counter" ? `The family of ${partner} would accept ${name}, for a better dowry.` : `House ${house} offers the hand of ${partner} to ${name}.`,
  marriageMade: ({ name, partner, house }) => `${name} marries ${partner}${house ? ` of House ${house}` : ""}. ${CAPITAL_NAME} celebrates.`,
  marriageRefused: ({ name, partner, why }) => (why === "gone" ? `The match between ${name} and ${partner} is no longer possible.` : why === "late" ? `The family of ${partner} stops waiting for an answer about ${name}.` : why === "haggle" ? `The bargaining went too far. The match between ${name} and ${partner} is off.` : `The family of ${partner} declines the match with ${name}.`),
  familyHead: ({ house, name, gone }) => `${gone ? `${gone} has died. ` : ""}${name} now leads House ${house}.`,
  plotFound: ({ house, plot, name }) => (plot === "none" ? `The search of House ${house} finds nothing. They noticed it.` : `A plot in House ${house}: ${f.plots[plot as keyof typeof f.plots].name.toLowerCase()}. ${name} leads it.`),
  plotDone: ({ house, plot }) => `House ${house} has succeeded: ${f.plots[plot as keyof typeof f.plots].name.toLowerCase()}. ${f.plots[plot as keyof typeof f.plots].end}`,
  plotEnded: ({ house, answer }) => (answer === "stalled" ? `Talks with House ${house} fail, but they slow the plot.` : answer === "faded" ? `The plot of House ${house} has faded away.` : answer === "punish" ? `House ${house} is punished before the whole court.` : answer === "reward" ? `House ${house} accepts its reward and stops plotting.` : `House ${house} gives its word. The plot is over.`),
  lawChanged: ({ law, name }) => `${name} proclaims a new law of succession: ${LAW_NAMES(String(law))}.`,
  techDone: ({ tech }) => s.notes.done(s.technologies[tech as TechId].name, technology(tech as TechId).unlocks.map(describeUnlock).join(". ")),
  researchIdle: () => s.notes.idle,
  branchDone: ({ branch }) => s.notes.branch(s.branches[branch as TechBranch].name),
  caravanIn: ({ town, balance }) => tr.caravanIn(String(town), signed(balance)),
  routeOpened: ({ town, days }) => tr.routeOpened(String(town), Number(days)),
  routeBuilding: ({ town, days }) => tr.routeBuilding(String(town), Number(days)),
  routeEvent: ({ event, town, gold, days }) => g.routeEvents[event as RouteEventId].text(String(town), formatNumber(Math.abs(Number(gold))), Number(days)),
  routeProposal: ({ kingdom, town, good, reason }) => g.proposals.note(String(kingdom), String(town), inText(G(good)), g.proposals.reasons[reason as "surplus"]),
  routeStopped: ({ town }) => tr.routeStopped(String(town)),
  caravanRobbed: ({ town, share }) => tr.caravanRobbed(String(town), Number(share)),
  contractSigned: ({ kingdom, good, deliveries, interval }) => tr.contractSigned(String(kingdom), G(good), Number(deliveries), Number(interval)),
  contractEnded: ({ kingdom, good }) => tr.contractEnded(String(kingdom), G(good)),
  contractBroken: ({ kingdom, good, why }) => tr.contractBroken(String(kingdom), G(good), String(why)),
  contractOffer: ({ kingdom, good, name, side }) => tr.contractOffer(String(kingdom), G(good), String(name), String(side)),
  marketMoved: ({ town, good, percent }) => tr.marketMoved(String(town), G(good), Number(percent)),
  postOpened: ({ town }) => tr.postOpened(String(town)),
  merchantRenowned: ({ name, kingdom }) => tr.merchantRenowned(String(name), String(kingdom)),
  leverageUsed: ({ kingdom, gold }) => tr.leverageUsed(String(kingdom), formatNumber(Number(gold))),
  smuggled: ({ good, town, profit }) => cv.notes.smuggled(G(good), String(town), signed(profit)),
  smugglersCaught: ({ good, kingdom, reaction, days }) => cv.notes.caught(G(good), String(kingdom), cv.reactions[reaction as ForeignReaction].name, Number(days)),
  denounced: ({ kingdom, count }) => cv.notes.denounced(String(kingdom), Number(count)),
  sanctioned: ({ kingdom, kind }) => cv.notes.sanctioned(String(kingdom), String(kind)),
  embargoed: ({ kingdom, by, count }) => cv.notes.embargoed(String(kingdom), String(by), Number(count)),
  embargoLifted: ({ kingdom, by }) => cv.notes.embargoLifted(String(kingdom), String(by)),
  affairClosed: ({ kingdom, outcome }) => cv.notes.affairClosed(String(kingdom), cv.outcomes[outcome as IncidentOutcome]),
  tolerated: ({ good, kingdom }) => cv.notes.tolerated(G(good), String(kingdom)),
  cityFounded: ({ city, province, days }) => c.notes.cityFounded(String(city), String(province), Number(days)),
  citySettled: ({ city }) => c.notes.citySettled(String(city)),
  cityChartered: ({ city }) => c.notes.cityChartered(String(city)),
  cityGrown: ({ city, stage }) => c.notes.cityGrown(String(city), c.stages[Number(stage) as CityStage].name),
  cityTroubled: ({ city }) => c.notes.cityTroubled(String(city)),
  workDone: ({ city, work, level }) => c.notes.workDone(String(city), c.works[work as WorkId].name, Number(level)),
  roadDamaged: ({ town }) => c.roads.note(String(town)),
  caravanLost: ({ town, count }) => c.fleet.lost(String(town), Number(count)),
  summatLaw: ({ kingdom, law }) => su.notes.law(String(kingdom), su.laws[law as SummatLaw].name),
  summatPolicy: ({ policy }) => su.notes.policy(su.policies[policy as SummatPolicy].name),
  summatDelegation: ({ kingdom, name, quantity, law }) => su.notes.delegation(String(name), String(kingdom), Number(quantity), su.laws[law as SummatLaw].name),
  summatAffair: ({ affair, kingdom }) => su.notes.affair(su.affairs[affair as SummatAffairId].title, String(kingdom)),
  blocFormed: ({ kingdom, bloc, kind }) => sc.notes.blocFormed(String(kingdom), String(bloc), sc.blocs.kinds[kind as BlocKind].name),
  blocJoined: ({ kingdom, bloc }) => sc.notes.blocJoined(String(kingdom), String(bloc)),
  blocLeft: ({ kingdom, bloc }) => sc.notes.blocLeft(String(kingdom), String(bloc)),
  blocDissolved: ({ bloc }) => sc.notes.blocDissolved(String(bloc)),
  blocInvite: ({ kingdom, bloc, kind }) => sc.notes.blocInvite(String(kingdom), String(bloc), sc.blocs.kinds[kind as BlocKind].name),
  accordSigned: ({ kingdom, kind, quantity }) => sc.notes.accordSigned(String(kingdom), sc.accords[kind as AccordKind].name, Number(quantity)),
  accordEnded: ({ kingdom, kind, how }) => sc.notes.accordEnded(String(kingdom), sc.accords[kind as AccordKind].name, how === "done"),
  exportBan: ({ kingdom, weeks }) => sc.notes.exportBan(String(kingdom), Number(weeks)),
  exportBanLifted: ({ kingdom }) => sc.notes.exportBanLifted(String(kingdom)),
  concession: ({ kingdom, wish, won }) => sc.notes.concession(String(kingdom), sc.concessions[wish as ConcessionId].name, won === "yes"),
  realmFractured: ({ kingdom, count }) => sc.notes.realmFractured(String(kingdom), Number(count)),
  foreignEmbargo: ({ kingdom }) => sc.notes.foreignEmbargo(String(kingdom)),
  agentRecruited: ({ name }) => sp.notes.agentRecruited(String(name)),
  spyReport: ({ name, kind, kingdom, result }) => sp.notes.spyReport(String(name), M(kind), String(kingdom), result === "success"),
  spyCrisis: ({ kingdom, kind, captured }) => sp.notes.spyCrisis(String(kingdom), M(kind), captured === "yes"),
  crisisClosed: ({ kingdom, answer, won }) => sp.notes.crisisClosed(String(kingdom), answer === "silence" ? "" : sp.answers[answer as CrisisAnswer].name, won === "yes"),
  foreignPlot: ({ kingdom, kind, land }) => sp.notes.foreignPlot(String(kingdom), M(kind), String(land)),
  foreignPlotDone: ({ kind, land, kingdom, gold }) => sp.notes.foreignPlotDone(M(kind), String(land), String(kingdom), Number(gold)),
  agentFreed: ({ name }) => sp.notes.agentFreed(String(name)),
  agentLost: ({ name, kingdom }) => sp.notes.agentLost(String(name), String(kingdom)),
  goalMet: ({ aim, prestige, subject }, campaign) => a.notes.met(a.kinds[aim as AimId].title, aimSubject(campaign, aim as AimId, String(subject) || null), Number(prestige)),
  taleFaded: ({ tale, ...cast }) => st.notes.faded(fillNames(st.tales[tale as TaleId].title, cast)),
  courtTale: ({ kingdom, event, answer }) => fillNames(st.courts[String(event)]![String(answer)]!, { kingdom: kingdom! }),
  mysterySolved: ({ mystery, choice, prestige, insight }) => `${x.mysteries[mystery as MysteryId].settled[choice as "study"]} ${prestige} prestige and ${insight} insight gained.`,
};
export const NOTE_TEXTS: NoteTexts = live<NoteTexts>(englishNotes, noteTextsFr);
