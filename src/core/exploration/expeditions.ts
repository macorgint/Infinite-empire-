import { findRoute, nearestGround, tilesWithin, type Route } from "@/core/atlas";
import { weekOf } from "@/core/calendar";
import { editCharacter } from "@/core/dynasty/edit";
import { isAlive } from "@/core/dynasty/query";
import { changeOpinion } from "@/core/dynasty/relationships";
import { addDeeds, changeStanding } from "@/core/dynasty/standing";
import { missingFor, receive, spend } from "@/core/economy/inventory";
import { note } from "@/core/journal";
import { editKingdom } from "@/core/realm/edit";
import { landOf } from "@/core/realm/query";
import { relationStatus, remember } from "@/core/realm/relations";
import { gainInsight } from "@/core/research/insight";
import { heldOf, moveGood } from "@/core/trade/goods";
import type {
  Campaign, CharacterId, EscortId, Expedition, ExpeditionGoal, ExpeditionReport, ExplorerRole, ResourceAmounts, RiskLevel, Site, SupplyId, TroubleId,
} from "@/core/types";
import { tileId as tileIdOf } from "@/core/world/hex";
import { randomFor } from "@/core/world/seed";
import { availableExplorers, explorerSkills } from "./explorers";
import { chart, isKnownTile, shareKnown, shoreOf, sightOf } from "./fog";
import { advanceMystery, mysteryAt, nextRumour } from "./mysteries";
import { canStudy, discoveryOf, siteValue } from "./sites";
import { relicsOf } from "./spoils";

/* ---------- Réglages ---------- */

export const GOALS: readonly ExpeditionGoal[] = ["chart", "prospect", "study", "scout", "recover"];
/** Jours passés sur place. */
export const WORK_DAYS: Readonly<Record<ExpeditionGoal, number>> = { chart: 6, prospect: 10, study: 14, scout: 8, recover: 18 };
export const ESCORTS: Readonly<Record<EscortId, { cost: ResourceAmounts; safety: number; pace: number }>> = {
  none: { cost: {}, safety: 0, pace: 0.95 }, guides: { cost: { gold: 60 }, safety: 9, pace: 0.95 },
  guards: { cost: { gold: 140, food: 40 }, safety: 17, pace: 1 }, company: { cost: { gold: 280, food: 100 }, safety: 27, pace: 1.12 },
};
export const SUPPLIES: Readonly<Record<SupplyId, { share: number; safety: number }>> = { light: { share: 0.55, safety: -10 }, standard: { share: 1, safety: 0 }, ample: { share: 1.6, safety: 9 }, equipped: { share: 1.6, safety: 18 } };
/** Équipement des ateliers qu'une expédition équipée emporte pour de bon. */
export const FIELD_KIT = 4;
const HOSTILITY = { allied: 0, friendly: 0, cordial: 0, neutral: 2, wary: 9, hostile: 20, atWar: 34 } as const;
export const maxExpeditions = ({ capital }: Campaign): number => (capital.level >= 3 ? 3 : 2);
const KEPT = 14;

export const riskLevel = (risk: number): RiskLevel => (risk < 22 ? "low" : risk < 45 ? "moderate" : risk < 68 ? "high" : "extreme");

/* ---------- Préparation ---------- */

export interface ExpeditionOrder {
  leaderId: CharacterId;
  role: ExplorerRole;
  goal: ExpeditionGoal;
  /** Case visée ; pour un lieu connu, celle du lieu. */
  tile: number;
  escort: EscortId;
  supplies: SupplyId;
}

export type ExpeditionRefusal =
  | { reason: "leader" } | { reason: "route" } | { reason: "site" } | { reason: "limit"; max: number } | { reason: "tooClose" } | { reason: "kit"; needed: number } | { reason: "resources"; missing: ResourceAmounts };

export interface ExpeditionPlan {
  route: Route;
  /** Jours de l'aller, sur place et du retour. */
  outbound: number;
  work: number;
  back: number;
  cost: ResourceAmounts;
  risk: number;
  site: Site | null;
  /** Case réellement atteinte. */
  tile: number;
  unknown: number;
}

/** Lieu qu'une expédition étudierait sur une case : un mystère d'abord, puis un lieu remarquable connu. */
export function studySite(campaign: Campaign, tile: number, goal: ExpeditionGoal): Site | null {
  const { atlas, exploration } = campaign;
  const sites = (atlas.sitesAt[tile] ?? []).map((id) => atlas.sites[id]!);
  if (goal === "recover") return sites.find(({ id }) => mysteryAt(exploration, id)?.stage === "investigated") ?? null;
  if (goal !== "study" || !isKnownTile(exploration, tile)) return null;
  return sites.find(({ id }) => mysteryAt(exploration, id)?.stage === "located") ?? sites.find((site) => canStudy(site) && !discoveryOf(campaign, site.id)?.studied) ?? null;
}

const routeCache = new WeakMap<Campaign["atlas"], Map<number, Route | null>>();
/** Chemin depuis Memphis. La géographie ne change pas : chaque destination n'est calculée qu'une fois. */
function routeTo({ atlas }: Campaign, tile: number): Route | null {
  const routes = routeCache.get(atlas) ?? new Map<number, Route | null>();
  routeCache.set(atlas, routes);
  if (!routes.has(tile)) routes.set(tile, findRoute(atlas, atlas.capitalTile, tile));
  return routes.get(tile)!;
}

/** Tout ce que l'expédition coûtera, durera et risquera, avant de la lancer. */
export function planExpedition(campaign: Campaign, { leaderId, role, goal, tile: wanted, escort, supplies }: ExpeditionOrder): ExpeditionPlan | null {
  const { atlas, dynasty, exploration, realm, capital: { boons } } = campaign;
  const leader = dynasty.characters[leaderId];
  const tile = nearestGround(atlas, wanted);
  const route = tile === null ? null : routeTo(campaign, tile);
  if (!leader || !route || tile === null) return null;
  const skills = explorerSkills(campaign, leader);
  const pace = (1.2 - skills.exploration * 0.03) * ESCORTS[escort].pace * (role === "desertScout" ? 0.88 : role === "reconnaissance" ? 0.94 : 1) / (1 + (boons.expeditionSpeed ?? 0) / 100);
  const outbound = Math.max(1, Math.ceil(route.days.at(-1)! * pace));
  const work = WORK_DAYS[goal];
  // Le retour suit une piste déjà ouverte.
  const back = Math.max(1, Math.ceil(outbound * 0.75));
  const share = SUPPLIES[supplies].share * (outbound + work + back);
  const costs: Record<string, number> = { gold: 50 + (goal === "recover" ? 160 : 0), food: Math.ceil(share * 2.4), water: Math.ceil(share * 1.4), ...(goal === "recover" ? { stone: 80 } : {}) };
  for (const [id, amount] of Object.entries(ESCORTS[escort].cost)) costs[id] = (costs[id] ?? 0) + amount;
  const unknown = route.tiles.filter((step) => !isKnownTile(exploration, step)).length / route.tiles.length;
  const hazard = route.tiles.reduce((sum, step) => sum + atlas.hazards[step]!, 0) / route.tiles.length;
  const crossed = new Set(route.tiles.flatMap((step) => { const id = atlas.provinces[step]; return id ? (landOf(realm, id).ownerId ?? []) : []; }));
  const hostility = Math.max(0, ...[...crossed].filter((id) => id !== realm.playerId).map((id) => HOSTILITY[relationStatus(campaign, realm.playerId, id)]));
  const risk = 14 + hazard * 4.5 + outbound * 0.4 + unknown * 12 + hostility + (goal === "recover" ? 12 : 0) - skills.survival * 2.4 - skills.exploration * 1.4 - ESCORTS[escort].safety - SUPPLIES[supplies].safety - (role === "desertScout" ? 6 : 0) - (boons.expeditionSafety ?? 0);
  return { route, outbound, work, back, cost: costs as ResourceAmounts, risk: Math.round(Math.min(95, Math.max(2, risk))), site: studySite(campaign, tile, goal), tile, unknown };
}

export const activeExpeditions = ({ exploration }: Campaign): readonly Expedition[] => exploration.expeditions.filter(({ stage }) => stage !== "back");

export function checkExpedition(campaign: Campaign, order: ExpeditionOrder, plan = planExpedition(campaign, order)): ExpeditionRefusal | null {
  if (!availableExplorers(campaign).some(({ id }) => id === order.leaderId)) return { reason: "leader" };
  if (!plan) return { reason: "route" };
  if (plan.route.tiles.length < 3) return { reason: "tooClose" };
  if ((order.goal === "study" || order.goal === "recover") && !plan.site) return { reason: "site" };
  const max = maxExpeditions(campaign);
  if (activeExpeditions(campaign).length >= max) return { reason: "limit", max };
  if (order.supplies === "equipped" && heldOf(campaign, "equipment") < FIELD_KIT) return { reason: "kit", needed: FIELD_KIT };
  const missing = missingFor(campaign.stocks, plan.cost);
  return missing && { reason: "resources", missing };
}

export function launchExpedition(campaign: Campaign, order: ExpeditionOrder): { ok: true; campaign: Campaign } | { ok: false; refusal: ExpeditionRefusal } {
  const plan = planExpedition(campaign, order);
  const refusal = checkExpedition(campaign, order, plan);
  if (refusal || !plan) return { ok: false, refusal: refusal ?? { reason: "route" } };
  const { day } = campaign;
  const { exploration } = campaign;
  const total = plan.route.days.at(-1)!;
  const expedition: Expedition = {
    id: `expedition-${exploration.nextId}`, leaderId: order.leaderId, role: order.role, goal: order.goal, escort: order.escort, supplies: order.supplies, siteId: plan.site?.id ?? null,
    start: day, path: plan.route.tiles, arrivals: plan.route.days.map((spent) => day + Math.ceil((spent / total) * plan.outbound)), step: 0,
    workUntil: day + plan.outbound + plan.work, returnDay: day + plan.outbound + plan.work + plan.back, stage: "outbound", risk: plan.risk,
    troubles: 0, charted: 0, found: [], gains: {}, prestige: 0, insight: 0, reports: [{ day, tile: plan.route.tiles[0]!, kind: "left", detail: null }],
  };
  const paid = spend(order.supplies === "equipped" ? moveGood(campaign, "equipment", -FIELD_KIT) : campaign, plan.cost, "realm");
  const next = { ...paid, exploration: { ...exploration, nextId: exploration.nextId + 1, expeditions: [...exploration.expeditions, expedition] } };
  return { ok: true, campaign: note(next, "expeditionLeft", { params: { name: nameOf(campaign, order.leaderId), goal: order.goal, days: plan.outbound + plan.work + plan.back }, link: { to: "view", view: "exploration" } }) };
}

const nameOf = ({ dynasty }: Campaign, id: CharacterId): string => dynasty.characters[id]?.name ?? "?";

/* ---------- En route ---------- */

const withExpedition = (campaign: Campaign, expedition: Expedition): Campaign => ({
  ...campaign, exploration: { ...campaign.exploration, expeditions: campaign.exploration.expeditions.map((other) => (other.id === expedition.id ? expedition : other)) },
});
const reportOn = (expedition: Expedition, report: ExpeditionReport): Expedition => ({ ...expedition, reports: [...expedition.reports, report].slice(-40) });
const add = (a: ResourceAmounts, b: ResourceAmounts): ResourceAmounts => {
  const sum: Record<string, number> = { ...a };
  for (const [id, amount] of Object.entries(b)) sum[id] = (sum[id] ?? 0) + amount;
  return sum as ResourceAmounts;
};

/** Lieux qu'on ne voit pas de loin : il faut passer tout près. */
const isHiddenSite = ({ kind, type }: Site): boolean => kind === "deposit" ? type === "crystals" || type === "obsidian" || type === "sanctum" : type === "ruins" || type === "monolith" || type === "crystalField";

/** Regarde autour d'une case : la carte s'étend, les lieux et les mystères sortent de l'ombre. */
function lookAround(campaign: Campaign, start: Expedition, tile: number, sight: number, search: number): { campaign: Campaign; expedition: Expedition } {
  const { atlas, day } = campaign;
  let expedition = start;
  const seen = tilesWithin(tile, sight);
  const near = new Set(tilesWithin(tile, search));
  const mapped = chart(campaign.exploration, seen, day, expedition.leaderId, "expedition");
  let next: Campaign = { ...campaign, exploration: mapped.exploration };
  expedition = { ...expedition, charted: expedition.charted + mapped.charted };

  const known = new Set(next.exploration.discoveries.map(({ siteId }) => siteId));
  const surveyed = new Set(next.exploration.surveyed);
  for (const at of seen) {
    for (const id of atlas.sitesAt[at] ?? []) {
      const site = atlas.sites[id]!;
      const isNew = !known.has(id) && !surveyed.has(site.provinceId);
      const mystery = mysteryAt(next.exploration, id);
      if (isHiddenSite(site) && !near.has(at)) continue;
      if (isNew) {
        known.add(id);
        const { found } = siteValue(site);
        expedition = reportOn({ ...expedition, found: [...expedition.found, id], insight: expedition.insight + found.insight, prestige: expedition.prestige + found.prestige, gains: add(expedition.gains, found.gain) }, { day, tile: at, kind: "site", detail: id });
        next = { ...next, exploration: { ...next.exploration, discoveries: [...next.exploration.discoveries, { siteId: id, day, by: expedition.leaderId, expeditionId: expedition.id, studied: null }] } };
        next = note(next, "expeditionFound", { params: { name: nameOf(next, expedition.leaderId), site: id }, tone: "good", weight: site.kind === "landmark" && siteValue(site).found.insight >= 12 ? 2 : 1, link: { to: "tile", id: tileIdOf(at) } });
      }
      if (mystery && (mystery.stage === "hidden" || mystery.stage === "rumoured") && near.has(at)) {
        next = note(advanceMystery(next, mystery.id, "located"), "mysteryLocated", { params: { name: nameOf(next, expedition.leaderId), mystery: mystery.id, site: id }, tone: "good", weight: 3, link: { to: "tile", id: tileIdOf(at) } });
        expedition = reportOn({ ...expedition, prestige: expedition.prestige + 5, insight: expedition.insight + 15 }, { day, tile: at, kind: "mystery", detail: `${mystery.id}/located` });
      }
    }
  }
  // Une province bien parcourue livre ce qu'elle cachait.
  const crossed = new Set(seen.flatMap((at) => atlas.provinces[at] ?? []));
  const complete = [...crossed].filter((id) => !surveyed.has(id) && shareKnown(next, id) >= 0.6);
  if (complete.length > 0) {
    next = { ...next, exploration: { ...next.exploration, surveyed: [...next.exploration.surveyed, ...complete] } };
    for (const id of complete) expedition = reportOn(expedition, { day, tile, kind: "province", detail: id });
  }
  return { campaign: next, expedition };
}

const TROUBLES: readonly TroubleId[] = ["storm", "thirst", "raiders", "illness", "lostTrail"];

const hurt = (campaign: Campaign, id: CharacterId, amount: number): Campaign => {
  const person = campaign.dynasty.characters[id];
  return person && isAlive(person) ? { ...campaign, dynasty: editCharacter(campaign.dynasty, id, { health: Math.max(8, person.health - amount) }) } : campaign;
};

/** Un incident retarde, blesse ou fâche ; trop d'incidents, et l'expédition fait demi-tour. */
function meetTrouble(campaign: Campaign, start: Expedition, tile: number): { campaign: Campaign; expedition: Expedition } {
  const { atlas, realm, day, worldSeed } = campaign;
  const random = randomFor(worldSeed, `trouble-${start.id}-${start.step}-${start.stage}`);
  if (!random.chance((start.risk / 100) * 0.6)) return { campaign, expedition: start };
  const landId = atlas.provinces[tile];
  const holder = landId ? landOf(realm, landId).ownerId : null;
  const isForeign = holder !== null && holder !== undefined && holder !== realm.playerId;
  const trouble: TroubleId = isForeign && random.chance(0.4) ? "trespass" : random.pick(TROUBLES);
  let next = campaign;
  let delay = 0;
  if (trouble === "storm") delay = random.int(2, 5);
  if (trouble === "lostTrail") delay = random.int(3, 6);
  if (trouble === "thirst") {
    delay = 2;
    next = hurt(next, start.leaderId, start.supplies === "ample" || start.supplies === "equipped" ? 3 : 9);
  }
  if (trouble === "illness") {
    delay = 2;
    next = hurt(next, start.leaderId, 14);
  }
  if (trouble === "raiders") next = hurt(next, start.leaderId, start.escort === "none" ? 18 : start.escort === "guides" ? 10 : 3);
  if (trouble === "trespass" && holder) next = { ...next, realm: remember(next.realm, realm.playerId, holder, "intrigue", -5) };
  let expedition: Expedition = reportOn({ ...start, troubles: start.troubles + 1 }, { day, tile, kind: "trouble", detail: trouble });
  if (trouble === "raiders" && start.escort !== "company") expedition = { ...expedition, prestige: Math.max(0, expedition.prestige - 2) };
  if (delay > 0) {
    expedition = { ...expedition, arrivals: expedition.arrivals.map((arrival, rank) => (rank > expedition.step ? arrival + delay : arrival)), workUntil: expedition.workUntil + delay, returnDay: expedition.returnDay + delay };
  }
  const isGrave = expedition.troubles >= 3 || (expedition.troubles >= 2 && riskLevel(expedition.risk) === "extreme");
  next = note(next, "expeditionTrouble", { params: { name: nameOf(next, start.leaderId), trouble, days: delay }, tone: "bad", weight: isGrave ? 2 : 1, link: { to: "view", view: "exploration" } });
  if (isGrave && expedition.stage === "outbound") expedition = turnBack(expedition, day, "turned");
  return { campaign: next, expedition };
}

function turnBack(expedition: Expedition, day: number, kind: ExpeditionReport["kind"] | null): Expedition {
  const { step, path, arrivals, start } = expedition;
  const away = Math.max(1, Math.ceil(((arrivals[step] ?? day) - start) * 0.75));
  const turned: Expedition = { ...expedition, stage: "returning", workUntil: day, returnDay: day + away };
  return kind ? reportOn(turned, { day, tile: path[step]!, kind, detail: null }) : turned;
}

/** Ce que l'expédition accomplit une fois sur place. */
function finishWork(campaign: Campaign, start: Expedition): { campaign: Campaign; expedition: Expedition } {
  const { day, atlas, realm } = campaign;
  const tile = start.path.at(-1)!;
  const leader = campaign.dynasty.characters[start.leaderId]!;
  const { intelligence } = explorerSkills(campaign, leader);
  let { campaign: next, expedition } = lookAround(campaign, start, tile, start.goal === "chart" ? 5 : 3, start.goal === "prospect" ? 4 : start.role === "archaeologist" || start.role === "researcher" ? 3 : 2);
  const landId = atlas.provinces[tile] ?? null;
  if (landId && !next.exploration.surveyed.includes(landId)) next = { ...next, exploration: { ...next.exploration, surveyed: [...next.exploration.surveyed, landId] } };
  const learned = (0.7 + intelligence * 0.06) * (start.role === "archaeologist" || start.role === "researcher" ? 1.25 : 1);

  if (start.goal === "study" && start.siteId) {
    const site = atlas.sites[start.siteId]!;
    const { studied } = siteValue(site);
    const known = discoveryOf(next, site.id);
    const { exploration } = next;
    const entry = { siteId: site.id, day: known?.day ?? day, by: known?.by ?? start.leaderId, expeditionId: known?.expeditionId ?? start.id, studied: day };
    next = { ...next, exploration: { ...exploration, discoveries: [...exploration.discoveries.filter(({ siteId }) => siteId !== site.id), entry] } };
    if (studied) expedition = { ...expedition, insight: expedition.insight + Math.round(studied.insight * learned), prestige: expedition.prestige + studied.prestige, gains: add(expedition.gains, studied.gain) };
    expedition = reportOn(expedition, { day, tile, kind: "studied", detail: site.id });
    const mystery = mysteryAt(next.exploration, site.id);
    if (mystery?.stage === "located") {
      next = note(advanceMystery(next, mystery.id, "investigated"), "mysteryStage", { params: { mystery: mystery.id, stage: "investigated", name: leader.name }, tone: "good", weight: 3, link: { to: "view", view: "exploration" } });
      expedition = reportOn(expedition, { day, tile, kind: "mystery", detail: `${mystery.id}/investigated` });
    }
  }
  if (start.goal === "recover" && start.siteId) {
    const mystery = mysteryAt(next.exploration, start.siteId);
    if (mystery?.stage === "investigated") {
      next = note(advanceMystery(next, mystery.id, "recovered"), "mysteryStage", { params: { mystery: mystery.id, stage: "recovered", name: leader.name }, tone: "good", weight: 3, link: { to: "view", view: "exploration" } });
      expedition = reportOn({ ...expedition, insight: expedition.insight + Math.round(30 * learned), prestige: expedition.prestige + 8 }, { day, tile, kind: "mystery", detail: `${mystery.id}/recovered` });
    }
  }
  if (start.goal === "scout" && landId) {
    const owner = landOf(realm, landId).ownerId;
    const land = chart(next.exploration, shoreOf(atlas, landId), day, start.leaderId, "expedition");
    next = { ...next, exploration: land.exploration };
    expedition = { ...expedition, charted: expedition.charted + land.charted, prestige: expedition.prestige + 1 };
    // Observer un royaume de près renseigne le conseil sur ses forces pendant deux saisons.
    if (owner && owner !== realm.playerId) next = { ...next, realm: editKingdom(next.realm, owner, { knownUntil: Math.max(next.realm.kingdoms[owner]!.knownUntil, weekOf(day) + 18) }) };
  }
  return { campaign: next, expedition: { ...expedition, stage: "returning" } };
}

/** Retour à Memphis : les récompenses arrivent, l'explorateur en revient plus aguerri. */
function comeHome(campaign: Campaign, start: Expedition): Campaign {
  const { day } = campaign;
  const { leaderId } = start;
  // Cartographier l'inconnu vaut par soi-même.
  const prestige = Math.round((start.prestige + start.charted / 18) * (start.role === "royalExplorer" ? 1.25 : 1));
  const influence = Math.round(start.charted / 40);
  const gains = influence > 0 ? add(start.gains, { influence }) : start.gains;
  const insight = start.insight + Math.round(start.charted / 12);
  const expedition = reportOn({ ...start, stage: "back", gains, prestige, insight, returnDay: day }, { day, tile: start.path[0]!, kind: "back", detail: null });
  let next = withExpedition(campaign, expedition);
  const relics = relicsOf(campaign, start);
  next = gainInsight(receive(moveGood(next, "relics", relics), gains, "fortune"), insight);
  let { dynasty } = next;
  const leader = dynasty.characters[leaderId];
  if (leader && isAlive(leader)) dynasty = changeOpinion(dynasty, leaderId, 6);
  dynasty = addDeeds(changeStanding(dynasty, { prestige, reputation: prestige >= 8 ? 1 : 0 }), { learning: insight >= 40 ? 1 : 0 });
  const { exploration } = next;
  next = { ...next, dynasty, exploration: { ...exploration, journeys: { ...exploration.journeys, [leaderId]: (exploration.journeys[leaderId] ?? 0) + 1 }, expeditions: trim(exploration.expeditions) } };
  next = note(next, "expeditionBack", { params: { name: nameOf(next, leaderId), tiles: start.charted, sites: start.found.length, prestige, insight, relics }, tone: "good", weight: 2, link: { to: "view", view: "exploration" } });
  // Un voyage fait parler : quand plus aucune piste ne reste ouverte, une nouvelle rumeur arrive.
  if (next.exploration.mysteries.some(({ stage }) => stage === "rumoured" || stage === "located" || stage === "investigated")) return next;
  const rumour = nextRumour(next);
  return rumour ? note(advanceMystery(next, rumour.id, "rumoured"), "mysteryStage", { params: { mystery: rumour.id, stage: "rumoured", name: nameOf(next, leaderId) }, weight: 2, link: { to: "view", view: "exploration" } }) : next;
}

/** Garde les expéditions en cours et les derniers récits. */
const trim = (expeditions: readonly Expedition[]): readonly Expedition[] => {
  const ended = expeditions.filter(({ stage }) => stage === "back");
  const dropped = new Set(ended.slice(0, Math.max(0, ended.length - KEPT)).map(({ id }) => id));
  return dropped.size === 0 ? expeditions : expeditions.filter(({ id }) => !dropped.has(id));
};

function travel(campaign: Campaign, id: string): Campaign {
  const { day } = campaign;
  let next = campaign;
  let expedition = campaign.exploration.expeditions.find((other) => other.id === id)!;
  const leader = campaign.dynasty.characters[expedition.leaderId];
  // Son chef mort, l'expédition rentre avec ce qu'elle a trouvé.
  if (expedition.stage !== "returning" && (!leader || !isAlive(leader))) expedition = turnBack(expedition, day, "turned");
  const last = expedition.path.length - 1;
  while (expedition.stage === "outbound" && expedition.step < last && expedition.arrivals[expedition.step + 1]! <= day) {
    expedition = { ...expedition, step: expedition.step + 1 };
    const tile = expedition.path[expedition.step]!;
    ({ campaign: next, expedition } = lookAround(next, expedition, tile, sightOf(expedition, next.capital.boons.sight), expedition.goal === "prospect" || expedition.role === "archaeologist" ? 2 : 1));
    const third = Math.max(2, Math.floor(last / 3));
    if (expedition.step % third === 0 && expedition.step < last) ({ campaign: next, expedition } = meetTrouble(next, expedition, tile));
    if (expedition.step === last && expedition.stage === "outbound") expedition = reportOn({ ...expedition, stage: "working" }, { day, tile, kind: "arrived", detail: atlasProvince(next, tile) });
  }
  if (expedition.stage === "working" && day >= expedition.workUntil) ({ campaign: next, expedition } = finishWork(next, expedition));
  next = withExpedition(next, expedition);
  return expedition.stage === "returning" && day >= expedition.returnDay ? comeHome(next, expedition) : next;
}
const atlasProvince = ({ atlas }: Campaign, tile: number) => atlas.provinces[tile] ?? null;

/** Fait avancer d'un jour toutes les expéditions. */
export const advanceExpeditions = (campaign: Campaign): Campaign => activeExpeditions(campaign).reduce((next, { id }) => travel(next, id), campaign);

/** Rappelle une expédition : elle rentre avec ce qu'elle sait déjà. */
export function recallExpedition(campaign: Campaign, id: string): Campaign {
  const expedition = campaign.exploration.expeditions.find((other) => other.id === id);
  if (!expedition || expedition.stage === "returning" || expedition.stage === "back") return campaign;
  return withExpedition(campaign, turnBack(expedition, campaign.day, null));
}
