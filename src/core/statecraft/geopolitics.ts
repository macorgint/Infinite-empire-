import { rulesOf } from "@/core/difficulty";
import { note } from "@/core/journal";
import { transferLand } from "@/core/realm/conquest";
import { decide } from "@/core/realm/decisions";
import { editKingdom, withRealm } from "@/core/realm/edit";
import { TEMPERS } from "@/core/realm/governments";
import { activeTreaties, areAtWar, clamp, foreignKingdoms, hopsIn, kingdomOf, landsOf, nearKingdoms, otherParty, realmRandom, thisWeek } from "@/core/realm/query";
import { isRival, remember, scoreBetween, trustBetween } from "@/core/realm/relations";
import { breakTreaty } from "@/core/realm/treaties";
import { sanction } from "@/core/trade/reputation";
import { isSanctioned } from "@/core/trade/markets";
import type { Campaign, KingdomId, Treaty } from "@/core/types";
import { advanceAccords } from "./accords";
import { advanceBlocs } from "./blocs";
import { dependencyOf } from "./dependency";

/*
 * Le monde sans Memphis : des cours reprennent leur parole quand elles y trouvent leur compte, ferment
 * leurs marchés à un rival, et des royaumes trop grands ou trop malades se défont par les bords.
 */

const BREAKABLE: ReadonlySet<Treaty["kind"]> = new Set(["nonAggression", "alliance", "defensivePact", "trade", "science", "militaryAccess"]);
/** Une promesse tient au moins une saison : personne ne signe le matin pour trahir le soir. */
const TREATY_AGE = 14;

/** Raison qu'aurait une cour de rompre un traité ; nulle quand il lui convient encore. */
export function motiveToBreak(campaign: Campaign, id: KingdomId, treaty: Treaty): { reason: "relation" | "distrust" | "ambition"; chance: number } | null {
  if (!BREAKABLE.has(treaty.kind) || thisWeek(campaign) - treaty.start < TREATY_AGE) return null;
  const { realm } = campaign;
  const other = otherParty(treaty, id);
  const { behaviour, ambition } = kingdomOf(realm, id);
  const relation = scoreBetween(campaign, id, other);
  const trust = trustBetween(realm, id, other);
  const faith = TEMPERS[behaviour].trust;
  if (relation < -26) return { reason: "relation", chance: 0.35 };
  if (trust < 24 && relation < 5) return { reason: "distrust", chance: 0.2 };
  const wantsLand = ambition === "expandBorders" || (ambition === "restoreClaims" && landsOf(realm, other).some(({ claims }) => claims.includes(id)));
  if (treaty.kind === "nonAggression" && wantsLand && relation < 4 && faith < 1 && (behaviour === "opportunistic" || behaviour === "aggressive")) return { reason: "ambition", chance: 0.12 };
  return null;
}

/** Une cour revoit ses engagements à chaque délibération. Ceux envers un maître du Summat pèsent plus lourd. */
export function considerBreach(campaign: Campaign, id: KingdomId): Campaign {
  const week = thisWeek(campaign);
  const { playerId } = campaign.realm;
  for (const treaty of activeTreaties(campaign.realm, id)) {
    const motive = motiveToBreak(campaign, id, treaty);
    if (!motive) continue;
    const other = otherParty(treaty, id);
    const restraint = other === playerId ? 1 - dependencyOf(campaign, id).score / 120 : 1;
    if (!realmRandom(campaign.worldSeed, `breach-${week}-${id}-${treaty.id}`).chance(motive.chance * restraint)) continue;
    return decide(breakTreaty(campaign, treaty, id), id, "breach", motive.reason, other, treaty.kind);
  }
  return campaign;
}

/** Ferme ses marchés à un rival déclaré, sans aller jusqu'à la guerre. */
export function considerEmbargo(campaign: Campaign, id: KingdomId): Campaign {
  const { realm } = campaign;
  const { ambition, behaviour, name } = kingdomOf(realm, id);
  const week = thisWeek(campaign);
  if (behaviour === "isolationist") return campaign;
  const foe = nearKingdoms(realm, id).find((other) => (isRival(realm, id, other) || scoreBetween(campaign, id, other) < -42) && !areAtWar(realm, id, other));
  if (!foe || !realmRandom(campaign.worldSeed, `embargo-${week}-${id}`).chance((ambition === "controlTrade" ? 0.2 : 0.08) * (foe === realm.playerId ? rulesOf(campaign).rivals.pressure : 1))) return campaign;
  if (foe === realm.playerId) {
    // Qui vit du commerce de Nephar ne s'en prive pas.
    if (isSanctioned(campaign, id, "embargo", "suspension") || dependencyOf(campaign, id).score >= 30) return campaign;
    const next = sanction(withRealm(campaign, remember(realm, id, foe, "embargo", -6)), id, "suspension", 90);
    return decide(note(next, "foreignEmbargo", { weight: 2, tone: "bad", params: { kingdom: name }, link: { to: "kingdom", id } }), id, "embargo", "grievance", foe);
  }
  const lanes = realm.lanes.filter(({ from, to }) => (from === id && to === foe) || (from === foe && to === id));
  if (lanes.length === 0) return campaign;
  const next = withRealm(campaign, remember({ ...realm, lanes: realm.lanes.filter((lane) => !lanes.includes(lane)) }, id, foe, "embargo", -8));
  return decide(next, id, "embargo", "grievance", foe);
}

const FRACTURE_LANDS = 5;
/**
 * Un royaume étendu, malade et contesté perd ses marches : les provinces les plus lointaines reprennent
 * leur liberté d'un seul coup. Memphis n'est jamais frappée ainsi : le joueur a ses propres révoltes.
 */
export function considerFracture(campaign: Campaign, id: KingdomId): Campaign {
  const { realm, worldSeed } = campaign;
  const kingdom = kingdomOf(realm, id);
  const lands = landsOf(realm, id);
  if (lands.length < FRACTURE_LANDS || kingdom.stability > 30) return campaign;
  const week = thisWeek(campaign);
  if ((realm.cooldowns[`fracture:${id}`] ?? -99) > week - 40 || !realmRandom(worldSeed, `fracture-${week}-${id}`).chance(kingdom.crisisUntil !== null ? 0.3 : 0.12)) return campaign;
  const hops = hopsIn(realm, kingdom.capitalId);
  const lost = lands.filter((land) => land.id !== kingdom.capitalId && land.occupierId === null && (land.stability < 55 || land.culture !== kingdom.culture))
    .toSorted((a, b) => (hops.get(b.id) ?? 0) - (hops.get(a.id) ?? 0) || a.stability - b.stability || a.id.localeCompare(b.id)).slice(0, Math.min(3, Math.floor(lands.length / 3)));
  if (lost.length === 0) return campaign;
  let next: Campaign = withRealm(campaign, { ...realm, cooldowns: { ...realm.cooldowns, [`fracture:${id}`]: week } });
  for (const { id: landId } of lost) next = transferLand(next, landId, null, "joined");
  // Ce qui reste est plus petit, mais mieux tenu.
  next = withRealm(next, editKingdom(next.realm, id, { stability: clamp(kingdom.stability + 16, 0, 100) }));
  return note(next, "realmFractured", { weight: 2, tone: "plain", params: { kingdom: kingdom.name, count: lost.length }, link: { to: "kingdom", id } });
}

/** Une semaine de grande politique, après les décisions ordinaires des cours. */
export function advanceStatecraft(campaign: Campaign): Campaign {
  let next = advanceAccords(advanceBlocs(campaign));
  const courts = foreignKingdoms(next.realm);
  if (courts.length === 0) return next;
  // Une cour après l'autre : chaque royaume revoit sa position toutes les quelques semaines.
  const { id } = courts[thisWeek(next) % courts.length]!;
  next = considerEmbargo(considerBreach(next, id), id);
  return considerFracture(next, id);
}
