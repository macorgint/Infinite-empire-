import { rankOf } from "@/core/ages/definitions";
import { ageRank } from "@/core/ages/state";
import { rulesOf } from "@/core/difficulty";
import { completeTech } from "@/core/research/research";
import { TECHNOLOGIES, costOfTech, technology } from "@/core/research/technologies";
import type { Campaign, Kingdom, KingdomId, TechBranch, TechId } from "@/core/types";
import type { Random } from "@/core/world/random";
import { decide } from "./decisions";
import { editKingdom, withRealm } from "./edit";
import { activeTreaties, foreignKingdoms, kingdomOf, landsOf, realmRandom, sum, thisWeek } from "./query";

/*
 * Le savoir des autres royaumes. Chacun mène une recherche à la fois, une fois par semaine : ses moyens
 * donnent le rythme, ses intérêts donnent la direction.
 */

type Leaning = Readonly<Partial<Record<TechBranch, number>>>;
const BY_PRIORITY: Readonly<Record<Kingdom["priority"], Leaning>> = {
  economy: { materials: 3, agriculture: 3, transport: 2, energy: 2 }, military: { military: 3, arms: 3, armoured: 3 }, defence: { military: 3, armoured: 3, arms: 2, medicine: 1 },
  diplomacy: { computing: 3, transport: 1, space: 1 }, expansion: { transport: 3, military: 2, space: 1 }, stability: { agriculture: 2, architecture: 3, medicine: 2 }, recovery: { medicine: 3, agriculture: 3 },
};
const BY_AMBITION: Readonly<Record<Kingdom["ambition"], Leaning>> = {
  expandBorders: { military: 2, transport: 1 }, controlTrade: { transport: 4, materials: 1 }, secureWater: { agriculture: 5 }, raiseArmies: { arms: 3, armoured: 3 }, keepPeace: { medicine: 2, computing: 2, architecture: 1 }, restoreClaims: { military: 3, archaeology: 1 },
};
const BY_GOVERNMENT: Readonly<Record<Kingdom["government"], Leaning>> = {
  absoluteMonarchy: { architecture: 2, computing: 1 }, nobleMonarchy: { armoured: 2, agriculture: 1 }, theocracy: { archaeology: 3, medicine: 2, heritage: 2 }, militaryKingdom: { arms: 3, armoured: 2, military: 2 },
  merchantRepublic: { transport: 3, computing: 2, materials: 1 }, tribalConfederation: { agriculture: 2, medicine: 1, space: 1 },
};

export interface LearningPart { id: "scholars" | "cities" | "wealth" | "exchange" | "trouble"; points: number }
/** Points de savoir gagnés chaque semaine, avec leurs raisons. */
export function learningOf(campaign: Campaign, id: KingdomId): { weekly: number; parts: readonly LearningPart[] } {
  const { realm } = campaign;
  const kingdom = kingdomOf(realm, id);
  const treaties = activeTreaties(realm, id);
  const parts: LearningPart[] = ([
    { id: "scholars", points: 4 + (kingdom.ruler?.attributes.scholarship ?? 4) * 0.8 }, { id: "cities", points: sum(landsOf(realm, id).map(({ development }) => development)) * 0.9 },
    { id: "wealth", points: Math.min(6, kingdom.stocks.gold / 180) }, { id: "exchange", points: treaties.filter(({ kind }) => kind === "science").length * 4 + Math.min(4, realm.lanes.filter(({ from, to }) => from === id || to === id).length * 1.2) },
    { id: "trouble", points: (kingdom.crisisUntil !== null ? -5 : 0) + (kingdom.stability < 35 ? -3 : 0) },
  ] as LearningPart[]).map(({ id: part, points }) => ({ id: part, points: Math.round(points * 10) / 10 })).filter(({ points }) => points !== 0);
  return { weekly: Math.max(2, Math.round(sum(parts.map(({ points }) => points)) * 10) / 10), parts };
}

const open = (techs: readonly TechId[], rank: number) => TECHNOLOGIES.filter(({ id, requires, mystery, age }) => (!age || rankOf(age) <= rank) && !techs.includes(id) && mystery === null && requires.every((other) => techs.includes(other)));

/** Recherche qu'une cour choisirait : ses besoins d'abord, le hasard ne fait que départager. */
export function chooseStudy(kingdom: Pick<Kingdom, "priority" | "ambition" | "government" | "techs">, random: Random, rank = 1): TechId | null {
  const { priority, ambition, government, techs } = kingdom;
  const worth = (branch: TechBranch) => (BY_PRIORITY[priority][branch] ?? 0) + (BY_AMBITION[ambition][branch] ?? 0) + (BY_GOVERNMENT[government][branch] ?? 0);
  return open(techs, rank).map(({ id, branch, tier }) => ({ id, score: worth(branch) * 2 + random.next() * 3 - tier * 1.6 })).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))[0]?.id ?? null;
}

/** Savoir d'un royaume au premier jour, ou à la semaine où une ancienne partie apprend à le compter. */
export function startingTechs(kingdom: Pick<Kingdom, "priority" | "ambition" | "government">, count: number, random: Random): readonly TechId[] {
  let techs: readonly TechId[] = [];
  while (techs.length < count) {
    const id = chooseStudy({ ...kingdom, techs }, random);
    if (!id) break;
    techs = [...techs, id];
  }
  return techs;
}

/** Donne une technique à un royaume, quel que soit le chemin qui l'y mène. */
export function teach(campaign: Campaign, id: KingdomId, tech: TechId): Campaign {
  if (id === campaign.realm.playerId) return completeTech(campaign, tech);
  const { techs, study } = kingdomOf(campaign.realm, id);
  return techs.includes(tech) ? campaign : withRealm(campaign, editKingdom(campaign.realm, id, { techs: [...techs, tech], study: study?.id === tech ? null : study }));
}

/** Une semaine d'étude dans toutes les cours étrangères. */
export function advanceLearning(campaign: Campaign): Campaign {
  const week = thisWeek(campaign);
  let next = campaign;
  for (const { id } of foreignKingdoms(campaign.realm)) {
    const kingdom = kingdomOf(next.realm, id);
    const current = kingdom.study ?? (() => { const chosen = chooseStudy(kingdom, realmRandom(campaign.worldSeed, `study-${id}-${kingdom.techs.length}`), ageRank(campaign, id)); return chosen && { id: chosen, points: 0 }; })();
    if (!current) continue;
    const points = Math.round((current.points + learningOf(next, id).weekly * rulesOf(campaign).research.pace) * 10) / 10;
    if (points < costOfTech(current.id)) {
      next = withRealm(next, editKingdom(next.realm, id, { study: { id: current.id, points } }));
      if (!kingdom.study && week > 0) next = decide(next, id, "study", BY_AMBITION[kingdom.ambition][technology(current.id).branch] ? "ambition" : "need", null, current.id);
      continue;
    }
    next = withRealm(next, editKingdom(next.realm, id, { techs: [...kingdom.techs, current.id], study: null }));
  }
  return next;
}
