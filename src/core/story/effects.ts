import { reportCapital } from "@/core/capital/effects";
import { rulesOf } from "@/core/difficulty";
import { chanceOf } from "@/core/dynasty/decisions";
import { changeOpinion } from "@/core/dynasty/relationships";
import { changeStanding } from "@/core/dynasty/standing";
import { receive } from "@/core/economy/inventory";
import { withResidents } from "@/core/economy/population";
import { changeStance } from "@/core/families/houses";
import { editLand, withRealm } from "@/core/realm/edit";
import { moveFaction } from "@/core/realm/factions";
import { clamp, kingdomOf, landOf } from "@/core/realm/query";
import { remember } from "@/core/realm/relations";
import { gainInsight } from "@/core/research/insight";
import type { Campaign, FactionId, StoryChoice, StoryEffects, TaleCast } from "@/core/types";
import { lastingWeeks } from "./legacies";

const SCALED = ["relation", "house", "opinion", "stability", "legitimacy", "prestige", "reputation", "satisfaction", "suspicion", "supply", "morale"] as const;

/** Ce qui pèse sur le trône pèse plus ou moins selon la difficulté : la fenêtre annonce ce chiffre, et c'est lui qui s'applique. */
export function weigh(campaign: Pick<Campaign, "difficulty">, effects: StoryEffects): StoryEffects {
  const { weight } = rulesOf(campaign).events;
  if (weight === 1) return effects;
  const harm = (amount: number, isHarm = amount < 0) => (isHarm ? Math.round(amount * weight) : amount);
  return {
    ...effects,
    ...Object.fromEntries(SCALED.flatMap((key) => (effects[key] === undefined ? [] : [[key, harm(effects[key], key === "suspicion" ? effects[key] > 0 : undefined)]]))),
    ...(effects.factions && { factions: Object.fromEntries(Object.entries(effects.factions).map(([id, amount]) => [id, harm(amount)])) }),
    ...(effects.legacy && { legacy: { ...effects.legacy, weeks: lastingWeeks(campaign, effects.legacy.id, effects.legacy.weeks) } }),
  };
}

/** Applique des effets déjà pesés aux acteurs cités. Un acteur disparu ne reçoit rien. */
export function applyEffects(campaign: Campaign, cast: Pick<TaleCast, "kingdomId" | "landId" | "houseId" | "characterId">, effects: StoryEffects): Campaign {
  const { playerId } = campaign.realm;
  const { kingdomId, landId, houseId, characterId } = cast;
  let next = effects.gain ? receive(campaign, effects.gain, "fortune") : campaign;
  for (const [faction, amount] of Object.entries(effects.factions ?? {}) as [FactionId, number][]) next = moveFaction(next, faction, "event", amount);
  if (kingdomId && effects.relation && next.realm.kingdoms[kingdomId] && kingdomOf(next.realm, kingdomId).fallenWeek === null) next = withRealm(next, remember(next.realm, playerId, kingdomId, "event", effects.relation));
  if (houseId && effects.house && next.families.houses[houseId]) next = { ...next, families: changeStance(next.families, houseId, effects.house) };
  if (landId && landOf(next.realm, landId).ownerId === playerId) {
    const { stability, integration, garrison } = landOf(next.realm, landId);
    next = withRealm(next, editLand(next.realm, landId, {
      stability: clamp(stability + (effects.stability ?? 0), 0, 100), integration: clamp(integration + (integration < 100 ? (effects.integration ?? 0) : 0), 0, 100), garrison: garrison + (effects.garrison ?? 0),
    }));
  }
  if (effects.satisfaction) next = { ...next, economy: { ...next.economy, satisfaction: clamp(next.economy.satisfaction + effects.satisfaction, 0, 100) } };
  if (effects.supply || effects.morale) {
    const { armies } = next.realm;
    const moved = Object.fromEntries(Object.entries(armies).map(([id, army]) => [id, army.kingdomId === playerId ? { ...army, supply: clamp(army.supply + (effects.supply ?? 0), 0, 100), morale: clamp(army.morale + (effects.morale ?? 0), 0, 100) } : army]));
    next = withRealm(next, { ...next.realm, armies: moved });
  }
  if (effects.insight) next = gainInsight(next, effects.insight);
  if (effects.residents) next = withResidents(next, reportCapital(next.capital).housing, effects.residents);
  if (kingdomId && effects.suspicion) next = { ...next, covert: { ...next.covert, suspicion: { ...next.covert.suspicion, [kingdomId]: clamp((next.covert.suspicion[kingdomId] ?? 0) + effects.suspicion, 0, 100) } } };
  let dynasty = changeStanding(next.dynasty, effects);
  if (characterId && effects.opinion && dynasty.characters[characterId]?.deathWeek === null) dynasty = changeOpinion(dynasty, characterId, effects.opinion);
  return dynasty === next.dynasty ? next : { ...next, dynasty };
}

/** Chance d'une issue incertaine, telle que la fenêtre l'annonce. */
export const taleChance = ({ dynasty }: Pick<Campaign, "dynasty">, gamble: NonNullable<StoryChoice["gamble"]>): number => chanceOf(dynasty, { ...gamble, win: {}, lose: {} });
