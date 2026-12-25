import type { Campaign, JournalKind, MysteryId, MysteryStage, SuccessionLaw, TechBranch, TechId, TraitId, TroubleId } from "@/core/types";
import { dynastyTexts } from "./dynastyTexts";
import { explorationTexts as x } from "./explorationTexts";
import { familyTexts as f } from "./familyTexts";
import { describeUnlock } from "./describeResearch";
import { technologyTexts as s } from "./technologyTexts";
import { technology } from "@/core/research/technologies";
import { siteNameOf } from "./siteNames";

const names = (params: Readonly<Record<string, string | number>>) => params as Readonly<Record<string, string>>;

type Params = Readonly<Record<string, string | number>>;
type Teller = (params: Params, campaign: Campaign) => string;

const TRAIT_NAMES = (id: string) => dynastyTexts.traits[id as TraitId].name.toLowerCase();
const LAW_NAMES = (id: string) => dynastyTexts.laws[id as SuccessionLaw].name.toLowerCase();

/** Une phrase par nouvelle des systèmes vivants. */
export const NOTE_TEXTS: Partial<Record<JournalKind, Teller>> = {
  expeditionLeft: ({ name, goal, days }) => `${name} leaves Memses to ${x.goals[goal as keyof typeof x.goals].name.toLowerCase()}. Return expected in ${days} days.`,
  expeditionFound: ({ name, site }, campaign) => `${name} has found ${siteNameOf(campaign, String(site))}.`,
  expeditionBack: ({ name, tiles, sites, prestige, insight }) => `${name} is back in Memses. ${x.summary(Number(tiles), Number(sites), Number(prestige), Number(insight))}`,
  expeditionTrouble: ({ name, trouble, days }) => `The expedition of ${name} met ${x.troubles[trouble as TroubleId]}${Number(days) > 0 ? ` and lost ${x.days(Number(days))}` : ""}.`,
  landsCharted: ({ tiles }) => `Patrols and envoys have added ${tiles} tiles to the map.`,
  mysteryLocated: ({ name, mystery }) => `${name} has located ${x.mysteries[mystery as MysteryId].name}. ${x.mysteries[mystery as MysteryId].located}`,
  mysteryStage: ({ mystery, stage }) => {
    const told = x.mysteries[mystery as MysteryId];
    return stage === "rumoured" ? `A rumour reaches Memses. ${told.rumour}` : `${told.name}. ${told[stage as Extract<MysteryStage, "investigated" | "recovered">]}`;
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
  marriageMade: ({ name, partner, house }) => `${name} marries ${partner}${house ? ` of House ${house}` : ""}. Memses celebrates.`,
  marriageRefused: ({ name, partner, why }) => (why === "gone" ? `The match between ${name} and ${partner} is no longer possible.` : why === "late" ? `The family of ${partner} stops waiting for an answer about ${name}.` : why === "haggle" ? `The bargaining went too far. The match between ${name} and ${partner} is off.` : `The family of ${partner} declines the match with ${name}.`),
  familyHead: ({ house, name, gone }) => `${gone ? `${gone} has died. ` : ""}${name} now leads House ${house}.`,
  plotFound: ({ house, plot, name }) => (plot === "none" ? `The search of House ${house} finds nothing. They noticed it.` : `A plot in House ${house}: ${f.plots[plot as keyof typeof f.plots].name.toLowerCase()}. ${name} leads it.`),
  plotDone: ({ house, plot }) => `House ${house} has succeeded: ${f.plots[plot as keyof typeof f.plots].name.toLowerCase()}. ${f.plots[plot as keyof typeof f.plots].end}`,
  plotEnded: ({ house, answer }) => (answer === "stalled" ? `Talks with House ${house} fail, but they slow the plot.` : answer === "faded" ? `The plot of House ${house} has faded away.` : answer === "punish" ? `House ${house} is punished before the whole court.` : answer === "reward" ? `House ${house} accepts its reward and stops plotting.` : `House ${house} gives its word. The plot is over.`),
  lawChanged: ({ law, name }) => `${name} proclaims a new law of succession: ${LAW_NAMES(String(law))}.`,
  techDone: ({ tech }) => s.notes.done(s.technologies[tech as TechId].name, technology(tech as TechId).unlocks.map(describeUnlock).join(". ")),
  researchIdle: () => s.notes.idle,
  branchDone: ({ branch }) => s.notes.branch(s.branches[branch as TechBranch].name),
  mysterySolved: ({ mystery, choice, prestige, insight }) => `${x.mysteries[mystery as MysteryId].settled[choice as "study"]} ${prestige} prestige and ${insight} insight gained.`,
};
