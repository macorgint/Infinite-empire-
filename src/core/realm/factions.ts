import { reportCapital } from "@/core/capital/effects";
import { record, withDynasty } from "@/core/dynasty/edit";
import { governorOf, reignOf } from "@/core/dynasty/query";
import { addDeeds, changeStanding } from "@/core/dynasty/standing";
import { gainExperience } from "@/core/dynasty/progression";
import { receive, spend, missingFor } from "@/core/economy/inventory";
import type { Campaign, CouncilActId, Faction, FactionCause, FactionDemandId, FactionId, ResourceAmounts } from "@/core/types";
import { changeMorale } from "./armies";
import { addMark, editLand, fadeMarks, report, setCooldown, withRealm } from "./edit";
import { activeTreaties, clamp, landsOf, menOf, openWars, sum, thisWeek } from "./query";
import { FACTION_IDS } from "./state";
import { wearinessOf } from "./weariness";

/* ---------- Pourquoi une faction est contente ---------- */

export interface FactionFactor {
  id: FactionCause;
  points: number;
}

/** Situation du royaume vue par chaque groupe : tout vient de décisions réelles. */
function situation(campaign: Campaign, id: FactionId): readonly FactionFactor[] {
  const { realm, dynasty, economy, capital } = campaign;
  const { traits } = governorOf(dynasty);
  const { legitimacy } = reignOf(dynasty);
  const has = (trait: (typeof traits)[number]) => traits.includes(trait);
  const level = (type: string) => capital.buildings.reduce((best, building) => (building.type === type ? Math.max(best, building.level) : best), 0);
  const weary = wearinessOf(realm, realm.playerId);
  const isAtWar = openWars(realm, realm.playerId).length > 0;
  const tax = economy.tax;
  const provinces = landsOf(realm, realm.playerId);
  switch (id) {
    case "nobility":
      return [
        { id: "taxes", points: tax === "high" ? -7 : tax === "low" ? 4 : 0 },
        { id: "offices", points: sum(Object.values(dynasty.court).map((holder) => (holder ? 1.6 : -1))) },
        { id: "provinces", points: Math.min(9, provinces.filter(({ governorId }) => governorId).length * 3) },
        { id: "legitimacy", points: (legitimacy - 50) * 0.25 },
        { id: "temper", points: (has("traditionalist") ? 6 : 0) + (has("authoritarian") ? -7 : 0) + (has("innovative") ? -3 : 0) + (has("generous") ? 3 : 0) },
      ];
    case "priesthood":
      return [
        { id: "temples", points: level("temple") * 5 - 5 },
        { id: "offices", points: dynasty.court.priest ? 5 : -7 },
        { id: "legitimacy", points: (legitimacy - 50) * 0.15 },
        { id: "temper", points: (has("religious") ? 10 : 0) + (has("pragmatic") ? -7 : 0) + (has("cruel") ? -4 : 0) },
        { id: "war", points: weary * -0.08 },
      ];
    case "army":
      return [
        { id: "arrears", points: economy.streaks.gold > 0 ? -16 : 0 },
        { id: "offices", points: dynasty.court.commander ? 5 : -5 },
        { id: "forces", points: Math.min(9, menOf(realm, realm.playerId) / 200 + level("training") * 1.5) - 3 },
        { id: "temper", points: (has("ruthless") ? 3 : 0) + (has("cautious") ? -3 : 0) + (governorOf(dynasty).attributes.military - 5) * 1.5 },
        { id: "war", points: weary * -0.14 },
      ];
    case "merchants":
      return [
        { id: "commerce", points: Math.min(16, openRoads(campaign) * 5 + level("market") * 2) - 3 },
        { id: "taxes", points: tax === "high" ? -8 : tax === "low" ? 5 : 0 },
        { id: "war", points: (isAtWar ? -8 : 0) - weary * 0.08 },
        { id: "temper", points: (has("pragmatic") ? 5 : 0) + (has("innovative") ? 3 : 0) + (has("impulsive") ? -3 : 0) },
      ];
    case "people":
      return [
        { id: "mood", points: (economy.satisfaction - 55) * 0.7 },
        { id: "war", points: weary * -0.18 },
        { id: "order", points: (reportCapital(capital).stability - 45) * 0.1 },
        { id: "temper", points: (has("just") ? 5 : 0) + (has("charismatic") ? 4 : 0) + (has("cruel") ? -7 : 0) },
      ];
  }
}

export function factionFactors(campaign: Campaign, id: FactionId): readonly FactionFactor[] {
  const { marks } = campaign.realm.factions[id];
  return [...situation(campaign, id), ...marks.map(({ cause, amount }) => ({ id: cause, points: amount }))]
    .map((factor) => ({ id: factor.id, points: Math.round(factor.points) })).filter(({ points }) => points !== 0).sort((a, b) => Math.abs(b.points) - Math.abs(a.points));
}

export const factionTarget = (campaign: Campaign, id: FactionId): number => clamp(50 + sum(factionFactors(campaign, id).map(({ points }) => points)), 0, 100);

/** Commerce ouvert : les caravanes en marche, les accords signés et les anciennes routes du trésor. */
function openRoads({ trade, economy, realm }: Campaign): number {
  const accords = activeTreaties(realm, realm.playerId).filter(({ kind }) => kind === "trade").length;
  return trade.routes.filter(({ stage }) => stage !== "paused").length + Math.max(accords, economy.routes.filter(({ status }) => status === "active").length);
}

/** Part de pouvoir vers laquelle tend un groupe. */
function influenceTarget(campaign: Campaign, id: FactionId): number {
  const { realm, economy, capital } = campaign;
  const level = (type: string) => capital.buildings.reduce((best, building) => (building.type === type ? Math.max(best, building.level) : best), 0);
  switch (id) {
    case "nobility":
      return 48 + landsOf(realm, realm.playerId).length * 1.5 - level("administration") * 4;
    case "priesthood":
      return 32 + level("temple") * 6;
    case "army":
      return 24 + Math.min(30, menOf(realm, realm.playerId) / 150) + openWars(realm, realm.playerId).length * 6;
    case "merchants":
      return 28 + openRoads(campaign) * 6 + level("market") * 4;
    case "people":
      return 45 + capital.level * 3;
  }
}

const editFaction = (campaign: Campaign, id: FactionId, patch: Partial<Faction>): Campaign =>
  withRealm(campaign, { ...campaign.realm, factions: { ...campaign.realm.factions, [id]: { ...campaign.realm.factions[id], ...patch } } });

const HISTORY = 12;
const note = ({ history }: Faction, week: number, kind: Faction["history"][number]["kind"]): Faction["history"] => [...history, { week, kind }].slice(-HISTORY);

/** Inscrit une cause dans la mémoire d'un groupe, et en ressent la moitié tout de suite. */
export function moveFaction(campaign: Campaign, id: FactionId, cause: FactionCause, amount: number): Campaign {
  const faction = campaign.realm.factions[id];
  return editFaction(campaign, id, { marks: addMark(faction.marks, cause, amount, 35), satisfaction: clamp(faction.satisfaction + amount * 0.5, 0, 100) });
}

/* ---------- Décisions du conseil ---------- */

export interface CouncilAct {
  id: CouncilActId;
  cost: ResourceAmounts;
  gain?: ResourceAmounts;
  factions: Readonly<Partial<Record<FactionId, number>>>;
  influence?: Readonly<Partial<Record<FactionId, number>>>;
  legitimacy?: number;
  reputation?: number;
  satisfaction?: number;
  morale?: number;
  /** Effet sur toutes les provinces, sauf Memses. */
  provinces?: { stability?: number; integration?: number; infrastructure?: number };
}

/** Chaque décision contente quelqu'un et déplaît à quelqu'un d'autre. */
export const COUNCIL_ACTS: readonly CouncilAct[] = [
  { id: "privileges", cost: { gold: 120, influence: 5 }, factions: { nobility: 22, people: -7, merchants: -3 }, influence: { nobility: 5 }, provinces: { stability: 3 } },
  { id: "faith", cost: { gold: 140, crystals: 2 }, factions: { priesthood: 22, merchants: -4 }, influence: { priesthood: 4 }, legitimacy: 3, satisfaction: 2 },
  { id: "funding", cost: { gold: 170 }, factions: { army: 22, people: -4, priesthood: -3 }, influence: { army: 4 }, morale: 12 },
  { id: "contracts", cost: { gold: 90, influence: 8 }, factions: { merchants: 22, people: -5, nobility: -4 }, influence: { merchants: 4 } },
  { id: "relief", cost: { gold: 130, food: 160 }, factions: { people: 20, nobility: -4 }, reputation: 4, satisfaction: 6 },
  { id: "levy", cost: {}, gain: { gold: 280 }, factions: { people: -18, merchants: -12, nobility: -8 }, reputation: -4, satisfaction: -7, provinces: { stability: -6 } },
  { id: "publicWorks", cost: { gold: 180, stone: 220 }, factions: { people: 12, merchants: 6, army: -3 }, satisfaction: 3, provinces: { infrastructure: 10, stability: 4 } },
  { id: "centralism", cost: { influence: 40 }, factions: { nobility: -22, army: 6, priesthood: -4 }, influence: { nobility: -9 }, legitimacy: 5, provinces: { integration: 8, stability: -3 } },
];
export const councilAct = (id: CouncilActId): CouncilAct => COUNCIL_ACTS.find((act) => act.id === id)!;
export const COUNCIL_COOLDOWN = 12;
export const councilWait = (campaign: Campaign, id: CouncilActId): number => Math.max(0, (campaign.realm.cooldowns[`council:${id}`] ?? -99) + COUNCIL_COOLDOWN - thisWeek(campaign));

export type CouncilRefusal = { reason: "cooldown"; weeks: number } | { reason: "resources"; missing: ResourceAmounts };

export function checkCouncil(campaign: Campaign, id: CouncilActId): CouncilRefusal | null {
  const weeks = councilWait(campaign, id);
  if (weeks > 0) return { reason: "cooldown", weeks };
  const missing = missingFor(campaign.stocks, councilAct(id).cost);
  return missing && { reason: "resources", missing };
}

export function decree(campaign: Campaign, id: CouncilActId): { ok: true; campaign: Campaign } | { ok: false; refusal: CouncilRefusal } {
  const refusal = checkCouncil(campaign, id);
  if (refusal) return { ok: false, refusal };
  const week = thisWeek(campaign);
  const act = councilAct(id);
  let next = receive(spend(campaign, act.cost, "realm"), act.gain ?? {}, "realm");
  for (const [faction, amount] of Object.entries(act.factions) as [FactionId, number][]) next = moveFaction(next, faction, id, amount);
  for (const [faction, amount] of Object.entries(act.influence ?? {}) as [FactionId, number][]) next = editFaction(next, faction, { influence: clamp(next.realm.factions[faction].influence + amount, 5, 95) });
  // Une demande satisfaite vaut plus qu'un cadeau.
  for (const faction of FACTION_IDS) {
    const { demand } = next.realm.factions[faction];
    if (demand?.id !== id) continue;
    next = moveFaction(next, faction, "promise", 10);
    next = editFaction(next, faction, { demand: null, history: note(next.realm.factions[faction], week, "granted") });
  }
  const strongest = (Object.entries(act.factions) as [FactionId, number][]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]![0];
  next = editFaction(next, strongest, { history: note(next.realm.factions[strongest], week, id) });
  let { realm } = next;
  if (act.morale) realm = changeMorale(realm, realm.playerId, act.morale);
  if (act.provinces) {
    const { stability = 0, integration = 0, infrastructure = 0 } = act.provinces;
    for (const land of landsOf(realm, realm.playerId)) {
      realm = editLand(realm, land.id, { stability: clamp(land.stability + stability, 0, 100), integration: Math.min(100, land.integration + integration), infrastructure: clamp(land.infrastructure + infrastructure, 0, 100) });
    }
  }
  realm = setCooldown(report(realm, week, "reform", "politics", { detail: id }), `council:${id}`, week);
  next = withRealm(next, realm);
  if (act.satisfaction) next = { ...next, economy: { ...next.economy, satisfaction: clamp(next.economy.satisfaction + act.satisfaction, 0, 100) } };
  const dynasty = gainExperience(addDeeds(changeStanding(next.dynasty, act), id === "centralism" || id === "publicWorks" ? { reform: 1 } : {}), 8, week);
  return { ok: true, campaign: withDynasty(next, record(dynasty, week, "reform", 1, [], id)) };
}

/* ---------- Une semaine de politique ---------- */

const DEMAND_OF: Readonly<Record<FactionId, FactionDemandId>> = { nobility: "privileges", priesthood: "faith", army: "funding", merchants: "contracts", people: "relief" };
const DEMAND_BELOW = 42;
const DEMAND_WEEKS = 9;
const DEMAND_GAP = 24;
export const WARNING_BELOW = 30;
/** Semaines d'avertissement avant qu'une colère ne devienne une crise. */
export const CRISIS_AFTER = 5;
const CALM_ABOVE = 42;

export function advanceFactions(campaign: Campaign): Campaign {
  const week = thisWeek(campaign);
  let next = campaign;
  for (const id of FACTION_IDS) {
    const before = next.realm.factions[id];
    const target = factionTarget(next, id);
    const pull = influenceTarget(next, id);
    let faction: Faction = {
      ...before, marks: fadeMarks(before.marks, 0.45),
      satisfaction: Math.round((before.satisfaction + clamp((target - before.satisfaction) * 0.12, -2.5, 2)) * 10) / 10,
      influence: Math.round((before.influence + clamp((pull - before.influence) * 0.08, -1, 1)) * 10) / 10,
    };
    const news = (kind: "factionDemand" | "factionWarning" | "factionCrisis" | "factionCalm", weight: 1 | 2 | 3, tone: "good" | "bad" | "plain", entry: Faction["history"][number]["kind"]) => {
      next = withRealm(next, report(next.realm, week, kind, "politics", { weight, tone, detail: id }));
      faction = { ...faction, history: note(faction, week, entry) };
    };
    if (faction.demand && week >= faction.demand.until) {
      faction = { ...faction, demand: null, marks: addMark(faction.marks, "neglect", -9, 35), history: note(faction, week, "refused") };
    } else if (!faction.demand && faction.crisisSince === null && faction.satisfaction < DEMAND_BELOW && week > 6 && week - (faction.history.findLast(({ kind }) => kind === "demand")?.week ?? -99) >= DEMAND_GAP) {
      faction = { ...faction, demand: { id: DEMAND_OF[id], until: week + DEMAND_WEEKS } };
      news("factionDemand", 2, "plain", "demand");
    }
    if (faction.crisisSince !== null) {
      if (faction.satisfaction >= CALM_ABOVE) {
        faction = { ...faction, crisisSince: null, warnedSince: null };
        news("factionCalm", 2, "good", "calmed");
        next = withDynasty(next, record(next.dynasty, week, "factionCalm", 2, [], id));
      }
    } else if (faction.satisfaction < WARNING_BELOW) {
      if (faction.warnedSince === null) {
        faction = { ...faction, warnedSince: week };
        news("factionWarning", 2, "bad", "warning");
      } else if (week - faction.warnedSince >= CRISIS_AFTER) {
        faction = { ...faction, crisisSince: week };
        news("factionCrisis", 3, "bad", "crisis");
        next = withDynasty(next, record(next.dynasty, week, "factionCrisis", 3, [], id));
      }
    } else if (faction.warnedSince !== null && faction.satisfaction > WARNING_BELOW + 4) faction = { ...faction, warnedSince: null };
    next = editFaction(next, id, faction);
  }
  // Une crise du clergé ronge le droit de régner, un clergé comblé le soutient.
  const { priesthood, army } = next.realm.factions;
  if (priesthood.crisisSince !== null) next = withDynasty(next, changeStanding(next.dynasty, { legitimacy: -0.4 }));
  if (army.crisisSince !== null) next = withRealm(next, changeMorale(next.realm, next.realm.playerId, -2));
  return next;
}

/* ---------- Ce que les factions changent ---------- */

export interface FactionWeight {
  /** Monnaie et influence par semaine. */
  gold: number;
  influence: number;
  satisfaction: number;
}

export function factionWeight({ realm: { factions } }: Campaign): FactionWeight {
  const pull = ({ satisfaction, influence }: Faction) => ((satisfaction - 50) * influence) / 100;
  const { merchants, nobility, priesthood } = factions;
  return {
    gold: Math.round(pull(merchants) * 0.35 + (merchants.crisisSince !== null ? -10 : 0)),
    influence: nobility.crisisSince !== null ? -2 : nobility.satisfaction >= 65 ? 1 : nobility.satisfaction < 32 ? -1 : 0,
    satisfaction: Math.round(pull(priesthood) * 0.15 + (priesthood.crisisSince !== null ? -4 : 0)),
  };
}
