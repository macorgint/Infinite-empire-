import { rulesOf } from "@/core/difficulty";
import { changeOpinion } from "@/core/dynasty/relationships";
import { record, withDynasty } from "@/core/dynasty/edit";
import { changeStanding } from "@/core/dynasty/standing";
import { gainExperience } from "@/core/dynasty/progression";
import { reportCapital } from "@/core/capital/effects";
import { missingFor, receive, spend } from "@/core/economy/inventory";
import { withResidents } from "@/core/economy/population";
import type { Campaign, FactionId, KingdomId, ProvinceId, RealmEvent, RealmEventId, ResourceAmounts } from "@/core/types";
import { assignCommander, changeMorale } from "./armies";
import { annexTerms, transferLand } from "./conquest";
import { editArmy, editKingdom, editLand, editRealm, withRealm } from "./edit";
import { scaleTroops } from "./units";
import { moveFaction } from "./factions";
import { governorLoyalty, recallGovernor, setApproach } from "./governance";
import { judgePeace, makePeace } from "./peace";
import {
  areNeighbours, borderLands, clamp, foreignKingdoms, hopsIn, isPlayerSeat, kingdomOf, landOf, landsOf, nearKingdoms, openWars, realmRandom, sideOf, thisWeek, treatyBetween, vassalsOf,
} from "./query";
import { remember, scoreBetween } from "./relations";
import { marketOwner } from "@/core/trade/markets";
import { dangerOf } from "./commanders";
import { echo } from "@/core/story/echoes";
import { sign } from "./treaties";
import { joinWar } from "./wars";
import { wearinessOf } from "./weariness";

/** Suites d'un choix qui dépassent les chiffres. L'interface a une phrase pour chacune. */
export type RealmAct =
  | "joinWar" | "returnLand" | "dropClaim" | "recallGovernor" | "grantAutonomy" | "merchantMission" | "supportHeir" | "gainClaim" | "marriage" | "whitePeace" | "reveal" | "dismissGeneral" | "defyGeneral";

export interface RealmChoice {
  id: string;
  cost?: ResourceAmounts;
  gain?: ResourceAmounts;
  /** Relation avec le royaume cité. */
  relation?: number;
  factions?: Readonly<Partial<Record<FactionId, number>>>;
  /** Province citée. */
  stability?: number;
  integration?: number;
  garrison?: number;
  /** Avis de la personne citée. */
  opinion?: number;
  legitimacy?: number;
  prestige?: number;
  reputation?: number;
  morale?: number;
  manpower?: number;
  residents?: number;
  act?: RealmAct;
}

export interface RealmEventRule {
  id: RealmEventId;
  topic: "court" | "war" | "trade" | "omen";
  weight: number;
  /** Trouve de vrais acteurs, ou renonce : un événement ne contredit jamais l'état du monde. */
  cast(campaign: Campaign): Partial<Pick<RealmEvent, "kingdomId" | "landId" | "characterId">> | null;
  choices: readonly RealmChoice[];
}

const outer = (campaign: Campaign) => landsOf(campaign.realm, campaign.realm.playerId).filter(({ id }) => !isPlayerSeat(campaign, id));
const near = (campaign: Campaign, hops: number) => {
  const distances = hopsIn(campaign.realm, campaign.capital.provinceId);
  return foreignKingdoms(campaign.realm).filter(({ capitalId }) => (distances.get(capitalId) ?? 9) <= hops);
};
const relationWith = (campaign: Campaign, id: KingdomId) => scoreBetween(campaign, campaign.realm.playerId, id);

export const REALM_EVENTS: readonly RealmEventRule[] = [
  {
    id: "allianceRequest", topic: "war", weight: 3,
    cast: (campaign) => {
      const ally = near(campaign, 5).find(({ id }) => relationWith(campaign, id) > 10 && openWars(campaign.realm, id).some((war) => !sideOf(war, campaign.realm.playerId)) && !openWars(campaign.realm, campaign.realm.playerId).length);
      return ally ? { kingdomId: ally.id } : null;
    },
    choices: [
      { id: "help", cost: { gold: 140 }, relation: 20, factions: { people: -3 } },
      { id: "fight", relation: 10, act: "joinWar", factions: { army: 6, merchants: -4 } },
      { id: "refuse", relation: -8 },
    ],
  },
  {
    id: "landReturn", topic: "court", weight: 4,
    cast: (campaign) => {
      const land = outer(campaign).find(({ claims, formerOwnerId }) => [...claims, ...(formerOwnerId ? [formerOwnerId] : [])].some((id) => id !== campaign.realm.playerId && kingdomOf(campaign.realm, id).fallenWeek === null && !openWars(campaign.realm, id).some((war) => sideOf(war, campaign.realm.playerId))));
      const kingdomId = land && [...land.claims, land.formerOwnerId!].find((id) => id && id !== campaign.realm.playerId && kingdomOf(campaign.realm, id).fallenWeek === null);
      return land && kingdomId ? { kingdomId, landId: land.id } : null;
    },
    choices: [
      { id: "return", act: "returnLand", relation: 30, prestige: -3, factions: { nobility: -8, army: -6 } },
      { id: "compensate", cost: { gold: 150 }, act: "dropClaim", relation: 10 },
      { id: "refuse", relation: -14, factions: { nobility: 4, army: 3 } },
    ],
  },
  {
    id: "proudGovernor", topic: "court", weight: 5,
    cast: (campaign) => {
      const land = outer(campaign).find((entry) => (governorLoyalty(campaign, entry) ?? 100) < 48);
      return land ? { landId: land.id, characterId: land.governorId } : null;
    },
    choices: [
      { id: "honour", cost: { gold: 90 }, opinion: 24, stability: 3 },
      { id: "watch", cost: { influence: 10 }, opinion: -10, stability: 4 },
      { id: "recall", act: "recallGovernor", stability: -7, factions: { nobility: -6 }, legitimacy: 2 },
      { id: "ignore", opinion: 4, stability: -8, factions: { nobility: 3 } },
    ],
  },
  {
    id: "militaryFunding", topic: "war", weight: 3,
    cast: ({ realm }) => (Object.values(realm.armies).some(({ kingdomId }) => kingdomId === realm.playerId) && realm.factions.army.satisfaction < 58 ? {} : null),
    choices: [
      { id: "fund", cost: { gold: 150 }, factions: { army: 16 }, morale: 10 },
      { id: "some", cost: { gold: 60 }, factions: { army: 5 }, morale: 3 },
      { id: "refuse", factions: { army: -10, people: 3 } },
    ],
  },
  {
    id: "priestlyOpposition", topic: "omen", weight: 3,
    cast: ({ realm }) => (realm.factions.priesthood.satisfaction < 48 || wearinessOf(realm, realm.playerId) > 20 ? {} : null),
    choices: [
      { id: "listen", cost: { influence: 12 }, factions: { priesthood: 14 }, reputation: 2 },
      { id: "offerings", cost: { gold: 80, crystals: 1 }, factions: { priesthood: 12 }, legitimacy: 2 },
      { id: "silence", factions: { priesthood: -14, army: 4 }, legitimacy: -3 },
    ],
  },
  {
    id: "merchantMission", topic: "trade", weight: 4,
    cast: (campaign) => {
      const { realm } = campaign;
      if (realm.factions.merchants.satisfaction < 42) return null;
      const land = borderLands(realm, realm.playerId).filter(({ ownerId, id }) => ownerId === null && !realm.missions.some(({ landId }) => landId === id)).sort((a, b) => b.strategicValue - a.strategicValue)[0];
      return land ? { landId: land.id } : null;
    },
    choices: [
      { id: "accept", act: "merchantMission", factions: { merchants: 8, nobility: -5 } },
      { id: "tax", gain: { gold: 130 }, factions: { merchants: -9 } },
      { id: "decline" },
    ],
  },
  {
    id: "neighbourCrisis", topic: "court", weight: 6,
    cast: (campaign) => {
      const found = near(campaign, 5).find(({ id, crisisUntil }) => crisisUntil !== null && !openWars(campaign.realm, id).some((war) => sideOf(war, campaign.realm.playerId)));
      return found ? { kingdomId: found.id, landId: landsOf(campaign.realm, found.id).at(-1)!.id } : null;
    },
    choices: [
      { id: "support", cost: { gold: 120, influence: 8 }, relation: 24, act: "supportHeir", prestige: 3 },
      { id: "press", cost: { influence: 25 }, relation: -16, act: "gainClaim", factions: { nobility: 5 } },
      { id: "wait" },
    ],
  },
  {
    id: "generalTriumph", topic: "war", weight: 8,
    cast: (campaign) => {
      const { realm } = campaign;
      const week = thisWeek(campaign);
      const battle = realm.battles.findLast(({ week: when, attacker, defender, winner, kind }) => week - when <= 4 && kind !== "militia" && (winner === "attacker" ? attacker : defender).kingdomId === realm.playerId);
      if (!battle) return null;
      const name = (battle.winner === "attacker" ? battle.attacker : battle.defender).commander;
      const army = Object.values(realm.armies).find(({ kingdomId, commanderId }) => kingdomId === realm.playerId && commanderId && campaign.dynasty.characters[commanderId]?.name === name);
      return army ? { characterId: army.commanderId, landId: battle.landId } : null;
    },
    choices: [
      { id: "triumph", cost: { gold: 110 }, opinion: 20, prestige: 7, morale: 12, factions: { army: 10, people: 5, nobility: -3 } },
      { id: "thanks", opinion: 6, factions: { army: 3 }, reputation: 1 },
      { id: "quiet", opinion: -12, factions: { army: -6, nobility: 4 }, legitimacy: 2 },
    ],
  },
  {
    id: "borderShadows", topic: "omen", weight: 3,
    cast: (campaign) => {
      const rival = nearKingdoms(campaign.realm, campaign.realm.playerId).find((id) => relationWith(campaign, id) < -10);
      const land = rival && (outer(campaign)[0] ?? landOf(campaign.realm, campaign.capital.provinceId));
      return rival && land ? { kingdomId: rival, landId: land.id } : null;
    },
    choices: [
      { id: "patrol", cost: { gold: 50 }, garrison: 80, stability: 3 },
      { id: "spy", cost: { influence: 10 }, act: "reveal", relation: -3 },
      { id: "ignore", stability: -6 },
    ],
  },
  {
    id: "autonomyPlea", topic: "court", weight: 6,
    cast: (campaign) => {
      const land = outer(campaign).find(({ integration, stability, approach, revoltSince }) => integration < 85 && stability < 52 && approach !== "autonomy" && revoltSince === null);
      return land ? { landId: land.id } : null;
    },
    choices: [
      { id: "grant", act: "grantAutonomy", stability: 6, factions: { nobility: 3, army: -4 } },
      { id: "invest", cost: { gold: 110, food: 60 }, stability: 14, integration: 3 },
      { id: "refuse", stability: -9, integration: 4, factions: { army: 3 } },
    ],
  },
  {
    id: "marriageProposal", topic: "court", weight: 4,
    cast: (campaign) => {
      const { realm } = campaign;
      const suitor = near(campaign, 6).find(({ id }) => relationWith(campaign, id) >= 18 && !treatyBetween(realm, realm.playerId, id, "marriage") && !openWars(realm, id).some((war) => sideOf(war, realm.playerId)));
      return suitor ? { kingdomId: suitor.id } : null;
    },
    choices: [
      { id: "accept", act: "marriage", relation: 6, factions: { nobility: 4 } },
      { id: "delay", cost: { influence: 5 }, relation: 1 },
      { id: "decline", relation: -9 },
    ],
  },
  {
    id: "rivalPeace", topic: "war", weight: 7,
    cast: (campaign) => {
      const { realm } = campaign;
      const war = openWars(realm, realm.playerId).find((entry) => {
        const foe = entry.attackerId === realm.playerId ? entry.defenderId : entry.defenderId === realm.playerId ? entry.attackerId : null;
        return foe !== null && thisWeek(campaign) - entry.start >= 8 && judgePeace(campaign, entry, foe, [{ kind: "white" }]).accepts;
      });
      return war ? { kingdomId: war.attackerId === realm.playerId ? war.defenderId : war.attackerId } : null;
    },
    choices: [
      { id: "accept", act: "whitePeace", factions: { people: 8, merchants: 6, army: -5 } },
      { id: "money", gain: { gold: 90 }, act: "whitePeace", relation: -6, factions: { army: -2 } },
      { id: "fight", factions: { army: 7, people: -6 }, morale: 6 },
    ],
  },
  {
    id: "refugees", topic: "omen", weight: 3,
    cast: (campaign) => {
      const source = near(campaign, 5).find(({ id }) => openWars(campaign.realm, id).length > 0 || kingdomOf(campaign.realm, id).crisisUntil !== null);
      return source ? { kingdomId: source.id, landId: outer(campaign)[0]?.id ?? null } : null;
    },
    choices: [
      { id: "welcome", cost: { food: 140 }, residents: 260, reputation: 3, relation: 5, factions: { people: 3 } },
      { id: "enlist", cost: { gold: 60 }, manpower: 160, factions: { army: 4, people: -3 } },
      { id: "refuse", reputation: -4, relation: -3 },
    ],
  },
  {
    id: "tradeFair", topic: "trade", weight: 3,
    cast: (campaign) => {
      const { trade, realm } = campaign;
      const partner = trade.routes.filter(({ trips }) => trips > 0).map(({ siteId }) => marketOwner(campaign, siteId)).find((id) => id !== null && id !== realm.playerId && kingdomOf(realm, id).fallenWeek === null);
      return partner ? { kingdomId: partner } : null;
    },
    choices: [
      { id: "invest", cost: { gold: 90 }, relation: 9, factions: { merchants: 10 }, prestige: 2 },
      { id: "tax", gain: { gold: 120 }, relation: -5, factions: { merchants: -7 } },
      { id: "watch", factions: { merchants: 2 } },
    ],
  },
  {
    id: "borderClash", topic: "war", weight: 3,
    cast: (campaign) => {
      const { realm } = campaign;
      const rival = foreignKingdoms(realm).find(({ id }) => areNeighbours(realm, realm.playerId, id) && relationWith(campaign, id) < 8 && !openWars(realm, id).some((war) => sideOf(war, realm.playerId)));
      const land = rival && landsOf(realm, realm.playerId).find(({ links }) => links.some((link) => landOf(realm, link.id).ownerId === rival.id));
      return rival && land ? { kingdomId: rival.id, landId: land.id } : null;
    },
    choices: [
      { id: "apologise", cost: { gold: 70 }, relation: 11, factions: { army: -5 } },
      { id: "firm", relation: -9, factions: { army: 6 }, stability: 2 },
      { id: "talks", cost: { influence: 10 }, relation: 5, reputation: 2 },
    ],
  },
  {
    id: "vassalPlea", topic: "court", weight: 5,
    cast: ({ realm }) => {
      const [vassal] = vassalsOf(realm, realm.playerId);
      return vassal ? { kingdomId: vassal } : null;
    },
    choices: [
      { id: "help", cost: { gold: 100, food: 80 }, relation: 16, reputation: 2 },
      { id: "advice", cost: { influence: 8 }, relation: 6 },
      { id: "refuse", relation: -12 },
    ],
  },
  {
    // Un chef ne menace le trône que s'il a un nom ou des hommes, et de vraies raisons d'en vouloir au souverain.
    id: "restlessGeneral", topic: "war", weight: 9,
    cast: (campaign) => {
      const { realm, dynasty } = campaign;
      const army = Object.values(realm.armies).find(({ kingdomId, commanderId }) => kingdomId === realm.playerId && commanderId !== null && dynasty.characters[commanderId] !== undefined && dangerOf(campaign, dynasty.characters[commanderId]!).level !== "none");
      return army ? { characterId: army.commanderId, landId: army.landId } : null;
    },
    choices: [
      { id: "reward", cost: { gold: 140 }, opinion: 22, factions: { army: 6, nobility: -3 } },
      { id: "promise", cost: { influence: 14 }, opinion: 13, factions: { nobility: -5 } },
      { id: "dismiss", act: "dismissGeneral", opinion: -18, morale: -8, factions: { army: -9 }, legitimacy: 2 },
      { id: "defy", act: "defyGeneral", opinion: -8, legitimacy: -1 },
    ],
  },
];

export const realmEventRule = (id: RealmEventId): RealmEventRule => REALM_EVENTS.find((rule) => rule.id === id)!;

const FIRST_WEEK = 8;
/** Semaines de calme entre deux affaires d'État. */
export const REALM_EVENT_GAP = 7;
const CHANCE = 0.3;
export const REALM_EVENT_COOLDOWN = 40;

/** Tire une affaire d'État, si rien d'autre n'attend déjà le joueur. */
export function drawRealmEvent(campaign: Campaign): Campaign {
  const { realm, economy, dynasty, worldSeed } = campaign;
  const week = thisWeek(campaign);
  if (realm.event || economy.event || dynasty.decision || dynasty.succession || week < FIRST_WEEK) return campaign;
  const last = realm.eventLog.at(-1);
  if (last && week - last.week < REALM_EVENT_GAP) return campaign;
  const random = realmRandom(worldSeed, `event-${week}`);
  if (!random.chance(CHANCE * rulesOf(campaign).events.frequency)) return campaign;
  const ready = REALM_EVENTS.flatMap((rule) => {
    const seen = realm.eventLog.findLast(({ id }) => id === rule.id);
    if (seen && week - seen.week < REALM_EVENT_COOLDOWN) return [];
    const cast = rule.cast(campaign);
    return cast ? [{ rule, cast }] : [];
  });
  let ticket = random.next() * ready.reduce((total, { rule }) => total + rule.weight, 0);
  const drawn = ready.find(({ rule }) => (ticket -= rule.weight) < 0);
  if (!drawn) return campaign;
  const event: RealmEvent = { id: drawn.rule.id, week, kingdomId: null, landId: null, characterId: null, ...drawn.cast };
  return editRealm(campaign, { event, eventLog: [...realm.eventLog, { id: event.id, week }].slice(-40) });
}

const ledBy = (realm: Campaign["realm"], id: string | null) => Object.values(realm.armies).find(({ kingdomId, commanderId }) => kingdomId === realm.playerId && commanderId !== null && commanderId === id);

export type RealmAnswer = { ok: true; campaign: Campaign } | { ok: false; missing: ResourceAmounts };

/** Répond à une affaire d'État, une seule fois : elle disparaît avec la réponse. */
export function answerRealmEvent(campaign: Campaign, id: RealmEventId, choiceId: string): RealmAnswer {
  const { event } = campaign.realm;
  if (!event || event.id !== id) return { ok: true, campaign };
  const choice = realmEventRule(id).choices.find((candidate) => candidate.id === choiceId);
  if (!choice) throw new Error(`Choix inconnu : ${id}/${choiceId}`);
  const missing = missingFor(campaign.stocks, choice.cost ?? {});
  if (missing) return { ok: false, missing };
  const week = thisWeek(campaign);
  const { playerId } = campaign.realm;
  let next = editRealm(receive(spend(campaign, choice.cost ?? {}, "realm"), choice.gain ?? {}, "realm"), { event: null });
  for (const [faction, amount] of Object.entries(choice.factions ?? {}) as [FactionId, number][]) next = moveFaction(next, faction, "event", amount);
  if (event.kingdomId && choice.relation) next = withRealm(next, remember(next.realm, playerId, event.kingdomId, "event", choice.relation));
  if (event.landId && landOf(next.realm, event.landId).ownerId === playerId) {
    const land = landOf(next.realm, event.landId);
    next = withRealm(next, editLand(next.realm, land.id, {
      stability: clamp(land.stability + (choice.stability ?? 0), 0, 100), integration: clamp(land.integration + (land.integration < 100 ? (choice.integration ?? 0) : 0), 0, 100), garrison: land.garrison + (choice.garrison ?? 0),
    }));
  }
  if (choice.morale) next = withRealm(next, changeMorale(next.realm, playerId, choice.morale));
  if (choice.manpower) next = withRealm(next, editKingdom(next.realm, playerId, { manpower: kingdomOf(next.realm, playerId).manpower + choice.manpower }));
  if (choice.residents) next = withResidents(next, reportCapital(next.capital).housing, choice.residents);
  let { dynasty } = next;
  if (event.characterId && dynasty.characters[event.characterId] && choice.opinion) dynasty = changeOpinion(dynasty, event.characterId, choice.opinion);
  dynasty = gainExperience(changeStanding(dynasty, choice), 10, week);
  next = withDynasty(next, dynasty);
  if (choice.act) next = perform(next, event, choice.act, week);
  next = echo(next, id, choiceId, event);
  const names = [event.kingdomId ? kingdomOf(next.realm, event.kingdomId).name : "", event.landId ? landOf(next.realm, event.landId).name : ""];
  const who = event.characterId && next.dynasty.characters[event.characterId] ? [event.characterId] : [];
  return { ok: true, campaign: withDynasty(next, record(next.dynasty, week, "realmEvent", 1, who, `${id}|${choiceId}|${names.join("|")}`)) };
}

function perform(campaign: Campaign, { kingdomId, landId, characterId }: RealmEvent, act: RealmAct, week: number): Campaign {
  const { realm } = campaign;
  const { playerId } = realm;
  const claimOf = (id: ProvinceId) => landOf(realm, id).claims;
  switch (act) {
    case "joinWar": {
      const war = openWars(realm, kingdomId!)[0];
      return war ? joinWar(campaign, war.id, playerId, sideOf(war, kingdomId!)!) : campaign;
    }
    case "returnLand":
      return transferLand(campaign, landId!, kingdomId!, "joined");
    case "dropClaim":
      return withRealm(campaign, editLand(realm, landId!, { claims: claimOf(landId!).filter((id) => id !== kingdomId), formerOwnerId: null }));
    case "recallGovernor":
      return recallGovernor(campaign, landId!);
    case "grantAutonomy":
      return setApproach(campaign, landId!, "autonomy");
    case "merchantMission":
      if (landOf(realm, landId!).ownerId !== null) return campaign;
      return editRealm(campaign, { nextId: realm.nextId + 1, missions: [...realm.missions, { id: `mission-${realm.nextId}`, kingdomId: playerId, landId: landId!, start: week, until: week + annexTerms(campaign, playerId, landId!).weeks }] });
    case "supportHeir": {
      const { stability, crisisUntil } = kingdomOf(realm, kingdomId!);
      return withRealm(campaign, editKingdom(realm, kingdomId!, { stability: clamp(stability + 14, 0, 100), crisisUntil: crisisUntil === null ? null : Math.min(crisisUntil, week + 3) }));
    }
    case "gainClaim":
      return landOf(realm, landId!).ownerId === playerId ? campaign : withRealm(campaign, editLand(realm, landId!, { claims: [...new Set([...claimOf(landId!), playerId])] }));
    case "marriage": {
      const next = sign(campaign, "marriage", [kingdomId!, playerId]);
      return withDynasty(next, record(changeStanding(next.dynasty, { prestige: 5, legitimacy: 2 }), week, "treaty", 3, [], `${kingdomOf(realm, kingdomId!).name}|marriage`));
    }
    case "whitePeace": {
      const war = openWars(realm, playerId).find((entry) => [entry.attackerId, entry.defenderId].includes(kingdomId!) && [entry.attackerId, entry.defenderId].includes(playerId));
      return war ? makePeace(campaign, war.id, [{ kind: "white" }]) : campaign;
    }
    case "dismissGeneral": {
      const army = ledBy(realm, characterId);
      const result = army ? assignCommander(campaign, army.id, null) : null;
      return result?.ok ? result.campaign : campaign;
    }
    case "defyGeneral": {
      // Mépriser un chef puissant et déçu a un prix : s'il est vraiment dangereux, il part avec une partie des hommes.
      const army = ledBy(realm, characterId);
      const person = characterId ? campaign.dynasty.characters[characterId] : undefined;
      if (!army || !person || dangerOf(campaign, person).level !== "serious") return campaign;
      const next = withRealm(campaign, editArmy(realm, army.id, { commanderId: null, troops: scaleTroops(army.troops, 0.65), morale: clamp(army.morale - 20, 5, 100) }));
      const { court } = next.dynasty;
      const dynasty = court.commander === person.id ? { ...next.dynasty, court: { ...court, commander: null } } : next.dynasty;
      return withDynasty(next, record(changeStanding(dynasty, { legitimacy: -6, prestige: -4 }), week, "generalDefected", 3, [person.id], landOf(realm, army.landId).name));
    }
    case "reveal":
      return withRealm(campaign, editKingdom(realm, kingdomId!, { knownUntil: week + 27 }));
  }
}
