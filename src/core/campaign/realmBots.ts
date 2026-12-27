import {
  acceptsTerms, annex, annexTerms, answerOffer, answerRealmEvent, appointGovernor, armiesOf, assaultRatio, assignCommander, bargain, borderLands, checkAnnex, checkWar, declareWar, decree,
  eligibleOfficers, enemiesOf, expectedRatio, forceOf, foreignKingdoms, holderOf, hopsIn, isPlayerSeat, judgeTreaty, landOf, landsOf, listAdvice, makePeace, menIn, menOf, mergeArmies, nearKingdoms, negotiate,
  offerTerms, openWars, orderAssault, orderMarch, orderWork, previewWar, reachCap, realmEventRule, recruit, scoreFor, sendRelief, setApproach, setPolicy, siegeAt, siegeWeeks, strengthOf, treatyBetween, reliefWait, wearinessOf, armiesIn, areAtWar, defencesOf, judgePeace, landPrice,
} from "@/core/realm";
import { checkExpansion } from "@/core/capital";
import { missingFor, planWeek } from "@/core/economy";
import type { Campaign, CouncilActId, FactionId, PeaceTerm, WarObjective } from "@/core/types";

/** Façon de régner sur le reste du monde ; `home` reste chez soi et ne fait que répondre. Chacune n'use que des ordres du joueur. */
export type RealmStyle = "home" | "peaceful" | "diplomatic" | "aggressive";

type Attempt = { ok: true; campaign: Campaign } | { ok: false };
const attempt = (campaign: Campaign, result: Attempt): Campaign => (result.ok ? result.campaign : campaign);

function answerWorld(start: Campaign): Campaign {
  let campaign = start;
  const { event } = campaign.realm;
  if (event) {
    const choice = realmEventRule(event.id).choices.find(({ cost = {}, act }) => !missingFor(campaign.stocks, cost) && act !== "joinWar" && act !== "returnLand")!;
    campaign = attempt(campaign, answerRealmEvent(campaign, event.id, choice.id));
  }
  for (const { id, content, from } of campaign.realm.offers) {
    if (!campaign.realm.offers.some((offer) => offer.id === id)) continue;
    const isWelcome =
      content.kind === "treaty" ? judgeTreaty(campaign, from, campaign.realm.playerId, content.treaty).total > 0 && content.treaty !== "vassalage"
        : content.kind === "peace" ? content.terms.every(({ kind }) => kind !== "vassalage") && (content.terms[0]?.kind === "white" || wearinessOf(campaign.realm, campaign.realm.playerId) > 30)
          : false;
    campaign = answerOffer(campaign, id, isWelcome);
  }
  return campaign;
}

const REMEDIES: Readonly<Record<FactionId, CouncilActId>> = { nobility: "privileges", priesthood: "faith", army: "funding", merchants: "contracts", people: "relief" };

/** Suit les conseils les plus pressants, comme un joueur attentif. */
function mind(start: Campaign): Campaign {
  let campaign = start;
  for (const { id, factionId, landId } of listAdvice(campaign)) {
    if (factionId && (id === "factionCrisis" || id === "factionAngry")) {
      campaign = attempt(campaign, decree(campaign, REMEDIES[factionId]));
    }
    if (landId && (id === "unrest" || id === "revolt") && reliefWait(campaign, landId) === 0 && campaign.stocks.gold > 150) campaign = setPolicy(sendRelief(campaign, landId), landId, "autonomy");
    if (landId && id === "noGovernor" && campaign.stocks.influence > 15) {
      const [best] = eligibleOfficers(campaign, "governor");
      if (best) campaign = attempt(campaign, appointGovernor(campaign, landId, best.id));
    }
  }
  const poor = landsOf(campaign.realm, campaign.realm.playerId).find((land) => !isPlayerSeat(campaign, land.id) && !land.work && land.development < 3);
  if (poor && campaign.stocks.gold > 700) campaign = attempt(campaign, orderWork(campaign, campaign.realm.playerId, poor.id, "develop"));
  return campaign;
}

function befriend(start: Campaign): Campaign {
  let campaign = start;
  const { playerId } = campaign.realm;
  const hops = hopsIn(campaign.realm, campaign.capital.provinceId);
  const others = foreignKingdoms(campaign.realm).filter(({ capitalId }) => (hops.get(capitalId) ?? 9) <= 6);
  for (const { id } of others) {
    for (const kind of ["trade", "nonAggression", "defensivePact", "alliance"] as const) {
      if (!treatyBetween(campaign.realm, playerId, id, kind) && judgeTreaty(campaign, playerId, id, kind).total > 2) campaign = attempt(campaign, negotiate(campaign, playerId, id, kind));
    }
    if (campaign.stocks.influence > 60) campaign = attempt(campaign, negotiate(campaign, playerId, id, "envoy"));
    if (campaign.stocks.gold > 900) campaign = attempt(campaign, negotiate(campaign, playerId, id, "gift"));
    campaign = attempt(campaign, judgeTreaty(campaign, playerId, id, "vassalage").total > 2 ? negotiate(campaign, playerId, id, "requestVassal") : { ok: false });
  }
  return campaign;
}

function settleNear(start: Campaign, reserve: number): Campaign {
  const { realm } = start;
  if (landsOf(realm, realm.playerId).length + realm.missions.filter(({ kingdomId }) => kingdomId === realm.playerId).length >= reachCap(start, realm.playerId)) return start;
  const land = borderLands(realm, realm.playerId).filter((entry) => entry.ownerId === null && checkAnnex(start, realm.playerId, entry.id) === null).sort((a, b) => b.strategicValue - a.strategicValue)[0];
  return land && start.stocks.gold - (annexTerms(start, realm.playerId, land.id).cost.gold ?? 0) > reserve ? attempt(start, annex(start, realm.playerId, land.id)) : start;
}

function arm(start: Campaign, share: number): Campaign {
  let campaign = start;
  const { playerId } = campaign.realm;
  const seat = campaign.capital.provinceId;
  const { net, income } = planWeek(campaign).flows.gold;
  if (net > income * (1 - share) && campaign.stocks.gold > 350) {
    for (const unit of ["heavy", "archers", "infantry"] as const) {
      const result = recruit(campaign, playerId, seat, unit, unit === "infantry" ? 200 : 100);
      if (result.ok) {
        campaign = result.campaign;
        break;
      }
    }
  }
  for (const army of armiesOf(campaign.realm, playerId)) {
    const host = armiesOf(campaign.realm, playerId).find((other) => other.id !== army.id && other.landId === army.landId && other.id < army.id);
    if (host && campaign.realm.armies[army.id]) campaign = mergeArmies(campaign, host.id, army.id);
  }
  const headless = armiesOf(campaign.realm, playerId).find(({ commanderId }) => commanderId === null);
  const [general] = headless ? eligibleOfficers(campaign, "commander") : [];
  return headless && general ? attempt(campaign, assignCommander(campaign, headless.id, general.id)) : campaign;
}

function fightOn(start: Campaign): Campaign {
  let campaign = start;
  const { playerId } = campaign.realm;
  const wars = openWars(campaign.realm, playerId);
  const enemies = new Set(enemiesOf(campaign.realm, playerId));
  for (const { id } of armiesOf(campaign.realm, playerId)) {
    const { realm } = campaign;
    const army = realm.armies[id]!;
    const siege = siegeAt(realm, army.landId);
    if (siege?.attackerId === playerId) {
      if (acceptsTerms(campaign, siege)) campaign = attempt(campaign, offerTerms(campaign, siege.id));
      else if (assaultRatio(campaign, siege) > 1.6 || (siegeWeeks(campaign, siege) > 6 && assaultRatio(campaign, siege) > 1.2)) campaign = orderAssault(campaign, siege.id);
      continue;
    }
    if (areAtWar(realm, playerId, holderOf(landOf(realm, army.landId)))) continue;
    const isFit = army.supply > 35 && army.morale > 40;
    const targets = isFit
      ? Object.values(realm.lands).filter((land) => enemies.has(holderOf(land) ?? "")).filter((land) => {
        const foes = armiesIn(realm, land.id).filter(({ kingdomId }) => enemies.has(kingdomId));
        return menIn(army.troops) > defencesOf(campaign, land).garrison * 1.5 && (foes.length === 0 || expectedRatio(campaign, { landId: land.id, attacker: forceOf(campaign, playerId, [army]), defender: forceOf(campaign, foes[0]!.kingdomId, foes) }) > 1.15);
      })
      : [];
    const hops = hopsIn(realm, army.landId);
    const goal = targets.sort((a, b) => (hops.get(a.id) ?? 9) - (hops.get(b.id) ?? 9) || Number(b.id === wars[0]?.landId) - Number(a.id === wars[0]?.landId))[0]?.id ?? campaign.capital.provinceId;
    if (army.landId !== goal && army.route.at(-1) !== goal) campaign = attempt(campaign, orderMarch(campaign, id, goal));
  }
  for (const { id: warId } of wars) {
    const war = campaign.realm.wars.find(({ id }) => id === warId)!;
    if (war.end !== null || (war.attackerId !== playerId && war.defenderId !== playerId)) continue;
    const other = war.attackerId === playerId ? war.defenderId : war.attackerId;
    const terms: readonly PeaceTerm[] = scoreFor(campaign.realm, war, playerId) > 15 ? bargain(campaign, war, playerId) : [];
    if (terms.length > 0) campaign = makePeace(campaign, warId, terms);
    else if (wearinessOf(campaign.realm, playerId) > 35 && judgePeace(campaign, war, other, [{ kind: "white" }]).accepts) campaign = makePeace(campaign, warId, [{ kind: "white" }]);
  }
  return campaign;
}

function attack(campaign: Campaign): Campaign {
  const { realm } = campaign;
  const { playerId } = realm;
  if (openWars(realm, playerId).length > 0 || wearinessOf(realm, playerId) > 10 || menOf(realm, playerId) < 900 || campaign.stocks.gold < 500) return campaign;
  const own = strengthOf(campaign, playerId);
  const options = nearKingdoms(realm, playerId).flatMap((id) => {
    const land = [...landsOf(realm, id)].sort((a, b) => landPrice(realm, a, playerId) - landPrice(realm, b, playerId))[0]!;
    const objective: WarObjective = land.claims.includes(playerId) ? "claim" : "conquest";
    if (checkWar(campaign, playerId, id, objective, land.id) !== null) return [];
    const { foes } = previewWar(campaign, playerId, id, objective, land.id);
    const against = strengthOf(campaign, id) + foes.reduce((total, ally) => total + strengthOf(campaign, ally), 0);
    return own > against * 1.15 ? [{ id, objective, landId: land.id, against }] : [];
  });
  const [target] = options.sort((a, b) => a.against - b.against);
  return target ? attempt(campaign, declareWar(campaign, playerId, target.id, target.objective, target.landId)) : campaign;
}

/** Rien ne retient l'agrandissement de Memphis, sauf l'influence : mieux vaut la garder. */
function isSavingForCity(campaign: Campaign): boolean {
  const refusal = checkExpansion(campaign);
  return refusal?.reason === "resources" && Object.keys(refusal.missing).join() === "influence";
}

/** Une semaine de règne au-delà des murs de Memphis. */
export function rule(start: Campaign, style: RealmStyle): Campaign {
  let campaign = mind(answerWorld(start));
  if (style === "home") return campaign;
  const isSaving = isSavingForCity(campaign);
  if (style !== "aggressive" && !isSaving) campaign = befriend(campaign);
  if (!isSaving) campaign = settleNear(campaign, style === "aggressive" ? 500 : 400);
  campaign = arm(campaign, { peaceful: 0.12, diplomatic: 0.25, aggressive: 0.6 }[style]);
  if (style === "aggressive") {
    campaign = attack(campaign);
    for (const land of landsOf(campaign.realm, campaign.realm.playerId)) if (land.integration < 40 && land.formerOwnerId && land.approach === "administration") campaign = setApproach(campaign, land.id, "reconstruction");
  }
  return fightOn(campaign);
}

