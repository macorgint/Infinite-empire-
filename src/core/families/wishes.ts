import { WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import { dynastyRandom } from "@/core/dynasty/generation";
import { COURT_ROLES, everyone, isAlive, roleOf } from "@/core/dynasty/query";
import { isAdult } from "@/core/dynasty/time";
import { note } from "@/core/journal";
import { knownMarkets } from "@/core/trade/markets";
import type { Campaign, House, HouseKind, WishId } from "@/core/types";
import { changeStance, editHouse, greatHouses, livingMembers, recordHouse } from "./houses";

export const WISH_WEEKS = 3 * WEEKS_PER_SEASON;
export const WISH_MET = 14;
export const WISH_LOST = 8;

/** Vrai dès que la partie elle-même exauce le souhait. */
export function isWishMet(campaign: Campaign, house: House, id: WishId, since: number): boolean {
  const { dynasty, realm, exploration, research, trade } = campaign;
  const members = livingMembers(campaign, house);
  const has = (test: (id: string) => boolean) => members.some((person) => test(person.id));
  switch (id) {
    case "courtSeat": return has((person) => roleOf(dynasty, person) !== null);
    case "union": return members.some(({ spouse }) => spouse !== null && dynasty.characters[spouse]?.royal === true);
    case "governorship": return has((person) => Object.values(realm.lands).some(({ ownerId, governorId }) => ownerId === realm.playerId && governorId === person));
    case "command": return has((person) => Object.values(realm.armies).some(({ kingdomId, commanderId }) => kingdomId === realm.playerId && commanderId === person));
    case "scholar": return has((person) => research.team.includes(person));
    case "journey": return exploration.expeditions.some(({ leaderId, start }) => weekOf(start) >= since && members.some((person) => person.id === leaderId));
    case "caravan": return has((person) => trade.routes.some(({ merchantId }) => merchantId === person));
  }
}

/** Un souhait n'est formé que si le trône peut l'exaucer aujourd'hui. */
function isPossible(campaign: Campaign, id: WishId): boolean {
  const { dynasty, realm, day } = campaign;
  switch (id) {
    case "courtSeat": return COURT_ROLES.some((role) => dynasty.court[role] === null);
    case "union": return everyone(dynasty).some((person) => person.royal && isAlive(person) && !person.spouse && isAdult(person, weekOf(day)));
    case "governorship": return Object.values(realm.lands).some(({ ownerId, governorId, id: land }) => ownerId === realm.playerId && !governorId && land !== campaign.capital.provinceId);
    case "command": return Object.values(realm.armies).some(({ kingdomId, commanderId }) => kingdomId === realm.playerId && !commanderId);
    case "scholar": case "journey": return true;
    case "caravan": return knownMarkets(campaign).length > 0;
  }
}

const TASTES: Readonly<Record<Exclude<HouseKind, "royal">, readonly WishId[]>> = {
  noble: ["union", "governorship", "courtSeat"], political: ["courtSeat", "governorship", "union"], merchant: ["caravan", "journey", "union"], military: ["command", "governorship", "journey"], religious: ["courtSeat", "scholar", "union"], provincial: ["governorship", "union", "command"], scholarly: ["scholar", "journey", "courtSeat"], rising: ["courtSeat", "command", "caravan"],
};

export function advanceWishes(campaign: Campaign): Campaign {
  const week = weekOf(campaign.day);
  let next = campaign;
  for (const house of greatHouses(campaign.families)) {
    const { wish, id, name } = house;
    const link = { to: "view", view: "families" } as const;
    if (wish && isWishMet(next, house, wish.id, wish.since)) {
      let families = editHouse(changeStance(next.families, id, WISH_MET), id, { wish: null, prestige: house.prestige + 4, influence: Math.min(100, house.influence + 3) });
      families = recordHouse(families, id, { week, kind: "wishMet", who: null, detail: wish.id });
      next = note({ ...next, families }, "familyWishMet", { weight: 2, tone: "good", params: { house: name, wish: wish.id }, link });
    } else if (wish && week >= wish.until) {
      const families = recordHouse(editHouse(changeStance(next.families, id, -WISH_LOST), id, { wish: null }), id, { week, kind: "wishLost", who: null, detail: wish.id });
      next = note({ ...next, families }, "familyWishLost", { weight: 2, tone: "bad", params: { house: name, wish: wish.id }, link });
    } else if (!wish && week % WEEKS_PER_SEASON === 0) {
      const random = dynastyRandom(campaign.worldSeed, `wish-${id}-${week}`);
      const last = house.records.findLast(({ kind }) => kind === "wishMet" || kind === "wishLost");
      if ((last && week - last.week < 2 * WEEKS_PER_SEASON) || !random.chance(0.35)) continue;
      const options = TASTES[house.kind as Exclude<HouseKind, "royal">].filter((option) => option !== last?.detail && isPossible(next, option) && !isWishMet(next, house, option, week));
      if (options.length === 0) continue;
      const chosen = random.pick(options);
      next = note({ ...next, families: editHouse(next.families, id, { wish: { id: chosen, since: week, until: week + WISH_WEEKS } }) }, "familyWish", { weight: 1, params: { house: name, wish: chosen }, link });
    }
  }
  return next;
}
