import { remembers } from "@/core/story/legacies";
import { rulesOf } from "@/core/difficulty";
import { receive, spend } from "@/core/economy/inventory";
import { boonOf } from "@/core/empire/boons";
import { note } from "@/core/journal";
import { decide } from "@/core/realm/decisions";
import { editLand, withRealm } from "@/core/realm/edit";
import { teach } from "@/core/realm/learning";
import { areAtWar, clamp, foreignKingdoms, isPlayerSeat, kingdomOf, landsOf, realmRandom, thisWeek } from "@/core/realm/query";
import { aggrieve, isRival, remember, scoreBetween } from "@/core/realm/relations";
import { techsOf } from "@/core/realm/science";
import { TECHNOLOGIES } from "@/core/research/technologies";
import type { Campaign, ForeignPlot, KingdomId } from "@/core/types";
import { randomFor } from "@/core/world/seed";
import { editIntelligence, isFreeAgent, missionOf } from "./state";

/** Personne ne complote contre un royaume qui vient de naître. */
const FIRST_WEEK = 22;
const REST_WEEKS = 16;
const PLOT_DAYS = 50;

/** Chance hebdomadaire de surprendre une opération étrangère, en pour cent. */
export function vigilanceOf(campaign: Campaign): number {
  const { agents } = campaign.intelligence;
  const home = agents.filter((agent) => agent.postId === null && agent.heldBy === null);
  const watch = home.reduce((sum, agent) => sum + (missionOf(campaign, agent.id)?.kind === "counterIntelligence" ? 14 + agent.skills.intelligence * 3 : isFreeAgent(campaign, agent) ? agent.skills.intelligence * 1.2 : 0), 0);
  return Math.round(clamp(5 + watch + Math.min(8, boonOf(campaign, "security") * 0.1), 0, 80));
}

const motives = (campaign: Campaign, id: KingdomId): number => {
  const { realm } = campaign;
  const { behaviour } = kingdomOf(realm, id);
  const relation = scoreBetween(campaign, realm.playerId, id);
  return (remembers(campaign, "foreignShadow", { kingdomId: id }) ? 14 : 0) + (areAtWar(realm, id, realm.playerId) ? 30 : 0) + (isRival(realm, id, realm.playerId) ? 24 : 0) + Math.max(0, -relation - 8) + (behaviour === "opportunistic" ? 8 : behaviour === "aggressive" ? 5 : behaviour === "isolationist" ? -20 : 0);
};

/** Une cour hostile ou envieuse prépare quelque chose contre Nephar. */
export function hatchPlot(campaign: Campaign): Campaign {
  const week = thisWeek(campaign);
  const { realm, intelligence, worldSeed } = campaign;
  if (week < FIRST_WEEK || intelligence.plots.length > 0 || (realm.cooldowns["plot:any"] ?? -99) > week - REST_WEEKS) return campaign;
  const random = realmRandom(worldSeed, `plot-${week}`);
  if (!random.chance(0.12 * rulesOf(campaign).rivals.pressure * (remembers(campaign, "doubleAgent") ? 0.5 : 1))) return campaign;
  const [schemer] = foreignKingdoms(realm).map(({ id }) => ({ id, weight: motives(campaign, id) })).filter(({ weight }) => weight > 14).toSorted((a, b) => b.weight - a.weight || a.id.localeCompare(b.id));
  if (!schemer) return campaign;
  const lands = landsOf(realm, realm.playerId);
  const outer = lands.filter(({ id }) => !isPlayerSeat(campaign, id));
  const kinds: ForeignPlot["kind"][] = ["militaryIntel", "disruptCommerce", ...(outer.length > 0 ? (["sabotageWorks", "supportOpposition"] as const) : []), ...(lesson(campaign, schemer.id) ? (["stealTechnology"] as const) : [])];
  const plot: ForeignPlot = { id: `plot-${intelligence.nextId}`, by: schemer.id, kind: random.pick(kinds), landId: (outer.length > 0 ? random.pick(outer) : lands[0]!).id, start: campaign.day, end: campaign.day + PLOT_DAYS, known: false };
  const next = editIntelligence(withRealm(campaign, { ...realm, cooldowns: { ...realm.cooldowns, "plot:any": week } }), { nextId: intelligence.nextId + 1, plots: [...intelligence.plots, plot] });
  return decide(next, schemer.id, "secret", areAtWar(realm, schemer.id, realm.playerId) ? "aggression" : isRival(realm, schemer.id, realm.playerId) ? "grievance" : "ambition", null, null);
}
const lesson = (campaign: Campaign, id: KingdomId) => {
  const [ours, theirs] = [techsOf(campaign, campaign.realm.playerId), techsOf(campaign, id)];
  return TECHNOLOGIES.find(({ id: tech, requires, mystery }) => ours.includes(tech) && !theirs.includes(tech) && !mystery && requires.every((other) => theirs.includes(other)))?.id ?? null;
};

/** Le contre-espionnage cherche ; une opération surprise se montre au joueur avant d'aboutir. */
export function watchPlots(campaign: Campaign): Campaign {
  const week = thisWeek(campaign);
  let next = campaign;
  for (const plot of campaign.intelligence.plots) {
    if (plot.known || randomFor(campaign.worldSeed, `watch-${plot.id}-${week}`).next() * 100 >= vigilanceOf(campaign)) continue;
    next = editIntelligence(next, { plots: next.intelligence.plots.map((other) => (other.id === plot.id ? { ...other, known: true } : other)) });
    next = note(next, "foreignPlot", { weight: 2, tone: "bad", params: { kingdom: kingdomOf(campaign.realm, plot.by).name, kind: plot.kind, land: campaign.realm.lands[plot.landId]!.name }, link: { to: "view", view: "spies" } });
  }
  return next;
}

export type PlotAnswer = "expel" | "protest" | "deceive";
export const PLOT_ANSWERS: readonly PlotAnswer[] = ["expel", "protest", "deceive"];
export const deceiveChance = (campaign: Campaign): number => Math.round(clamp(30 + Math.max(0, ...campaign.intelligence.agents.filter(({ heldBy }) => heldBy === null).map(({ skills }) => skills.deception)) * 6, 10, 90));
/** Répond à une opération découverte : chasser l'agent, porter l'affaire au grand jour, ou lui faire porter de fausses nouvelles. */
export function answerPlot(campaign: Campaign, plotId: string, answer: PlotAnswer): { campaign: Campaign; won: boolean } | null {
  const plot = campaign.intelligence.plots.find(({ id, known }) => id === plotId && known);
  if (!plot) return null;
  const { playerId } = campaign.realm;
  let next = editIntelligence(campaign, { plots: campaign.intelligence.plots.filter((other) => other !== plot) });
  if (answer === "expel") return { won: true, campaign: withRealm(next, remember(next.realm, playerId, plot.by, "espionage", -3)) };
  if (answer === "protest") {
    // Le tort est inscrit : il fonde une protestation, une plainte au Concile ou une réparation.
    const realm = aggrieve(remember(next.realm, plot.by, playerId, "espionage", -8), plot.by, playerId, "espionage", 12, thisWeek(campaign));
    return { won: true, campaign: withRealm(next, realm) };
  }
  const won = randomFor(campaign.worldSeed, `deceive-${plotId}`).next() * 100 < deceiveChance(campaign);
  if (won) {
    next = receive(next, { influence: 12 }, "fortune");
    next = withRealm(next, { ...next.realm, cooldowns: { ...next.realm.cooldowns, [`deterred:${plot.by}:${playerId}`]: thisWeek(campaign) + 20 } });
    return { won, campaign: next };
  }
  return { won, campaign: strike(next, plot) };
}

/** L'opération aboutit. Si personne ne l'a vue, son auteur reste inconnu. */
function strike(campaign: Campaign, plot: ForeignPlot): Campaign {
  const { by, kind, landId, known } = plot;
  const land = campaign.realm.lands[landId]!;
  let next = campaign;
  let gold = 0;
  if (kind === "sabotageWorks") next = withRealm(next, editLand(next.realm, landId, { damage: clamp(land.damage + 18, 0, 80), infrastructure: Math.max(0, land.infrastructure - 6) }));
  if (kind === "supportOpposition") next = withRealm(next, editLand(next.realm, landId, { stability: Math.max(0, land.stability - 16) }));
  if (kind === "disruptCommerce") { gold = Math.round(Math.min(240, next.stocks.gold * 0.08)); next = spend(next, { gold }, "fortune"); }
  if (kind === "stealTechnology") { const tech = lesson(next, by); if (tech) next = teach(next, by, tech); }
  return note(next, "foreignPlotDone", { weight: 2, tone: "bad", params: { kind, land: land.name, gold, kingdom: known ? kingdomOf(campaign.realm, by).name : "" }, link: { to: "view", view: "spies" } });
}
export function finishPlots(campaign: Campaign): Campaign {
  let next = campaign;
  for (const plot of campaign.intelligence.plots) {
    const { by, end, landId } = plot;
    const isMoot = kingdomOf(next.realm, by).fallenWeek !== null || next.realm.lands[landId]!.ownerId !== next.realm.playerId;
    if (end > next.day && !isMoot) continue;
    next = editIntelligence(next, { plots: next.intelligence.plots.filter(({ id }) => id !== plot.id) });
    if (!isMoot) next = strike(next, plot);
  }
  return next;
}
