import { ageRank } from "@/core/ages/state";
import { WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import { rulesOf } from "@/core/difficulty";
import { clamp } from "@/core/dynasty/attributes";
import { record, withDynasty } from "@/core/dynasty/edit";
import { dynastyRandom } from "@/core/dynasty/generation";
import { COURT_ROLES, childrenOf, everyone, isAlive, reignOf, rulerOf } from "@/core/dynasty/query";
import { changeStanding, housePrestige } from "@/core/dynasty/standing";
import { isAdult } from "@/core/dynasty/time";
import { missingFor, spend } from "@/core/economy/inventory";
import { note } from "@/core/journal";
import { transferLand } from "@/core/realm/conquest";
import { openContact } from "@/core/realm/diplomacy";
import { editKingdom, editLand, report, withRealm } from "@/core/realm/edit";
import { areAtWar, foreignKingdoms, kingdomOf, areNeighbours, landsOf, nameOfKingdom, openWars, treatyBetween } from "@/core/realm/query";
import { succeed } from "@/core/realm/people";
import { aggrieve, remember, scoreBetween } from "@/core/realm/relations";
import { sign } from "@/core/realm/treaties";
import { declareWar } from "@/core/realm/wars";
import { strengthOf } from "@/core/realm/combat";
import type { BloodClaim, Boons, Campaign, Character, CharacterId, GovernmentId, KingdomId, OpeningReason, RealmUnion, ResourceAmounts, ThroneOpening, UnionEnd, UnionKind } from "@/core/types";
import { nextInLine } from "./courts";
import { changeRepute, lifeOf } from "./life";
import { takeLineageId, withLineage } from "./state";

/*
 * Deux couronnes liées par le sang. Un mariage n'annexe rien : il donne à des enfants un droit, qui dort tant que le
 * trône voisin a un héritier sûr. Quand ce trône vacille, le droit peut être plaidé ; la cour d'en face juge.
 */

export const activeUnions = ({ lineage }: Pick<Campaign, "lineage">): readonly RealmUnion[] => lineage.unions.filter(({ ended }) => ended === null);
export const unionWith = (campaign: Pick<Campaign, "lineage">, kingdomId: KingdomId): RealmUnion | null => activeUnions(campaign).find((union) => union.kingdomId === kingdomId) ?? null;
const editUnion = (campaign: Campaign, id: string, patch: Partial<RealmUnion>): Campaign => withLineage(campaign, { unions: campaign.lineage.unions.map((union) => (union.id === id ? { ...union, ...patch } : union)) });

/** Membres vivants de la famille qui ont du sang d'un trône étranger et n'y ont pas renoncé. */
export const claimantsTo = (campaign: Campaign, kingdomId: KingdomId): readonly { person: Character; claim: BloodClaim }[] =>
  everyone(campaign.dynasty).flatMap((person) => {
    if (!isAlive(person) || !(person.royal || (person.spouse && campaign.dynasty.characters[person.spouse]?.royal))) return [];
    const { blood } = lifeOf(campaign, person);
    return blood && blood.kingdomId === kingdomId && !blood.renounced ? [{ person, claim: blood }] : [];
  }).toSorted((a, b) => a.claim.degree - b.claim.degree || a.person.birthWeek - b.person.birthWeek);
export const claimsOf = (campaign: Campaign): readonly { person: Character; claim: BloodClaim }[] => foreignKingdoms(campaign.realm).flatMap(({ id }) => claimantsTo(campaign, id));

/* ---------- Le jugement de la cour d'en face ---------- */

export type ClaimJudgeId = "blood" | "relation" | "treaty" | "legitimacy" | "prestige" | "strength" | "institutions" | "culture" | "age" | "standing" | "opening" | "rival" | "ruler" | "resistance" | "war" | "support";
export interface ClaimJudge { id: ClaimJudgeId; points: number }
export const CLAIM_ACCEPTED = 40;
export const CLAIM_CONTESTED = 20;
export const CLAIM_COST: ResourceAmounts = { influence: 40, gold: 300 };
export const BACK_COST: ResourceAmounts = { influence: 15 };
/** Ce que chaque régime pense d'un trône reçu par le sang. */
const INSTITUTIONS: Readonly<Record<GovernmentId, number>> = { absoluteMonarchy: 9, nobleMonarchy: 6, theocracy: -5, militaryKingdom: -3, tribalConfederation: -9, merchantRepublic: -22 };
const OPENING: Readonly<Record<OpeningReason, number>> = { noHeir: 14, contested: 6, weakHeir: 3 };
const BLOOD = { 1: 30, 2: 23, 3: 12 } as const;

export function judgeClaim(campaign: Campaign, { kingdomId, reason, rivalId }: Pick<ThroneOpening, "kingdomId" | "reason" | "rivalId">, personId: CharacterId): { factors: readonly ClaimJudge[]; score: number } {
  const { dynasty, realm, day } = campaign;
  const person = dynasty.characters[personId]!;
  const { blood, standing, renown } = lifeOf(campaign, person);
  const { playerId } = realm;
  const kingdom = kingdomOf(realm, kingdomId);
  const ours = kingdomOf(realm, playerId);
  const ratio = strengthOf(campaign, playerId) / Math.max(1, strengthOf(campaign, kingdomId));
  const isRuler = personId === rulerOf(dynasty).id;
  const factors = ([
    { id: "blood", points: blood ? BLOOD[blood.degree] : -60 }, { id: "opening", points: OPENING[reason] },
    { id: "relation", points: Math.round(clamp(scoreBetween(campaign, playerId, kingdomId), -60, 60) * 0.35) },
    { id: "treaty", points: (treatyBetween(realm, playerId, kingdomId, "alliance") ? 8 : 0) + (treatyBetween(realm, playerId, kingdomId, "marriage") ? 5 : 0) },
    { id: "legitimacy", points: Math.round((reignOf(dynasty).legitimacy - 50) * 0.2) }, { id: "prestige", points: Math.round(Math.min(8, housePrestige(dynasty) / 30)) },
    { id: "strength", points: Math.round(clamp((ratio - 1) * 6, -8, 10)) }, { id: "institutions", points: INSTITUTIONS[kingdom.government] },
    { id: "culture", points: kingdom.culture === ours.culture ? 5 : -6 }, { id: "age", points: Math.round(clamp((ageRank(campaign, campaign.realm.playerId) - 2) * 2.5, -3, 10)) },
    { id: "standing", points: Math.round((standing - 50) * 0.2 + Math.min(6, renown / 8)) },
    // Un souverain qui veut deux couronnes inquiète plus qu'un parent venu vivre au pays.
    { id: "ruler", points: isRuler ? -8 : isAdult(person, weekOf(day)) ? 4 : -10 },
    { id: "rival", points: rivalId ? -7 : 0 }, { id: "war", points: areAtWar(realm, playerId, kingdomId) ? -40 : openWars(realm, playerId).length > 0 ? -5 : 0 },
    { id: "resistance", points: -Math.round(12 * rulesOf(campaign).lineage.resistance) },
  ] as ClaimJudge[]).filter(({ points }) => points !== 0);
  return { factors, score: factors.reduce((sum, { points }) => sum + points, 0) };
}
export type ClaimProspect = "welcomed" | "contested" | "rejected";
export const prospectOf = (score: number): ClaimProspect => (score >= CLAIM_ACCEPTED ? "welcomed" : score >= CLAIM_CONTESTED ? "contested" : "rejected");

/* ---------- Un trône s'ouvre ---------- */

/** Regarde les trônes étrangers changer de mains. Sans sang de la maison, il n'y a rien à réclamer. */
export function watchThrones(campaign: Campaign, week: number): Campaign {
  let next = campaign;
  const thrones: Record<KingdomId, number> = {};
  let hasChanged = false;
  for (const { id, reigns, ruler, heir, crisisUntil } of foreignKingdoms(campaign.realm)) {
    thrones[id] = reigns;
    const seen = campaign.lineage.thrones[id];
    if (seen !== reigns) hasChanged = true;
    if (seen === undefined || seen === reigns || !ruler) continue;
    const claimants = claimantsTo(next, id).filter(({ person }) => person.id !== ruler.id).map(({ person }) => person.id);
    const isShaken = crisisUntil !== null && crisisUntil > week;
    if (!isShaken || claimants.length === 0 || unionWith(next, id) || next.lineage.openings.some(({ kingdomId }) => kingdomId === id)) continue;
    const reason: OpeningReason = !isAdult(ruler, week) || week - ruler.birthWeek < 20 * 9 ? "weakHeir" : heir === null ? "noHeir" : "contested";
    const rival = foreignKingdoms(next.realm).map((other) => other.id).filter((other) => other !== id && areNeighbours(next.realm, id, other)).toSorted((a, b) => strengthOf(next, b) - strengthOf(next, a) || a.localeCompare(b))[0] ?? null;
    const [openingId, counted] = takeLineageId(next, "opening");
    const opening: ThroneOpening = { id: openingId, kingdomId: id, week, until: week + WEEKS_PER_SEASON + 3, reason, claimants, rivalId: rival && scoreBetween(next, rival, id) > 10 ? rival : null };
    next = withLineage(counted, { openings: [...counted.lineage.openings, opening] });
    const name = nameOfKingdom(next.realm, id);
    next = withRealm(next, report(next.realm, week, "throneContested", "politics", { weight: 2, kingdoms: [id], detail: reason }));
    next = withDynasty(next, record(next.dynasty, week, "lineage", 3, [claimants[0]!], `throneOpen|${name}|${reason}`));
    next = note(next, "lineage", { weight: 3, params: { event: "throneOpen", kingdom: name, name: next.dynasty.characters[claimants[0]!]!.name, reason }, link: { to: "view", view: "dynasty" } });
  }
  const openings = next.lineage.openings.filter(({ until, kingdomId, claimants }) => until > week && kingdomOf(next.realm, kingdomId).fallenWeek === null && claimants.some((id) => { const person = next.dynasty.characters[id]; return person && isAlive(person); }));
  return hasChanged || openings.length !== next.lineage.openings.length || Object.keys(thrones).length !== Object.keys(next.lineage.thrones).length ? withLineage(next, { thrones, openings }) : next;
}

export type ClaimRefusal = { reason: "closed" | "notClaimant" | "atWar" } | { reason: "resources"; missing: ResourceAmounts };
export function checkClaim(campaign: Campaign, openingId: string, personId: CharacterId): ClaimRefusal | null {
  const opening = campaign.lineage.openings.find(({ id }) => id === openingId);
  if (!opening) return { reason: "closed" };
  if (!claimantsTo(campaign, opening.kingdomId).some(({ person }) => person.id === personId)) return { reason: "notClaimant" };
  if (areAtWar(campaign.realm, campaign.realm.playerId, opening.kingdomId)) return { reason: "atWar" };
  const missing = missingFor(campaign.stocks, CLAIM_COST);
  return missing && { reason: "resources", missing };
}
const closeOpening = (campaign: Campaign, id: string) => withLineage(campaign, { openings: campaign.lineage.openings.filter((opening) => opening.id !== id) });

/** Quitte la cour de Memses pour un trône : aucune charge ne le suit. */
const leaveCourt = (dynasty: Campaign["dynasty"], id: CharacterId): Campaign["dynasty"] => ({
  ...dynasty, court: Object.fromEntries(COURT_ROLES.map((role) => [role, dynasty.court[role] === id ? null : dynasty.court[role]])) as typeof dynasty.court, regentId: dynasty.regentId === id ? null : dynasty.regentId,
});

function bindUnion(campaign: Campaign, kingdomId: KingdomId, kind: UnionKind, holderId: CharacterId, acceptance: number, week: number): Campaign {
  const [id, counted] = takeLineageId(campaign, "union");
  const { playerId } = counted.realm;
  let next = withLineage(counted, { unions: [...counted.lineage.unions, { id, kingdomId, kind, since: week, holderId, acceptance: clamp(Math.round(acceptance), 5, 95), integration: null, tended: null, ended: null }] });
  if (kind === "kinThrone") {
    next = withRealm(next, editKingdom(next.realm, kingdomId, { ruler: next.dynasty.characters[holderId]!, reignStart: week, reigns: kingdomOf(next.realm, kingdomId).reigns + 1 }));
    next = withLineage(withDynasty(next, leaveCourt(next.dynasty, holderId)), { thrones: { ...next.lineage.thrones, [kingdomId]: kingdomOf(next.realm, kingdomId).reigns } });
  }
  next = withRealm(next, openContact(next.realm, playerId, kingdomId, week));
  next = sign(next, kind === "kinThrone" ? "defensivePact" : "alliance", [playerId, kingdomId]);
  const name = nameOfKingdom(next.realm, kingdomId);
  let dynasty = changeStanding(next.dynasty, { prestige: kind === "personal" ? 25 : 14, legitimacy: kind === "personal" ? 3 : 1 });
  dynasty = record(dynasty, week, "lineage", 3, [holderId], `union|${kind}|${name}`);
  next = changeRepute(withDynasty(next, dynasty), holderId, 4, 20);
  next = withRealm(next, report(next.realm, week, "crownsUnited", "politics", { weight: 3, tone: "good", kingdoms: [playerId, kingdomId], detail: kind }));
  // Une dynastie qui porte deux couronnes inquiète ses voisines.
  if (kind === "personal") for (const other of foreignKingdoms(next.realm)) if (other.id !== kingdomId) next = withRealm(next, remember(next.realm, playerId, other.id, "expansion", -6));
  return note(next, "lineage", { weight: 3, tone: "good", params: { event: "union", kind, kingdom: name, name: next.dynasty.characters[holderId]!.name }, link: { to: "view", view: "dynasty" } });
}

export type ClaimOutcome = "crowned" | "contested" | "rejected" | "war";

/** Plaide le droit d'un proche devant la cour étrangère. La réponse dépend de ce que l'écran a montré, à une humeur près. */
export function pressClaim(campaign: Campaign, openingId: string, personId: CharacterId): { ok: true; campaign: Campaign; outcome: ClaimOutcome } | { ok: false; refusal: ClaimRefusal } {
  const refusal = checkClaim(campaign, openingId, personId);
  if (refusal) return { ok: false, refusal };
  const week = weekOf(campaign.day);
  const opening = campaign.lineage.openings.find(({ id }) => id === openingId)!;
  const { kingdomId } = opening;
  const { playerId } = campaign.realm;
  const random = dynastyRandom(campaign.worldSeed, `claim-${openingId}`);
  const score = judgeClaim(campaign, opening, personId).score + random.int(-6, 6);
  let next = closeOpening(spend(campaign, CLAIM_COST, "fortune"), openingId);
  const kind: UnionKind = personId === rulerOf(campaign.dynasty).id ? "personal" : "kinThrone";
  if (score >= CLAIM_CONTESTED) {
    const isWelcome = score >= CLAIM_ACCEPTED;
    next = bindUnion(next, kingdomId, kind, personId, isWelcome ? 34 + score * 0.5 : 14 + score * 0.5, week);
    if (!isWelcome) next = withRealm(next, editKingdom(next.realm, kingdomId, { stability: clamp(kingdomOf(next.realm, kingdomId).stability - 18, 5, 100), crisisUntil: week + 18 }));
    return { ok: true, campaign: next, outcome: isWelcome ? "crowned" : "contested" };
  }
  // Un droit refusé devant tous laisse une offense, et parfois une guerre.
  const name = nameOfKingdom(next.realm, kingdomId);
  next = withRealm(next, aggrieve(remember(next.realm, playerId, kingdomId, "expansion", -24), playerId, kingdomId, "threat", 12, week));
  next = withDynasty(next, record(changeStanding(next.dynasty, { prestige: -6, legitimacy: -2 }), week, "lineage", 3, [personId], `claimRejected|${name}`));
  let outcome: ClaimOutcome = "rejected";
  if (score < 6 && random.chance(Math.min(0.75, 0.4 * rulesOf(campaign).lineage.resistance)) && !treatyBetween(next.realm, playerId, kingdomId, "vassalage")) {
    const war = declareWar(next, kingdomId, playerId, "retaliation");
    if (war.ok) { next = war.campaign; outcome = "war"; }
  }
  return { ok: true, campaign: note(next, "lineage", { weight: 3, tone: "bad", params: { event: "claimRejected", kingdom: name, name: next.dynasty.characters[personId]!.name }, link: { to: "kingdom", id: kingdomId } }), outcome };
}

/** Soutient l'héritier du pays : la maison renonce pour cette fois, et le nouveau règne s'en souvient. */
export function backLocalHeir(campaign: Campaign, openingId: string): { ok: true; campaign: Campaign } | { ok: false; refusal: ClaimRefusal } {
  const opening = campaign.lineage.openings.find(({ id }) => id === openingId);
  if (!opening) return { ok: false, refusal: { reason: "closed" } };
  const missing = missingFor(campaign.stocks, BACK_COST);
  if (missing) return { ok: false, refusal: { reason: "resources", missing } };
  const { kingdomId } = opening;
  const next = closeOpening(spend(campaign, BACK_COST, "fortune"), openingId);
  const kingdom = kingdomOf(next.realm, kingdomId);
  const realm = remember(editKingdom(next.realm, kingdomId, { stability: clamp(kingdom.stability + 8, 5, 100), crisisUntil: null }), next.realm.playerId, kingdomId, "aid", 20);
  return { ok: true, campaign: withDynasty(withRealm(next, realm), record(changeStanding(next.dynasty, { reputation: 3 }), weekOf(campaign.day), "lineage", 2, [], `backedHeir|${kingdom.name}`)) };
}

/* ---------- Confédération et intégration ---------- */

export const CONFEDERATION_COST: ResourceAmounts = { influence: 60, gold: 400 };
export const INTEGRATION_COST: ResourceAmounts = { influence: 90, gold: 800 };
export const CONFEDERATION_AGE = 3;
export const INTEGRATION_AGE = 5;
export const INTEGRATION_WEEKS = 27;
export type UnionNeedId = "bloodTie" | "alliance" | "relation" | "age" | "personal" | "years" | "acceptance" | "legitimacy" | "peace" | "free";
export interface UnionNeed { id: UnionNeedId; have: number; want: number; isMet: boolean }
const need = (id: UnionNeedId, have: number, want: number): UnionNeed => ({ id, have: Math.round(have), want, isMet: have >= want });

const isKinTo = (campaign: Campaign, kingdomId: KingdomId) => claimantsTo(campaign, kingdomId).length > 0 || campaign.lineage.marriages.some((marriage) => marriage.kingdomId === kingdomId && marriage.isRoyal && isAlive(campaign.dynasty.characters[marriage.partnerId] ?? ({ deathWeek: 0 } as Character)));

export function confederationNeeds(campaign: Campaign, kingdomId: KingdomId): readonly UnionNeed[] {
  const { realm } = campaign;
  const union = unionWith(campaign, kingdomId);
  return [
    need("free", (union === null || union.kind === "kinThrone") && !activeUnions(campaign).some(({ kind }) => kind === "confederation") ? 1 : 0, 1), need("bloodTie", isKinTo(campaign, kingdomId) || union?.kind === "kinThrone" ? 1 : 0, 1), need("alliance", treatyBetween(realm, realm.playerId, kingdomId, "alliance") ? 1 : 0, 1),
    need("relation", scoreBetween(campaign, realm.playerId, kingdomId), Math.round(45 + 10 * (rulesOf(campaign).lineage.resistance - 1))), need("age", ageRank(campaign, campaign.realm.playerId), CONFEDERATION_AGE), need("peace", areAtWar(realm, realm.playerId, kingdomId) ? 0 : 1, 1),
  ];
}
export function integrationNeeds(campaign: Campaign, union: RealmUnion): readonly UnionNeed[] {
  const { realm, dynasty, day } = campaign;
  return [
    need("personal", union.kind === "personal" ? 1 : 0, 1), need("years", weekOf(day) - union.since, 45), need("acceptance", union.acceptance, 70), need("relation", scoreBetween(campaign, realm.playerId, union.kingdomId), 50),
    need("legitimacy", reignOf(dynasty).legitimacy, 60), need("age", ageRank(campaign, campaign.realm.playerId), INTEGRATION_AGE), need("peace", openWars(realm, realm.playerId).length === 0 ? 1 : 0, 1),
  ];
}
export type UnionRefusal = { reason: "needs" | "running" | "tendedLately" | "none" } | { reason: "resources"; missing: ResourceAmounts };
type Done = { ok: true; campaign: Campaign } | { ok: false; refusal: UnionRefusal };

export function foundConfederation(campaign: Campaign, kingdomId: KingdomId): Done {
  if (!confederationNeeds(campaign, kingdomId).every(({ isMet }) => isMet)) return { ok: false, refusal: { reason: "needs" } };
  const missing = missingFor(campaign.stocks, CONFEDERATION_COST);
  if (missing) return { ok: false, refusal: { reason: "resources", missing } };
  const week = weekOf(campaign.day);
  let next = spend(campaign, CONFEDERATION_COST, "fortune");
  const kin = unionWith(next, kingdomId);
  if (kin) next = editUnion(next, kin.id, { ended: { week, how: "dissolved" } });
  const holder = kin?.holderId ?? claimantsTo(next, kingdomId)[0]?.person.id ?? next.lineage.marriages.find((marriage) => marriage.kingdomId === kingdomId)!.personId;
  return { ok: true, campaign: bindUnion(next, kingdomId, "confederation", holder, 45 + scoreBetween(next, next.realm.playerId, kingdomId) * 0.3, week) };
}

/** Prépare la réunion des deux pays sous une seule loi. Rien n'est acquis avant la fin. */
export function startIntegration(campaign: Campaign, unionId: string): Done {
  const union = activeUnions(campaign).find(({ id }) => id === unionId);
  if (!union) return { ok: false, refusal: { reason: "none" } };
  if (union.integration) return { ok: false, refusal: { reason: "running" } };
  if (!integrationNeeds(campaign, union).every(({ isMet }) => isMet)) return { ok: false, refusal: { reason: "needs" } };
  const missing = missingFor(campaign.stocks, INTEGRATION_COST);
  if (missing) return { ok: false, refusal: { reason: "resources", missing } };
  const week = weekOf(campaign.day);
  const next = editUnion(spend(campaign, INTEGRATION_COST, "fortune"), unionId, { integration: { start: week, until: week + INTEGRATION_WEEKS } });
  return { ok: true, campaign: withDynasty(next, record(next.dynasty, week, "lineage", 3, [union.holderId], `integration|${nameOfKingdom(next.realm, union.kingdomId)}`)) };
}

export type UnionCare = "visit" | "honourLaws" | "shareOffices";
export const UNION_CARES: Readonly<Record<UnionCare, { cost: ResourceAmounts; acceptance: number }>> = {
  visit: { cost: { influence: 12 }, acceptance: 6 }, honourLaws: { cost: { influence: 20 }, acceptance: 9 }, shareOffices: { cost: { influence: 10, gold: 260 }, acceptance: 10 },
};
export const UNION_CARE_IDS = Object.keys(UNION_CARES) as UnionCare[];
export const CARE_REST = WEEKS_PER_SEASON;
/** Un geste envers l'autre pays, un par saison. Chacun coûte aussi quelque chose à Memses. */
export function tendUnion(campaign: Campaign, unionId: string, care: UnionCare): Done {
  const union = activeUnions(campaign).find(({ id }) => id === unionId);
  if (!union) return { ok: false, refusal: { reason: "none" } };
  const week = weekOf(campaign.day);
  if (union.tended !== null && week - union.tended < CARE_REST) return { ok: false, refusal: { reason: "tendedLately" } };
  const { cost, acceptance } = UNION_CARES[care];
  const missing = missingFor(campaign.stocks, cost);
  if (missing) return { ok: false, refusal: { reason: "resources", missing } };
  let next = editUnion(spend(campaign, cost, "fortune"), unionId, { acceptance: clamp(union.acceptance + acceptance, 0, 100), tended: week });
  if (care === "shareOffices") for (const house of Object.values(next.families.houses)) if (house.kind === "noble" || house.kind === "political") next = { ...next, families: { ...next.families, houses: { ...next.families.houses, [house.id]: { ...next.families.houses[house.id]!, stance: clamp(house.stance - 4, -100, 100) } } } };
  if (care === "honourLaws") next = withDynasty(next, changeStanding(next.dynasty, { legitimacy: -1 }));
  return { ok: true, campaign: withRealm(next, remember(next.realm, next.realm.playerId, union.kingdomId, "aid", 5)) };
}

/* ---------- Ce que devient une union ---------- */

export type AcceptanceId = "tended" | "relation" | "legitimacy" | "culture" | "age" | "integrating" | "war" | "foreignness" | "bond" | "home";
export function acceptanceFactors(campaign: Campaign, { kingdomId, tended, integration, kind, holderId }: RealmUnion): readonly { id: AcceptanceId; points: number }[] {
  const { realm, dynasty, day } = campaign;
  const relation = scoreBetween(campaign, realm.playerId, kingdomId);
  return ([
    { id: "foreignness", points: -Math.round((kind === "personal" ? 5 : 3) * rulesOf(campaign).lineage.resistance) }, { id: "tended", points: tended !== null && weekOf(day) - tended <= 2 * WEEKS_PER_SEASON ? 2 : 0 },
    { id: "relation", points: relation >= 60 ? 3 : relation >= 30 ? 2 : relation < 0 ? -3 : 0 }, { id: "legitimacy", points: reignOf(dynasty).legitimacy >= 60 ? 1 : reignOf(dynasty).legitimacy < 35 ? -2 : 0 },
    { id: "culture", points: kingdomOf(realm, kingdomId).culture === kingdomOf(realm, realm.playerId).culture ? 1 : 0 }, { id: "age", points: ageRank(campaign, campaign.realm.playerId) >= 4 ? 1 : 0 },
    { id: "integrating", points: integration ? -3 : 0 }, { id: "war", points: openWars(realm, realm.playerId).length > 0 ? -1 : 0 },
    { id: "bond", points: kind === "kinThrone" ? Math.sign(Math.round((dynasty.characters[holderId]?.opinion ?? 0) / 25)) : 0 }, { id: "home", points: kingdomOf(realm, kingdomId).stability < 35 ? -1 : 0 },
  ] as { id: AcceptanceId; points: number }[]).filter(({ points }) => points !== 0);
}

function endUnion(campaign: Campaign, union: RealmUnion, how: UnionEnd, week: number): Campaign {
  const { kingdomId, holderId, kind } = union;
  let next = editUnion(campaign, union.id, { ended: { week, how }, integration: null });
  const name = nameOfKingdom(next.realm, kingdomId);
  const isBitter = how === "rebellion" || how === "war";
  if (kind === "kinThrone" && isBitter) {
    // Le parent couronné est chassé : un membre de l'ancienne famille reprend sa place.
    const court = next.lineage.courts[kingdomId];
    const heir = nextInLine(court, week) ?? court?.nobles[0] ?? null;
    if (heir) {
      next = withRealm(next, editKingdom(next.realm, kingdomId, { ruler: { ...heir, spouse: null }, reignStart: week, reigns: kingdomOf(next.realm, kingdomId).reigns + 1 }));
      next = withLineage(next, { thrones: { ...next.lineage.thrones, [kingdomId]: kingdomOf(next.realm, kingdomId).reigns }, courts: { ...next.lineage.courts, [kingdomId]: { ...court!, royals: court!.royals.filter(({ id }) => id !== heir.id), nobles: court!.nobles.filter(({ id }) => id !== heir.id) } } });
    }
    next = changeRepute(next, holderId, -14);
  }
  if (isBitter) {
    next = withRealm(next, aggrieve(remember(next.realm, next.realm.playerId, kingdomId, "expansion", -30), next.realm.playerId, kingdomId, "threat", 14, week));
    next = withDynasty(next, changeStanding(next.dynasty, { prestige: -12, legitimacy: -4 }));
    if (dynastyRandom(campaign.worldSeed, `break-${union.id}`).chance(Math.min(0.8, 0.45 * rulesOf(campaign).lineage.resistance))) { const war = declareWar(next, kingdomId, next.realm.playerId, "retaliation"); if (war.ok) next = war.campaign; }
  }
  if (how === "fallen") return next;
  next = withDynasty(next, record(next.dynasty, week, "lineage", 3, next.dynasty.characters[holderId] ? [holderId] : [], `unionEnd|${how}|${name}`));
  next = withRealm(next, report(next.realm, week, "unionEnded", "politics", { weight: 3, tone: isBitter ? "bad" : "plain", kingdoms: [next.realm.playerId, kingdomId], detail: how }));
  return note(next, "lineage", { weight: 3, tone: isBitter ? "bad" : how === "integrated" ? "good" : "plain", params: { event: "unionEnd", how, kingdom: name }, link: { to: "view", view: "dynasty" } });
}
export function dissolveUnion(campaign: Campaign, unionId: string): Campaign {
  const union = activeUnions(campaign).find(({ id }) => id === unionId);
  if (!union) return campaign;
  const next = endUnion(campaign, union, "dissolved", weekOf(campaign.day));
  return withDynasty(withRealm(next, remember(next.realm, next.realm.playerId, union.kingdomId, "aid", 6)), changeStanding(next.dynasty, { prestige: -8 }));
}

/** Les provinces rejoignent l'empire par le droit, avec les résistances que l'acceptation laisse. */
function integrate(campaign: Campaign, union: RealmUnion, week: number): Campaign {
  let next = endUnion(campaign, union, "integrated", week);
  const { playerId } = next.realm;
  for (const { id } of landsOf(next.realm, union.kingdomId)) {
    next = transferLand(next, id, playerId, "inherited");
    next = withRealm(next, editLand(next.realm, id, { stability: clamp(Math.round(24 + union.acceptance * 0.42 - (rulesOf(campaign).lineage.resistance - 1) * 12), 15, 80) }));
  }
  return withDynasty(next, changeStanding(next.dynasty, { prestige: 40, legitimacy: 4 }));
}

/** Chaque semaine : qui porte les deux couronnes, et ce que l'autre pays en pense. */
export function advanceUnions(campaign: Campaign, week: number): Campaign {
  let next = campaign;
  for (const { id } of activeUnions(campaign)) {
    let union = next.lineage.unions.find((candidate) => candidate.id === id)!;
    const { kingdomId, kind } = union;
    const kingdom = kingdomOf(next.realm, kingdomId);
    if (kingdom.fallenWeek !== null) { next = endUnion(next, union, "fallen", week); continue; }
    if (areAtWar(next.realm, next.realm.playerId, kingdomId)) { next = endUnion(next, union, "war", week); continue; }
    const ruler = rulerOf(next.dynasty);
    const holder = next.dynasty.characters[union.holderId];
    if (kind === "personal" && ruler.id !== union.holderId) {
      // La seconde couronne suit le sang, pas la première couronne.
      const { blood } = lifeOf(next, ruler);
      const isHeir = (blood?.kingdomId === kingdomId && !blood.renounced) || ruler.parents.includes(union.holderId);
      if (!isHeir) { next = endUnion(next, union, "succession", week); continue; }
      next = editUnion(next, id, { holderId: ruler.id, acceptance: clamp(union.acceptance - 12, 0, 100) });
    } else if (kind === "kinThrone") {
      if (union.holderId === ruler.id) {
        // Le parent couronné hérite aussi de Memses : les deux trônes n'ont plus qu'une tête, et un gouverneur local tient l'autre.
        const viceroy = nextInLine(next.lineage.courts[kingdomId], week) ?? next.lineage.courts[kingdomId]?.nobles[0] ?? kingdom.ruler!;
        next = withRealm(next, editKingdom(next.realm, kingdomId, { ruler: viceroy.id === ruler.id ? { ...viceroy, id: `viceroy-${id}` } : { ...viceroy, spouse: null } }));
        next = editUnion(next, id, { kind: "personal" });
        next = withDynasty(next, record(changeStanding(next.dynasty, { prestige: 20 }), week, "lineage", 3, [ruler.id], `union|personal|${kingdom.name}`));
      } else if (!holder || !isAlive(holder)) {
        const child = holder && childrenOf(next.dynasty, holder.id).find(isAlive);
        if (!child) { next = succeed(endUnion(next, union, "succession", week), kingdomId); continue; }
        next = withRealm(next, editKingdom(next.realm, kingdomId, { ruler: child, reignStart: week, reigns: kingdom.reigns + 1 }));
        next = withLineage(editUnion(next, id, { holderId: child.id, acceptance: clamp(union.acceptance + 6, 0, 100) }), { thrones: { ...next.lineage.thrones, [kingdomId]: kingdom.reigns + 1 } });
      } else if (kingdom.ruler?.id !== holder.id) { next = endUnion(next, union, "succession", week); continue; } else if (kingdom.ruler !== holder) next = withRealm(next, editKingdom(next.realm, kingdomId, { ruler: holder }));
    } else if (kind === "confederation" && !treatyBetween(next.realm, next.realm.playerId, kingdomId, "alliance")) { next = endUnion(next, union, "dissolved", week); continue; }
    union = next.lineage.unions.find((candidate) => candidate.id === id)!;
    if (union.integration && week >= union.integration.until) { next = integrate(next, union, week); continue; }
    if (week % WEEKS_PER_SEASON !== 0) continue;
    const acceptance = clamp(union.acceptance + acceptanceFactors(next, union).reduce((sum, { points }) => sum + points, 0), 0, 100);
    next = editUnion(next, id, { acceptance });
    if (acceptance <= 0) next = endUnion(next, { ...union, acceptance }, "rebellion", week);
    else if (union.integration && acceptance < 40) next = note(editUnion(next, id, { integration: null }), "lineage", { weight: 3, tone: "bad", params: { event: "integrationStopped", kingdom: kingdom.name }, link: { to: "view", view: "dynasty" } });
  }
  return next;
}

/** Ce que deux couronnes liées s'apportent : marchés ouverts, conseils partagés, savants qui voyagent. */
export function unionBoons(campaign: Pick<Campaign, "lineage">): readonly Boons[] {
  return activeUnions(campaign).map(({ kind, acceptance }) => {
    const share = 0.4 + acceptance / 100;
    return kind === "personal" ? { tradeIncome: Math.round(8 * share), research: Math.round(3 * share), diplomacy: 2 } : kind === "confederation" ? { tradeIncome: Math.round(6 * share), research: Math.round(5 * share), diplomacy: 3 } : { diplomacy: 3, culture: Math.round(3 * share) };
  });
}

