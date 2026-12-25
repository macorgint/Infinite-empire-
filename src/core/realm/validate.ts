import type { Campaign, Realm } from "@/core/types";
import { REALM_EVENTS } from "./events";
import { TECHNOLOGIES } from "@/core/research/technologies";
import { APPROACHES_OF_BATTLE } from "./tactics";
import { UNIT_IDS } from "./units";
import { FACTION_IDS } from "./state";

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** Vérifie qu'un royaume relu est complet : aucun lien vers une terre, une cour ou une personne absente. */
export function isSoundRealm(realm: Realm | undefined, { dynasty, capital }: Pick<Campaign, "dynasty" | "capital">): boolean {
  if (!realm?.lands || !realm.kingdoms || !realm.kingdoms[realm.playerId] || !realm.lands[capital.provinceId]) return false;
  const { lands, kingdoms, armies } = realm;
  const isKingdom = (id: string | null) => id === null || id in kingdoms;
  const isLand = (id: string | null) => id === null || id in lands;
  const isWar = (id: string | null) => id === null || realm.wars.some((war) => war.id === id);
  return (
    isNumber(realm.nextId) && isNumber(realm.week) &&
    Object.entries(lands).every(([id, land]) =>
      land.id === id && isKingdom(land.ownerId) && isKingdom(land.occupierId) && isKingdom(land.formerOwnerId) && land.claims.every(isKingdom) && land.links.every((link) => isLand(link.id)) &&
      [land.population, land.stability, land.integration, land.infrastructure, land.damage, land.garrison, land.fort, land.development].every(isNumber) &&
      (land.governorId === null || land.governorId in dynasty.characters)) &&
    Object.entries(kingdoms).every(([id, kingdom]) =>
      kingdom.id === id && isLand(kingdom.capitalId) && [kingdom.manpower, kingdom.stability, ...Object.values(kingdom.stocks), ...Object.values(kingdom.weariness)].every(isNumber) &&
      (id === realm.playerId || kingdom.ruler !== null || kingdom.heir !== null)) &&
    Object.entries(armies).every(([id, army]) =>
      army.id === id && isKingdom(army.kingdomId) && isLand(army.landId) && army.route.every(isLand) && [army.morale, army.supply, army.experience, army.progress].every(isNumber) &&
      Object.entries(army.troops).every(([unit, men]) => (UNIT_IDS as readonly string[]).includes(unit) && isNumber(men) && men >= 0)) &&
    realm.wars.every((war) => [war.attackerId, war.defenderId, ...war.attackers, ...war.defenders].every(isKingdom) && isLand(war.landId) && isNumber(war.battleScore)) &&
    realm.sieges.every((siege) => isLand(siege.landId) && isWar(siege.warId) && isNumber(siege.breach) && isNumber(siege.stores)) &&
    realm.treaties.every(({ parties }) => parties.every(isKingdom)) && realm.offers.every(({ from }) => isKingdom(from)) &&
    realm.recruits.every(({ landId, kingdomId, men }) => isLand(landId) && isKingdom(kingdomId) && isNumber(men)) && realm.missions.every(({ landId, kingdomId }) => isLand(landId) && isKingdom(kingdomId)) &&
    Object.values(kingdoms).every(({ ruler, heir, officers, techs, decisions }) => [ruler, heir, ...officers].every((person) => person === null || person.gender === "male" || person.gender === "female") && Array.isArray(decisions) && techs.every((tech) => TECHNOLOGIES.some(({ id }) => id === tech))) &&
    Object.values(realm.relations).every(({ trust, grievances }) => isNumber(trust) && grievances.every(({ by }) => isKingdom(by))) && Object.values(armies).every(({ approach }) => APPROACHES_OF_BATTLE.includes(approach)) &&
    realm.sieges.every(({ resolve }) => isNumber(resolve)) && realm.embassies.every(({ from, to }) => isKingdom(from) && isKingdom(to)) && realm.lanes.every(({ from, to, weekly }) => isKingdom(from) && isKingdom(to) && isNumber(weekly)) &&
    Array.isArray(realm.contacts) && realm.rivalries.every(({ by, against }) => isKingdom(by) && isKingdom(against)) && realm.council.cases.every(({ accuserId, accusedId }) => isKingdom(accuserId) && isKingdom(accusedId)) && realm.council.sanctions.every(({ targetId, until }) => isKingdom(targetId) && isNumber(until)) &&
    FACTION_IDS.every((id) => isNumber(realm.factions[id]?.satisfaction) && isNumber(realm.factions[id]?.influence)) &&
    (realm.event === null || (REALM_EVENTS.some(({ id }) => id === realm.event!.id) && isKingdom(realm.event.kingdomId) && isLand(realm.event.landId)))
  );
}
