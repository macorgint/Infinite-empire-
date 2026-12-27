import { rulesOf } from "@/core/difficulty";
import { WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import { clamp } from "@/core/dynasty/attributes";
import { dynastyRandom } from "@/core/dynasty/generation";
import { characterOf, courtiersOf, isAlive, reignOf, roleOf, rulerOf } from "@/core/dynasty/query";
import { changeOpinion, loyaltyOf } from "@/core/dynasty/relationships";
import { changeStanding } from "@/core/dynasty/standing";
import { missingFor, spend } from "@/core/economy/inventory";
import { note } from "@/core/journal";
import type { Campaign, Character, CharacterId, House, HouseId, Plot, PlotKind, ResourceAmounts } from "@/core/types";
import { rememberBond } from "./bonds";
import { remembers } from "@/core/story/legacies";
import { rivalsOf } from "./claims";
import { changeStance, editHouse, greatHouses, livingMembers, recordHouse } from "./houses";

export const MAX_PLOTS = 2;
export const INVESTIGATION_COST: ResourceAmounts = { gold: 60, influence: 8 };
export const PLOT_ANSWERS = ["negotiate", "reward", "punish", "ignore"] as const;
export type PlotAnswer = (typeof PLOT_ANSWERS)[number];
export const ANSWER_COST: Readonly<Record<PlotAnswer, ResourceAmounts>> = { negotiate: { influence: 14 }, reward: { gold: 320, influence: 4 }, punish: { influence: 18 }, ignore: {} };
export const PUNISH_LEGITIMACY = 45;
/** Au-delà, les signes d'une intrigue se remarquent même sans enquête. */
export const WHISPERS = 35;

/** Avancée d'une intrigue chaque semaine : l'influence de la maison et le talent de son chef. */
export function plotPace(campaign: Campaign, plot: Plot, house: House): number {
  const { dynasty } = campaign;
  const person = dynasty.characters[plot.instigatorId];
  const skill = person ? (person.attributes.diplomacy + person.attributes.charisma) / 2 + (person.traits.includes("manipulative") ? 2 : 0) + (person.traits.includes("ambitious") ? 1 : 0) - (person.traits.includes("honourable") ? 2 : 0) : 3;
  return Math.max(1, Math.round((1 + house.influence / 22 + skill * 0.35) * rulesOf(campaign).politics.intrigue * 10) / 10);
}

/** Chance qu'une enquête réussisse, et pourquoi. */
export function searchFactors(campaign: Campaign): readonly { id: "base" | "vizier" | "ruler" | "legitimacy"; points: number }[] {
  const { dynasty } = campaign;
  const vizier = dynasty.court.vizier ? characterOf(dynasty, dynasty.court.vizier) : null;
  return [
    { id: "base" as const, points: 35 },
    { id: "vizier" as const, points: vizier ? Math.round((vizier.attributes.diplomacy + vizier.attributes.administration) * 1.6 * (loyaltyOf(dynasty, vizier) / 100)) : 0 },
    { id: "ruler" as const, points: (rulerOf(dynasty).attributes.diplomacy - 4) * 4 },
    { id: "legitimacy" as const, points: Math.round((reignOf(dynasty).legitimacy - 50) / 4) },
  ].filter(({ points }) => points !== 0);
}
export const searchChance = (campaign: Campaign): number => clamp(searchFactors(campaign).reduce((sum, { points }) => sum + points, 0), 10, 92);

const end = (campaign: Campaign, id: string): Campaign => ({ ...campaign, families: { ...campaign.families, plots: campaign.families.plots.filter((plot) => plot.id !== id) } });
const reveal = (campaign: Campaign, plot: Plot): Campaign => {
  const house = campaign.families.houses[plot.houseId]!;
  const next = { ...campaign, families: { ...campaign.families, plots: campaign.families.plots.map((other) => (other.id === plot.id ? { ...other, known: true } : other)) } };
  return note(next, "plotFound", { weight: 3, tone: "bad", params: { house: house.name, plot: plot.kind, name: campaign.dynasty.characters[plot.instigatorId]?.name ?? "" }, link: { to: "view", view: "families" }, key: `plot-${plot.id}` });
};

export type PlotRefusal = { reason: "searched" } | { reason: "noPlot" } | { reason: "weakThrone" } | { reason: "resources"; missing: ResourceAmounts };
type Done = { ok: true; campaign: Campaign } | { ok: false; refusal: PlotRefusal };

/** Fait surveiller une maison. Une enquête sans objet la vexe ; une bonne enquête met l'intrigue au jour. */
export function investigateHouse(campaign: Campaign, houseId: HouseId): Done {
  const { families, stocks, day, worldSeed } = campaign;
  const house = families.houses[houseId];
  const week = weekOf(day);
  if (!house || house.kind === "royal") return { ok: false, refusal: { reason: "noPlot" } };
  const last = house.records.findLast(({ kind, detail }) => kind === "plot" && detail === "searched");
  if (last && week - last.week < 3) return { ok: false, refusal: { reason: "searched" } };
  const missing = missingFor(stocks, INVESTIGATION_COST);
  if (missing) return { ok: false, refusal: { reason: "resources", missing } };
  const paid = spend(campaign, INVESTIGATION_COST, "fortune");
  let next: Campaign = { ...paid, families: recordHouse(paid.families, houseId, { week, kind: "plot", who: null, detail: "searched" }) };
  const plot = families.plots.find((candidate) => candidate.houseId === houseId && !candidate.known);
  const isFound = plot !== undefined && dynastyRandom(worldSeed, `search-${plot.id}-${week}`).next() * 100 < searchChance(campaign) + plot.progress / 4;
  if (isFound) return { ok: true, campaign: reveal(next, plot) };
  // Une enquête vaine ne dit pas s'il n'y avait rien à trouver.
  next = { ...next, families: changeStance(next.families, houseId, -4) };
  return { ok: true, campaign: note(next, "plotFound", { weight: 2, params: { house: house.name, plot: "none", name: "" }, link: { to: "view", view: "families" } }) };
}

/** Répond à une intrigue connue. */
export function answerPlot(campaign: Campaign, id: string, answer: PlotAnswer): Done {
  const { families, stocks, day, worldSeed, dynasty } = campaign;
  const plot = families.plots.find((candidate) => candidate.id === id && candidate.known);
  if (!plot) return { ok: false, refusal: { reason: "noPlot" } };
  if (answer === "punish" && reignOf(dynasty).legitimacy < PUNISH_LEGITIMACY) return { ok: false, refusal: { reason: "weakThrone" } };
  const cost = ANSWER_COST[answer];
  const missing = missingFor(stocks, cost);
  if (missing) return { ok: false, refusal: { reason: "resources", missing } };
  const house = families.houses[plot.houseId]!;
  const week = weekOf(day);
  const paid = spend(campaign, cost, "fortune");
  const params = { house: house.name, plot: plot.kind, answer };
  const link = { to: "view", view: "families" } as const;
  if (answer === "ignore") return { ok: true, campaign: { ...paid, families: { ...paid.families, plots: paid.families.plots.map((other) => (other.id === id ? { ...other, searched: week } : other)) } } };
  if (answer === "negotiate") {
    const isWon = dynastyRandom(worldSeed, `talks-${id}-${week}`).next() * 100 < talksChance(campaign, plot);
    if (!isWon) return { ok: true, campaign: note({ ...paid, families: { ...paid.families, plots: paid.families.plots.map((other) => (other.id === id ? { ...other, progress: Math.max(0, other.progress - 15), searched: week } : other)) } }, "plotEnded", { weight: 2, tone: "plain", params: { ...params, answer: "stalled" }, link }) };
    return { ok: true, campaign: note(end({ ...paid, families: changeStance(paid.families, house.id, 6) }, id), "plotEnded", { weight: 2, tone: "good", params, link }) };
  }
  if (answer === "reward") {
    const next = { ...paid, families: recordHouse(editHouse(changeStance(paid.families, house.id, 12), house.id, { wealth: house.wealth + 320, influence: Math.min(100, house.influence + 4) }), house.id, { week, kind: "privilege", who: null, detail: plot.kind }) };
    // Payer une intrigue apprend aux autres maisons qu'elle peut rapporter.
    const others = greatHouses(next.families).filter((other) => other.id !== house.id).reduce((all, other) => changeStance(all, other.id, -2), next.families);
    return { ok: true, campaign: note(end({ ...next, families: others }, id), "plotEnded", { weight: 2, tone: "plain", params, link }) };
  }
  let punished = editHouse(changeStance(paid.families, house.id, -22), house.id, { influence: Math.max(4, house.influence - 14), wealth: Math.max(0, house.wealth - 160), prestige: Math.max(0, house.prestige - 8) });
  punished = recordHouse(punished, house.id, { week, kind: "punished", who: dynasty.characters[plot.instigatorId]?.name ?? null, detail: plot.kind });
  const standing = changeOpinion(changeStanding(paid.dynasty, { legitimacy: 2, reputation: -4 }), plot.instigatorId, -30);
  return { ok: true, campaign: note(end({ ...paid, dynasty: standing, families: punished }, id), "plotEnded", { weight: 2, tone: "plain", params, link }) };
}

export const talksChance = ({ dynasty, families }: Campaign, plot: Plot): number =>
  clamp(Math.round(45 + (rulerOf(dynasty).attributes.diplomacy - 5) * 7 + families.houses[plot.houseId]!.stance * 0.4 - plot.progress * 0.25), 8, 92);

/** Les motifs d'une maison mécontente, tirés de la situation réelle. */
function motives(campaign: Campaign, house: House): readonly { kind: PlotKind; targetId: CharacterId | null }[] {
  const { dynasty, realm } = campaign;
  const members = livingMembers(campaign, house);
  const list: { kind: PlotKind; targetId: CharacterId | null }[] = [];
  const [rival] = rivalsOf(campaign);
  if (rival && house.stance < -12) list.push({ kind: "claimant", targetId: rival.id });
  if (house.stance < -8) list.push({ kind: "rumours", targetId: rulerOf(dynasty).id });
  if (house.wealth > 350 && house.stance < 8) list.push({ kind: "privilege", targetId: null });
  const governor = members.find(({ id }) => Object.values(realm.lands).some(({ ownerId, governorId }) => ownerId === realm.playerId && governorId === id));
  if (governor && house.stance < 15) list.push({ kind: "powerBase", targetId: governor.id });
  const officer = courtiersOf(dynasty).find(({ id }) => !members.some((person) => person.id === id));
  if (officer && house.stance < 12 && !members.some(({ id }) => roleOf(dynasty, id))) list.push({ kind: "appointment", targetId: officer.id });
  return list;
}

/** Une intrigue naît d'une maison mécontente, jamais d'une maison satisfaite. */
function beginPlot(campaign: Campaign, week: number): Campaign {
  const { families, dynasty, worldSeed } = campaign;
  if (families.plots.length >= MAX_PLOTS) return campaign;
  const random = dynastyRandom(worldSeed, `plots-${week}`);
  const candidates = greatHouses(families).filter(({ id, stance, records }) => stance < 15 && !families.plots.some(({ houseId }) => houseId === id) && !records.some(({ kind, detail, week: since }) => kind === "plot" && detail !== "searched" && week - since < 5 * WEEKS_PER_SEASON)).toSorted((a, b) => a.stance - b.stance);
  for (const house of candidates) {
    const head: Character | undefined = dynasty.characters[house.headId];
    const boldness = 0.05 + Math.max(0, -house.stance) / 160 + (head?.traits.some((trait) => trait === "ambitious" || trait === "manipulative") ? 0.12 : 0) - (head?.traits.some((trait) => trait === "loyal" || trait === "honourable") ? 0.12 : 0);
    const options = motives(campaign, house);
    if (options.length === 0 || !random.chance(boldness * rulesOf(campaign).politics.intrigue * (remembers(campaign, "watchedCourt") ? 0.6 : 1) * (remembers(campaign, "dividedHouse") ? 1.3 : 1))) continue;
    const { kind, targetId } = random.pick(options);
    const plot: Plot = { id: `plot-${families.nextId}`, kind, houseId: house.id, instigatorId: house.headId, targetId, start: week, progress: 0, known: false, searched: null };
    const next = recordHouse({ ...families, nextId: families.nextId + 1, plots: [...families.plots, plot] }, house.id, { week, kind: "plot", who: null, detail: kind });
    return { ...campaign, families: next };
  }
  return campaign;
}

/** L'intrigue aboutit : ses suites touchent le trône, la cour ou les terres. */
function succeed(campaign: Campaign, plot: Plot): Campaign {
  const { dynasty, families } = campaign;
  const house = families.houses[plot.houseId]!;
  let next = end(campaign, plot.id);
  const target = plot.targetId;
  switch (plot.kind) {
    case "claimant":
      next = { ...next, dynasty: target ? changeOpinion(changeStanding(next.dynasty, { legitimacy: -8 }), target, -14) : next.dynasty };
      if (target) next = rememberBond(next, plot.instigatorId, target, "plot", 24);
      break;
    case "rumours":
      next = { ...next, dynasty: changeStanding(next.dynasty, { reputation: -8, legitimacy: -3 }) };
      break;
    case "privilege":
      next = { ...spend(next, { gold: Math.min(180, next.stocks.gold) }, "fortune"), families: editHouse(next.families, house.id, { wealth: house.wealth + 260, influence: Math.min(100, house.influence + 6) }) };
      break;
    case "powerBase":
      next = { ...next, dynasty: target ? changeOpinion(changeStanding(dynasty, { legitimacy: -4 }), target, -10) : dynasty, families: editHouse(next.families, house.id, { influence: Math.min(100, house.influence + 14) }) };
      break;
    case "appointment":
      if (target) next = rememberBond({ ...next, dynasty: changeOpinion(changeStanding(next.dynasty, { reputation: -3 }), target, -18) }, plot.instigatorId, target, "rivalry", -26);
  }
  return note(next, "plotDone", { weight: 3, tone: "bad", params: { house: house.name, plot: plot.kind, name: target ? dynasty.characters[target]?.name ?? "" : "" }, link: { to: "view", view: "families" } });
}

/** Une semaine d'intrigues : elles avancent, se trahissent, aboutissent ou s'éteignent. */
export function advancePlots(campaign: Campaign): Campaign {
  const week = weekOf(campaign.day);
  let next = campaign;
  for (const plot of campaign.families.plots) {
    const house = next.families.houses[plot.houseId]!;
    const isAimless = plot.targetId !== null && (!next.dynasty.characters[plot.targetId] || !isAlive(next.dynasty.characters[plot.targetId]!) || (plot.kind === "claimant" && rulerOf(next.dynasty).id === plot.targetId));
    const instigator = next.dynasty.characters[plot.instigatorId];
    if (isAimless || house.stance >= 30 || !instigator || !isAlive(instigator)) {
      next = end(next, plot.id);
      if (plot.known) next = note(next, "plotEnded", { weight: 2, tone: "good", params: { house: house.name, plot: plot.kind, answer: "faded" }, link: { to: "view", view: "families" } });
      continue;
    }
    const progress = Math.min(100, plot.progress + plotPace(next, plot, house));
    const grown = { ...plot, progress };
    next = { ...next, families: { ...next.families, plots: next.families.plots.map((other) => (other.id === plot.id ? grown : other)) } };
    if (progress >= 100) next = succeed(next, grown);
    else if (!plot.known && progress > 50 && dynastyRandom(campaign.worldSeed, `slip-${plot.id}-${week}`).chance(0.03 + searchChance(next) / 1_400)) next = reveal(next, grown);
  }
  return week % WEEKS_PER_SEASON === 4 ? beginPlot(next, week) : next;
}

/** Maisons dont les gens parlent bas : une intrigue inconnue y mûrit. Le nom seul se devine. */
export const whisperingHouses = ({ families }: Campaign): readonly HouseId[] => families.plots.filter(({ known, progress }) => !known && progress >= WHISPERS).map(({ houseId }) => houseId);
