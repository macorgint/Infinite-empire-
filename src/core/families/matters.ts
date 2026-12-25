import { WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import { ATTRIBUTES } from "@/core/dynasty/attributes";
import { dynastyRandom } from "@/core/dynasty/generation";
import { everyone, isAlive, isRelative, reignOf, rulerOf, siblingsOf } from "@/core/dynasty/query";
import { changeOpinion } from "@/core/dynasty/relationships";
import { changeStanding } from "@/core/dynasty/standing";
import { ageAt, isAdult } from "@/core/dynasty/time";
import { affinity } from "@/core/dynasty/traits";
import { missingFor, receive, spend } from "@/core/economy/inventory";
import { note } from "@/core/journal";
import { borderLands, kingdomOf, landsOf } from "@/core/realm/query";
import { editLand } from "@/core/realm/edit";
import { remember } from "@/core/realm/relations";
import type { Campaign, Character, CharacterId, FamilyMatter, KingdomId, MatterKind, MatterOutcome, ProvinceId, ResourceAmounts } from "@/core/types";
import { bondBetween, rememberBond } from "./bonds";
import { foreignClaims, rivalsOf } from "./claims";
import { EDUCATION_PATHS, PATHS, educate } from "./education";
import { changeFeud, changeStance, greatHouses, livingMembers, recordHouse } from "./houses";
import { isCloseKin } from "./kin";
import { wed } from "./matches";
import { availableMentors } from "./mentors";

export const MAX_MATTERS = 2;
const MATTER_WEEKS = 9;
/** Fortune à partir de laquelle une maison marchande inquiète la cour. */
export const RICH_HOUSE = 1_100;
const MATTER_REST = 5 * WEEKS_PER_SEASON;

/**
 * Affaires de famille. Chacune part d'une situation vraie et laisse plusieurs réponses, dont aucune
 * n'est toujours la meilleure. La dernière est celle du silence, si le trône laisse passer le délai.
 */
export const MATTER_CHOICES: Readonly<Record<MatterKind, readonly (MatterOutcome & { id: string })[]>> = {
  siblingRivalry: [
    { id: "reconcile", cost: { influence: 10 }, bond: { reason: "reconciled", points: 26 }, legitimacy: 1 },
    { id: "favourFirst", bond: { reason: "rivalry", points: -14 }, opinions: { first: 16, second: -18 } },
    { id: "separate", cost: { gold: 120 }, bond: { reason: "reconciled", points: 8 }, opinions: { first: -5, second: -5 } },
    { id: "ignore", bond: { reason: "rivalry", points: -16 }, legitimacy: -2 },
  ],
  coldMarriage: [
    { id: "counsel", cost: { influence: 8 }, bond: { reason: "reconciled", points: 22 } },
    { id: "duty", bond: { reason: "reconciled", points: 6 }, opinions: { first: -8, second: -8 }, legitimacy: 1 },
    { id: "ignore", bond: { reason: "quarrel", points: -12 }, reputation: -2 },
  ],
  giftedChild: [
    { id: "tutor", cost: { gold: 160, influence: 6 }, act: "tutor", opinions: { child: 12 } },
    { id: "modest", opinions: { child: 3 }, reputation: 2 },
    { id: "ignore", opinions: { child: -6 } },
  ],
  unsuitableLove: [
    { id: "bless", act: "wed", opinions: { person: 24 }, prestige: -4 },
    { id: "forbid", bond: { reason: "romance", points: 10 }, opinions: { person: -26 }, legitimacy: 2, stances: [-6] },
    { id: "distract", cost: { gold: 180 }, bond: { reason: "slight", points: -12 }, opinions: { person: -6 } },
    { id: "ignore", bond: { reason: "romance", points: 16 }, reputation: -3 },
  ],
  houseFeud: [
    { id: "mediate", cost: { influence: 16 }, peace: 34, stances: [3, 3], reputation: 2 },
    { id: "sideFirst", stances: [14, -18], peace: -6 },
    { id: "sideSecond", stances: [-18, 14], peace: -6 },
    { id: "ignore", stances: [-4, -4], peace: -10, legitimacy: -1 },
  ],
  privilegeRequest: [
    { id: "grant", cost: { gold: 200 }, stances: [18], legitimacy: -2 },
    { id: "bargain", cost: { influence: 10 }, stances: [6], gain: { gold: 120 } },
    { id: "refuse", stances: [-12], legitimacy: 2 },
    { id: "ignore", stances: [-9] },
  ],
  merchantPower: [
    { id: "partner", gain: { gold: 420 }, stances: [12, -14], legitimacy: -2 },
    { id: "tax", gain: { gold: 260 }, stances: [-18, 8], legitimacy: 2 },
    { id: "balance", cost: { influence: 18 }, stances: [-4, 10], peace: 14 },
    { id: "ignore", stances: [4, -12], peace: -14, legitimacy: -2 },
  ],
  elderCounsel: [
    { id: "listen", opinions: { elder: 14 }, gain: { influence: 10 } },
    { id: "honour", cost: { gold: 80 }, opinions: { elder: 18 }, prestige: 5 },
    { id: "ignore", opinions: { elder: -8 } },
  ],
  disputedThrone: [
    { id: "treat", cost: { influence: 20, gold: 150 }, opinions: { rival: 26 }, legitimacy: 3 },
    { id: "oath", opinions: { rival: -10 }, legitimacy: 6, reputation: -3 },
    { id: "exile", cost: { influence: 12 }, opinions: { rival: -34 }, legitimacy: 4, reputation: -5 },
    { id: "ignore", legitimacy: -7 },
  ],
  foreignClaim: [
    { id: "press", cost: { influence: 24 }, act: "claimLand", relation: -16, prestige: 6, opinions: { claimant: 10 } },
    { id: "trade", gain: { gold: 260, influence: 8 }, relation: 5, opinions: { claimant: -8 } },
    { id: "renounce", relation: 12, prestige: -4, opinions: { claimant: -14 } },
    { id: "ignore", relation: -2 },
  ],
};

type Draft = Pick<FamilyMatter, "cast"> & Partial<Pick<FamilyMatter, "houses" | "kingdomId">>;

/** Cherche la situation, dans la famille telle qu'elle est aujourd'hui. */
const FINDERS: Readonly<Record<MatterKind, (campaign: Campaign, week: number) => Draft | null>> = {
  siblingRivalry: (campaign, week) => {
    const { dynasty } = campaign;
    const ruler = rulerOf(dynasty).id;
    const young = everyone(dynasty).filter((person) => person.royal && isAlive(person) && person.id !== ruler && ageAt(person, week) >= 8);
    for (const first of young) for (const second of siblingsOf(dynasty, first)) if (first.id < second.id && young.includes(second) && bondBetween(campaign, first.id, second.id).value <= -12) return { cast: { first: first.id, second: second.id } };
    return null;
  },
  coldMarriage: (campaign) => {
    const { dynasty } = campaign;
    const person = everyone(dynasty).find(({ id, royal, spouse, deathWeek }) => royal && deathWeek === null && spouse !== null && id !== rulerOf(dynasty).id && spouse !== rulerOf(dynasty).id && isAlive(dynasty.characters[spouse]!) && bondBetween(campaign, id, spouse).value <= -4);
    return person ? { cast: { first: person.id, second: person.spouse! } } : null;
  },
  giftedChild: ({ dynasty, families }, week) => {
    const child = everyone(dynasty).find((person) => person.royal && isAlive(person) && ageAt(person, week) >= 5 && ageAt(person, week) <= 13 && !families.education[person.id] && ATTRIBUTES.some((id) => person.aptitudes[id] >= 6.6));
    return child ? { cast: { child: child.id } } : null;
  },
  unsuitableLove: (campaign, week) => {
    const { dynasty, families } = campaign;
    for (const person of everyone(dynasty)) {
      if (!person.royal || !isAlive(person) || person.spouse || person.id === rulerOf(dynasty).id || ageAt(person, week) < 17 || ageAt(person, week) > 32 || families.proposals.some(({ personId }) => personId === person.id)) continue;
      for (const house of greatHouses(families)) {
        if (house.stance > 12) continue;
        const lover = livingMembers(campaign, house).find((other) => !other.spouse && !other.royal && other.gender !== person.gender && isAdult(other, week) && Math.abs(ageAt(other, week) - ageAt(person, week)) <= 9 && affinity(person.traits, other.traits) >= 8 && !isCloseKin(dynasty, person, other));
        if (lover) return { cast: { person: person.id, lover: lover.id }, houses: [house.id] };
      }
    }
    return null;
  },
  houseFeud: ({ families }) => {
    for (const house of greatHouses(families)) for (const [other, value] of Object.entries(house.relations)) if (house.id < other && value <= -38) return { cast: { first: house.headId, second: families.houses[other]!.headId }, houses: [house.id, other] };
    return null;
  },
  privilegeRequest: ({ families, dynasty }) => {
    const house = greatHouses(families).find(({ influence, stance, headId }) => influence >= 34 && stance > -30 && stance < 40 && dynasty.characters[headId]?.deathWeek === null);
    return house ? { cast: { head: house.headId }, houses: [house.id] } : null;
  },
  // Une fortune faite sur les routes finit par peser plus que les titres : la maison la moins amie s'en plaint.
  merchantPower: ({ families, dynasty }) => {
    const rich = greatHouses(families).find(({ kind, wealth, headId }) => kind === "merchant" && wealth >= RICH_HOUSE && dynasty.characters[headId]?.deathWeek === null);
    const rival = rich && greatHouses(families).filter(({ id, kind }) => id !== rich.id && kind !== "merchant").toSorted((a, b) => (rich.relations[a.id] ?? 0) - (rich.relations[b.id] ?? 0) || a.id.localeCompare(b.id))[0];
    return rich && rival && dynasty.characters[rival.headId]?.deathWeek === null ? { cast: { merchant: rich.headId, rival: rival.headId }, houses: [rich.id, rival.id] } : null;
  },
  elderCounsel: ({ dynasty }, week) => {
    const elder = everyone(dynasty).find((person) => isAlive(person) && person.id !== rulerOf(dynasty).id && ageAt(person, week) >= 60 && person.opinion > -10 && isRelative(dynasty, person));
    return elder ? { cast: { elder: elder.id } } : null;
  },
  disputedThrone: (campaign) => {
    const { dynasty, families } = campaign;
    if (dynasty.reigns.length <= families.reignsSeen) return null;
    const [rival] = rivalsOf(campaign);
    return rival ? { cast: { rival: rival.id } } : null;
  },
  foreignClaim: (campaign, week) => {
    const { dynasty, families, realm } = campaign;
    for (const person of everyone(dynasty)) {
      if (!person.royal || !isAlive(person) || !isAdult(person, week)) continue;
      const kingdomId = foreignClaims(campaign, person).find((id) => (families.thrones[id] ?? kingdomOf(realm, id).reigns) < kingdomOf(realm, id).reigns);
      if (kingdomId) return { cast: { claimant: person.id }, kingdomId };
    }
    return null;
  },
};
const ORDER: readonly MatterKind[] = ["disputedThrone", "foreignClaim", "siblingRivalry", "houseFeud", "coldMarriage", "unsuitableLove", "giftedChild", "merchantPower", "privilegeRequest", "elderCounsel"];
const RARITY: Readonly<Partial<Record<MatterKind, number>>> = { giftedChild: 0.25, privilegeRequest: 0.08, merchantPower: 0.15, elderCounsel: 0.06, unsuitableLove: 0.12, siblingRivalry: 0.3, coldMarriage: 0.2, houseFeud: 0.2 };

const headline = (campaign: Campaign, { cast, houses, kingdomId }: Draft): Record<string, string> => ({
  ...Object.fromEntries(Object.entries(cast).map(([role, id]) => [role, campaign.dynasty.characters[id]?.name ?? ""])),
  ...Object.fromEntries((houses ?? []).map((id, index) => [`house${index + 1}`, campaign.families.houses[id]?.name ?? ""])), ...(kingdomId ? { kingdom: kingdomOf(campaign.realm, kingdomId).name } : {}),
});
export const matterNames = headline;

/** Ouvre au plus une affaire par semaine. Une même sorte d'affaire se repose cinq saisons. */
function openMatter(campaign: Campaign, week: number): Campaign {
  const { families, worldSeed } = campaign;
  if (families.matters.length >= MAX_MATTERS) return campaign;
  for (const kind of ORDER) {
    const last = families.matterLog[kind];
    if ((last !== undefined && kind !== "disputedThrone" && week - last < MATTER_REST) || families.matters.some((matter) => matter.kind === kind)) continue;
    if (RARITY[kind] !== undefined && !dynastyRandom(worldSeed, `matter-${kind}-${week}`).chance(RARITY[kind]!)) continue;
    const draft = FINDERS[kind](campaign, week);
    if (!draft) continue;
    const matter: FamilyMatter = { id: `matter-${families.nextId}`, kind, week, until: week + MATTER_WEEKS, houses: [], kingdomId: null, ...draft };
    const next = { ...campaign, families: { ...families, nextId: families.nextId + 1, matters: [...families.matters, matter], matterLog: { ...families.matterLog, [kind]: week } } };
    return note(next, "bondChanged", { weight: 2, params: { matter: kind, choice: "", ...headline(campaign, draft) }, link: { to: "view", view: "families" } });
  }
  return campaign;
}

/** Terre d'un royaume étranger la plus proche des nôtres : c'est là qu'une prétention se fait valoir. */
function landToClaim({ realm }: Campaign, kingdomId: KingdomId): ProvinceId | null {
  const near = borderLands(realm, realm.playerId).find(({ ownerId }) => ownerId === kingdomId) ?? landsOf(realm, kingdomId).find(({ id }) => id !== kingdomOf(realm, kingdomId).capitalId);
  return near?.id ?? null;
}

export type MatterRefusal = { reason: "settled" } | { reason: "resources"; missing: ResourceAmounts };

export function answerMatter(campaign: Campaign, id: string, choiceId: string): { ok: true; campaign: Campaign } | { ok: false; refusal: MatterRefusal } {
  const matter = campaign.families.matters.find((candidate) => candidate.id === id);
  const choice = matter && MATTER_CHOICES[matter.kind].find((candidate) => candidate.id === choiceId);
  if (!matter || !choice) return { ok: false, refusal: { reason: "settled" } };
  const missing = choice.cost ? missingFor(campaign.stocks, choice.cost) : null;
  if (missing) return { ok: false, refusal: { reason: "resources", missing } };
  return { ok: true, campaign: applyChoice(campaign, matter, choice) };
}

function applyChoice(campaign: Campaign, matter: FamilyMatter, choice: MatterOutcome & { id: string }): Campaign {
  const { cast, houses, kingdomId, id, kind } = matter;
  const week = weekOf(campaign.day);
  let next: Campaign = choice.cost ? spend(campaign, choice.cost, "fortune") : campaign;
  if (choice.gain) next = receive(next, choice.gain, "fortune");
  next = { ...next, families: { ...next.families, matters: next.families.matters.filter((other) => other.id !== id) } };
  const [first, second] = Object.values(cast);
  if (choice.bond && first && second) next = rememberBond(next, first, second, choice.bond.reason, choice.bond.points);
  let dynasty = changeStanding(next.dynasty, { legitimacy: choice.legitimacy, prestige: choice.prestige, reputation: choice.reputation });
  for (const [role, points] of Object.entries(choice.opinions ?? {})) if (cast[role] && dynasty.characters[cast[role]]) dynasty = changeOpinion(dynasty, cast[role], points);
  let { families, realm } = next;
  (choice.stances ?? []).forEach((points, index) => houses[index] && (families = changeStance(families, houses[index]!, points)));
  if (choice.peace && houses[0] && houses[1]) {
    families = changeFeud(families, houses[0], houses[1], choice.peace);
    for (const [house, other] of [[houses[0], houses[1]], [houses[1], houses[0]]] as const) families = recordHouse(families, house, { week, kind: choice.peace > 0 ? "peace" : "feud", who: null, detail: families.houses[other]!.name });
  }
  if (choice.relation && kingdomId) realm = remember(realm, realm.playerId, kingdomId, "event", choice.relation);
  next = { ...next, dynasty, families, realm };
  if (choice.act === "wed" && cast.person && cast.lover) {
    const [person, lover] = [dynasty.characters[cast.person], dynasty.characters[cast.lover]];
    if (person && lover && isAlive(person) && isAlive(lover) && !person.spouse && !lover.spouse) next = wed(rememberBond(next, person.id, lover.id, "romance", 24), { personId: person.id, partner: lover, houseId: houses[0] ?? null, kingdomId: null });
  }
  if (choice.act === "tutor" && cast.child) next = giveTutor(next, cast.child);
  if (choice.act === "claimLand" && kingdomId) {
    const land = landToClaim(next, kingdomId);
    if (land && !next.realm.lands[land]!.claims.includes(next.realm.playerId)) next = { ...next, realm: editLand(next.realm, land, { claims: [...next.realm.lands[land]!.claims, next.realm.playerId] }) };
  }
  return note(next, "bondChanged", { weight: 1, params: { matter: kind, choice: choice.id, ...headline(campaign, matter) }, link: { to: "view", view: "families" } });
}

/** Un maître de renom : la meilleure voie de l'enfant, le meilleur professeur libre, et une avance sur les autres. */
function giveTutor(campaign: Campaign, id: CharacterId): Campaign {
  const child: Character = campaign.dynasty.characters[id]!;
  const path = EDUCATION_PATHS.reduce((best, candidate) => (child.aptitudes[PATHS[candidate].main] > child.aptitudes[PATHS[best].main] ? candidate : best));
  const [mentor] = availableMentors(campaign, id).toSorted((a, b) => b.attributes[PATHS[path].main] - a.attributes[PATHS[path].main]);
  const taught = educate(campaign, id, path, mentor?.id ?? null);
  if (!taught.ok) return campaign;
  const { families } = taught.campaign;
  return { ...taught.campaign, families: { ...families, education: { ...families.education, [id]: { ...families.education[id]!, quality: families.education[id]!.quality + 15 } } } };
}

export function advanceMatters(campaign: Campaign): Campaign {
  const week = weekOf(campaign.day);
  let next = campaign;
  for (const matter of campaign.families.matters) {
    const isMoot = Object.values(matter.cast).some((id) => !next.dynasty.characters[id] || !isAlive(next.dynasty.characters[id]!) || (matter.kind === "disputedThrone" && reignOf(next.dynasty).rulerId === id)) || (matter.kingdomId !== null && next.realm.kingdoms[matter.kingdomId]?.fallenWeek !== null);
    if (isMoot) next = { ...next, families: { ...next.families, matters: next.families.matters.filter(({ id }) => id !== matter.id) } };
    else if (week >= matter.until) next = applyChoice(next, matter, MATTER_CHOICES[matter.kind].at(-1)!);
  }
  next = openMatter(next, week);
  const { dynasty, realm, families } = next;
  const thrones = Object.fromEntries(Object.values(realm.kingdoms).filter(({ id }) => id !== realm.playerId).map(({ id, reigns }) => [id, reigns] as const));
  return { ...next, families: { ...families, reignsSeen: dynasty.reigns.length, thrones } };
}
