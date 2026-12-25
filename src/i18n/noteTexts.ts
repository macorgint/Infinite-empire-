import type { Campaign, JournalKind, MysteryId, MysteryStage, TroubleId } from "@/core/types";
import { explorationTexts as x } from "./explorationTexts";
import { siteNameOf } from "./siteNames";

type Params = Readonly<Record<string, string | number>>;
type Teller = (params: Params, campaign: Campaign) => string;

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
  mysterySolved: ({ mystery, choice, prestige, insight }) => `${x.mysteries[mystery as MysteryId].settled[choice as "study"]} ${prestige} prestige and ${insight} insight gained.`,
};
