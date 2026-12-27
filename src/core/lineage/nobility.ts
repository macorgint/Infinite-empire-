import { WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import { editCharacter, record, withDynasty } from "@/core/dynasty/edit";
import { dynastyRandom } from "@/core/dynasty/generation";
import { everyone, isAlive, reignOf } from "@/core/dynasty/query";
import { changeStanding } from "@/core/dynasty/standing";
import { isAdult } from "@/core/dynasty/time";
import { missingFor, spend } from "@/core/economy/inventory";
import { dutyOf } from "@/core/empire/duties";
import { changeFeud, changeStance, editHouse, greatHouses, houseOfPerson, livingMembers, recordHouse } from "@/core/families/houses";
import { note } from "@/core/journal";
import { editLand, withRealm } from "@/core/realm/edit";
import { isPlayerSeat, landOf, landsOf } from "@/core/realm/query";
import type { Campaign, Character, CharacterId, House, HouseId, HouseRank, ProvinceId, ResourceAmounts } from "@/core/types";
import { lifeOf } from "./life";

/*
 * Le destin des maisons. Elles tiennent des terres, montent, déclinent, et quelques-unes disparaissent. Leur nombre
 * reste borné : une maison n'apparaît que si quelqu'un l'a méritée et s'il reste une place à la cour.
 */

export const MAX_HOUSES = 9;
export const MIN_HOUSES = 5;
export const HOLDING_COST: ResourceAmounts = { influence: 15 };
/** Une province mal intégrée ne se confie pas. */
export const HOLDING_INTEGRATION = 40;

export const scoreOfHouse = ({ prestige, influence, holdings }: House): number => Math.round(prestige + influence * 0.8 + (holdings?.length ?? 0) * 10);
export const rankOfHouse = (house: House): HouseRank => { const score = scoreOfHouse(house); return score >= 95 ? "princely" : score >= 62 ? "great" : score >= 34 ? "titled" : "gentle"; };
export const holderOf = ({ families }: Pick<Campaign, "families">, landId: ProvinceId): House | null => greatHouses(families).find(({ holdings }) => holdings?.some((holding) => holding.landId === landId)) ?? null;

export type HoldingRefusal = { reason: "notOurs" | "seat" | "taken" | "unsettled" } | { reason: "resources"; missing: ResourceAmounts };
export function checkHolding(campaign: Campaign, houseId: HouseId, landId: ProvinceId): HoldingRefusal | null {
  const { realm, stocks, families } = campaign;
  const land = realm.lands[landId];
  if (!land || land.ownerId !== realm.playerId || !families.houses[houseId]) return { reason: "notOurs" };
  if (isPlayerSeat(campaign, landId)) return { reason: "seat" };
  if (holderOf(campaign, landId)) return { reason: "taken" };
  if (land.integration < HOLDING_INTEGRATION || land.revoltSince !== null || land.occupierId !== null) return { reason: "unsettled" };
  const missing = missingFor(stocks, HOLDING_COST);
  return missing && { reason: "resources", missing };
}
export const grantableLands = (campaign: Campaign, houseId: HouseId) => landsOf(campaign.realm, campaign.realm.playerId).filter(({ id }) => { const refusal = checkHolding(campaign, houseId, id); return refusal === null || refusal.reason === "resources"; });

/** Confie une province à une maison : elle s'y attache, et les maisons rivales s'en souviennent. */
export function grantHolding(campaign: Campaign, houseId: HouseId, landId: ProvinceId): { ok: true; campaign: Campaign } | { ok: false; refusal: HoldingRefusal } {
  const refusal = checkHolding(campaign, houseId, landId);
  if (refusal) return { ok: false, refusal };
  const week = weekOf(campaign.day);
  const paid = spend(campaign, HOLDING_COST, "fortune");
  const house = paid.families.houses[houseId]!;
  const { name } = landOf(paid.realm, landId);
  let families = editHouse(changeStance(paid.families, houseId, 14), houseId, { holdings: [...(house.holdings ?? []), { landId, since: week }], prestige: house.prestige + 5 });
  families = recordHouse(families, houseId, { week, kind: "landed", who: null, detail: name });
  for (const other of greatHouses(families)) if (other.id !== houseId && (other.relations[houseId] ?? 0) < 0) families = changeFeud(changeStance(families, other.id, -3), other.id, houseId, -5);
  return { ok: true, campaign: withDynasty({ ...paid, families }, record(paid.dynasty, week, "lineage", 2, [house.headId], `holding|${house.name}|${name}`, { landId, houseId })) };
}
export function revokeHolding(campaign: Campaign, houseId: HouseId, landId: ProvinceId): Campaign {
  const house = campaign.families.houses[houseId];
  if (!house?.holdings?.some((holding) => holding.landId === landId)) return campaign;
  const week = weekOf(campaign.day);
  const name = campaign.realm.lands[landId]?.name ?? "";
  let families = editHouse(changeStance(campaign.families, houseId, -26), houseId, { holdings: house.holdings.filter((holding) => holding.landId !== landId), prestige: Math.max(0, house.prestige - 6) });
  families = recordHouse(families, houseId, { week, kind: "landless", who: null, detail: name });
  return withDynasty({ ...campaign, families }, record(changeStanding(campaign.dynasty, { legitimacy: -2, reputation: -2 }), week, "lineage", 2, [house.headId], `revoked|${house.name}|${name}`, { landId, houseId }));
}

/* ---------- Une maison naît, une autre s'éteint ---------- */

/** Personne sans maison qui a servi le trône assez haut pour fonder la sienne. */
export function founderFor(campaign: Campaign, week: number): Character | null {
  if (greatHouses(campaign.families).length >= MAX_HOUSES) return null;
  const { dynasty } = campaign;
  return everyone(dynasty).filter((person) => isAlive(person) && !person.royal && isAdult(person, week) && person.homeland === null && !houseOfPerson(campaign, person.id) && person.opinion > -10 && ["office", "commander", "governor"].includes(dutyOf(campaign, person.id) ?? ""))
    .toSorted((a, b) => b.opinion + b.attributes.charisma * 4 - (a.opinion + a.attributes.charisma * 4) || a.id.localeCompare(b.id))[0] ?? null;
}

export function raiseHouse(campaign: Campaign, founderId: CharacterId): Campaign {
  const founder = campaign.dynasty.characters[founderId];
  if (!founder || !isAlive(founder) || houseOfPerson(campaign, founderId) || greatHouses(campaign.families).length >= MAX_HOUSES) return campaign;
  const week = weekOf(campaign.day);
  const id = `house-${campaign.families.nextId}r`;
  const partner = founder.spouse ? campaign.dynasty.characters[founder.spouse] : undefined;
  const members = [founderId, ...(partner && isAlive(partner) && !partner.royal && !houseOfPerson(campaign, partner.id) ? [partner.id] : []), ...everyone(campaign.dynasty).filter((person) => person.parents.includes(founderId) && !person.royal && !houseOfPerson(campaign, person.id)).map((person) => person.id)];
  const { family } = lifeOf(campaign, founder);
  const name = Object.values(campaign.families.houses).some((house) => house.name === family) ? `${family}-${founder.name}` : family;
  const house: House = {
    id, kind: "rising", name, founderId, headId: founderId, members, prestige: 12, influence: 14, wealth: 180, stance: 34, relations: {}, wish: null, records: [{ week, kind: "founded", who: founder.name, detail: null }], holdings: [], ended: null,
  };
  let families = { ...campaign.families, nextId: campaign.families.nextId + 1, houses: { ...campaign.families.houses, [id]: house } };
  // Les vieilles familles regardent de haut la nouvelle venue.
  for (const other of greatHouses(families)) if (other.id !== id) families = changeFeud(other.kind === "noble" ? changeStance(families, other.id, -4) : families, other.id, id, other.kind === "noble" ? -18 : other.kind === "rising" ? 6 : -4);
  const dynasty = record(editCharacter(campaign.dynasty, founderId, { opinion: Math.min(100, founder.opinion + 20) }), week, "lineage", 2, [founderId], `houseRisen|${name}`, { houseId: id });
  return note(withDynasty({ ...campaign, families }, dynasty), "lineage", { weight: 2, tone: "good", params: { event: "houseRisen", house: name, name: founder.name }, link: { to: "view", view: "families" } });
}

export const isFailing = (house: House): boolean => house.prestige < 11 && house.influence < 13;
/** Une maison perd son rang. Ses membres restent ; ses terres reviennent au trône et son histoire est gardée. */
export function endHouse(campaign: Campaign, id: HouseId): Campaign {
  const house = campaign.families.houses[id];
  if (!house || house.kind === "royal" || house.ended || greatHouses(campaign.families).length <= MIN_HOUSES) return campaign;
  const week = weekOf(campaign.day);
  const families = recordHouse(editHouse(campaign.families, id, { ended: week, holdings: [], wish: null, influence: 0 }), id, { week, kind: "fallen", who: null, detail: null });
  const next = { ...campaign, families: { ...families, plots: families.plots.filter(({ houseId }) => houseId !== id), proposals: families.proposals.filter(({ houseId }) => houseId !== id), matters: families.matters.filter(({ houses }) => !houses.includes(id)) } };
  const dynasty = record(next.dynasty, week, "lineage", 2, [house.headId], `houseFallen|${house.name}`, { houseId: id });
  return note(withDynasty(next, dynasty), "lineage", { weight: 2, params: { event: "houseFallen", house: house.name }, link: { to: "view", view: "families" } });
}

/** Une saison pour les terres et le rang : une maison attachée tient sa province, une maison hostile la travaille contre le trône. */
export function tendHouses(campaign: Campaign, week: number): Campaign {
  let next = campaign;
  for (const { id } of greatHouses(campaign.families)) {
    const house = next.families.houses[id]!;
    const held = (house.holdings ?? []).filter(({ landId }) => next.realm.lands[landId]?.ownerId === next.realm.playerId);
    if (held.length !== (house.holdings?.length ?? 0)) next = { ...next, families: recordHouse(editHouse(next.families, id, { holdings: held }), id, { week, kind: "landless", who: null, detail: null }) };
    for (const { landId } of held) {
      const land = next.realm.lands[landId]!;
      next = withRealm(next, editLand(next.realm, landId, { stability: Math.max(0, Math.min(100, land.stability + (house.stance >= 0 ? 1.5 : -2.5))) }));
    }
    if (held.length > 0) { const current = next.families.houses[id]!; next = { ...next, families: editHouse(next.families, id, { influence: Math.min(100, Math.round((current.influence + held.length * 0.9) * 10) / 10), wealth: current.wealth + held.length * 9, prestige: Math.round((current.prestige + held.length * 0.4) * 10) / 10 }) }; }
    // Une maison montante qui a fait ses preuves entre dans la noblesse.
    const grown = next.families.houses[id]!;
    if (grown.kind === "rising" && grown.prestige >= 38) {
      next = { ...next, families: recordHouse(editHouse(next.families, id, { kind: "noble" }), id, { week, kind: "risen", who: null, detail: null }) };
      next = withDynasty(next, record(next.dynasty, week, "lineage", 2, [grown.headId], `houseEnnobled|${grown.name}`, { houseId: id }));
    }
    // Sans charge ni prestige, une maison s'use ; l'âge et la fortune ne suffisent pas à la porter.
    const isIdle = livingMembers(next, next.families.houses[id]!).every((person) => dutyOf(next, person.id) === null) && held.length === 0;
    if (isIdle && dynastyRandom(next.worldSeed, `idle-${id}-${week}`).chance(0.5)) { const idle = next.families.houses[id]!; next = { ...next, families: editHouse(next.families, id, { prestige: Math.max(4, Math.round((idle.prestige - 0.8) * 10) / 10) }) }; }
  }
  return next;
}
export const isLateReign = (campaign: Campaign): boolean => weekOf(campaign.day) - reignOf(campaign.dynasty).startWeek > 4 * WEEKS_PER_SEASON;
