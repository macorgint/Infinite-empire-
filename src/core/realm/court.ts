import { considerComplaint } from "@/core/council/council";
import type { Campaign, KingdomId, RelationCause, Treaty } from "@/core/types";
import type { Random } from "@/core/world/random";
import { reignOf } from "@/core/dynasty/query";
import { decide, decideIn } from "./decisions";
import { negotiate } from "./diplomacy";
import { editLand, report, withRealm } from "./edit";
import { considerLane } from "./lanes";
import { activeTreaties, areAtWar, clamp, hopsIn, kingdomOf, landsOf, nearKingdoms, otherParty, standingKingdoms, sum, thisWeek, treatyBetween } from "./query";
import { embassyFrom, grievancesAgainst, haveContact, isRival, relationFactors, scoreBetween, shiftTrust } from "./relations";
import { endTreaty } from "./treaties";

/*
 * La vie d'une cour entre deux guerres : ambassades, rivalités, routes et plaintes. Chaque geste
 * passe par les mêmes démarches que celles du joueur et laisse son motif dans la mémoire du royaume.
 */

const POSTS_KEPT = 3;
const RIVALS_KEPT = 2;

/** Envoie quelqu'un parler là où l'amitié ou l'intérêt le justifie. */
function considerPosts(campaign: Campaign, id: KingdomId, random: Random): Campaign {
  const { realm } = campaign;
  const { stocks, ambition, behaviour, capitalId } = kingdomOf(realm, id);
  if (behaviour === "isolationist" || stocks.influence < 40 || stocks.gold < 320 || !random.chance(0.3)) return campaign;
  const hops = hopsIn(realm, capitalId);
  const others = standingKingdoms(realm).filter((other) => other.id !== id && !areAtWar(realm, id, other.id) && (hops.get(other.capitalId) ?? 9) <= 6)
    .map((other) => ({ id: other.id, relation: scoreBetween(campaign, id, other.id) })).filter(({ relation }) => relation > 0).sort((a, b) => b.relation - a.relation || a.id.localeCompare(b.id));
  // Le joueur choisit lui-même quand reconnaître une cour.
  const unknown = others.find((other) => other.id !== realm.playerId && !haveContact(realm, id, other.id));
  if (unknown) { const result = negotiate(campaign, id, unknown.id, "establishRelations"); return result.ok ? result.campaign : campaign; }
  if (realm.embassies.filter(({ from }) => from === id).length >= POSTS_KEPT) return campaign;
  const next = others.find((other) => haveContact(realm, id, other.id) && !embassyFrom(realm, id, other.id));
  if (!next) return campaign;
  const result = negotiate(campaign, id, next.id, "sendAmbassador");
  return result.ok ? decide(result.campaign, id, "embassy", ambition === "controlTrade" ? "commerce" : "friendship", next.id) : campaign;
}

/** Une vieille haine se déclare ; une haine éteinte se referme. */
function considerRivalry(campaign: Campaign, id: KingdomId, random: Random): Campaign {
  const { realm } = campaign;
  const own = realm.rivalries.filter(({ by }) => by === id);
  const healed = own.find(({ against }) => scoreBetween(campaign, id, against) > 4);
  if (healed) { const result = negotiate(campaign, id, healed.against, "endRivalry"); return result.ok ? result.campaign : campaign; }
  if (own.length >= RIVALS_KEPT || !random.chance(0.25)) return campaign;
  const foe = nearKingdoms(realm, id).find((other) => !isRival(realm, id, other) && scoreBetween(campaign, id, other) <= -34);
  if (!foe) return campaign;
  const result = negotiate(campaign, id, foe, "declareRivalry");
  return result.ok ? decide(result.campaign, id, "rivalry", grievancesAgainst(realm, id, foe).length > 0 ? "grievance" : "distrust", foe) : campaign;
}

export function holdCourt(campaign: Campaign, id: KingdomId, random: Random): Campaign {
  return considerComplaint(considerRivalry(considerPosts(considerLane(campaign, id), id, random), id, random), id);
}

/* ---------- Un trône qui tremble ---------- */

/** Traités qui tiennent à la personne d'un souverain, et qu'un successeur peut laisser tomber. */
const PERSONAL: ReadonlySet<Treaty["kind"]> = new Set(["alliance", "defensivePact", "science"]);
const LOYALTY_OF_HEIRS = 6;

/**
 * Suites d'une succession contestée : les alliés doutent, un successeur hostile laisse mourir les
 * promesses de son père, et les maisons mariées au trône font valoir leurs droits.
 */
export function unsettleThrone(campaign: Campaign, id: KingdomId, isContested: boolean): Campaign {
  const week = thisWeek(campaign);
  const { playerId } = campaign.realm;
  let next = campaign;
  for (const treaty of activeTreaties(campaign.realm, id)) {
    const other = otherParty(treaty, id);
    if (PERSONAL.has(treaty.kind)) {
      if (isContested) next = withRealm(next, shiftTrust(next.realm, id, other, -7));
      // Une cour étrangère décide pour elle-même ; Memphis ne perd jamais une alliance sans raison visible.
      if (id !== playerId && scoreBetween(next, id, other) < LOYALTY_OF_HEIRS) {
        const realm = report(endTreaty(next.realm, treaty, week, "expired"), week, "treatyEnded", "diplomacy", { weight: other === playerId ? 2 : 1, tone: other === playerId ? "bad" : "plain", kingdoms: [id, other], detail: treaty.kind });
        next = withRealm(next, decideIn(realm, week, id, "newRuler", "relation", other, treaty.kind));
      }
    }
    if (treaty.kind === "marriage" && isContested && kingdomOf(next.realm, other).fallenWeek === null) next = inheritClaim(next, id, other, week);
  }
  return next;
}

/** Une maison alliée par le sang réclame une province, sans jamais toucher à la capitale. */
function inheritClaim(campaign: Campaign, id: KingdomId, heir: KingdomId, week: number): Campaign {
  const { realm } = campaign;
  const { playerId } = realm;
  const hops = hopsIn(realm, kingdomOf(realm, heir).capitalId);
  const land = landsOf(realm, id).filter((entry) => entry.id !== kingdomOf(realm, id).capitalId && !entry.claims.includes(heir)).sort((a, b) => (hops.get(a.id) ?? 9) - (hops.get(b.id) ?? 9) || a.id.localeCompare(b.id))[0];
  if (!land || !treatyBetween(realm, id, heir, "marriage")) return campaign;
  return withRealm(campaign, report(editLand(realm, land.id, { claims: [...land.claims, heir] }), week, "claimInherited", "politics", { weight: heir === playerId || id === playerId ? 2 : 1, tone: heir === playerId ? "good" : id === playerId ? "bad" : "plain", kingdoms: [heir, id], landId: land.id }));
}

/** Un règne nouveau à Memphis : une légitimité fragile fait douter les alliés. */
const SHAKEN_BELOW = 45;
export function watchOwnThrone(campaign: Campaign): Campaign {
  const reign = reignOf(campaign.dynasty);
  if (campaign.dynasty.reigns.length < 2 || reign.startWeek !== thisWeek(campaign) - 1) return campaign;
  return unsettleThrone(campaign, campaign.realm.playerId, reign.legitimacy < SHAKEN_BELOW);
}

/* ---------- Ce qu'une cour pense ---------- */

/** Raisons qui tiennent à la personne du souverain ; toutes les autres visent le royaume. */
const PERSONAL_CAUSES: ReadonlySet<RelationCause> = new Set<RelationCause>(["temper", "reputation", "envoy", "gift", "wedding", "kinship", "threat", "ultimatum", "brokenTreaty", "intrigue", "warning"]);
/** Ce qu'une cour pense du souverain, et ce qu'elle pense de son royaume : la somme fait la relation. */
export function opinionsOf(campaign: Campaign, viewer: KingdomId, target: KingdomId): { ruler: number; state: number } {
  const factors = relationFactors(campaign, viewer, target);
  const of = (isPersonal: boolean) => clamp(sum(factors.filter(({ id }) => PERSONAL_CAUSES.has(id) === isPersonal).map(({ points }) => points)), -100, 100);
  return { ruler: of(true), state: of(false) };
}

export type InterestId = "water" | "food" | "stone" | "crystals" | "market" | "border" | "claims" | "security" | "learning" | "peace";
/** Intérêts d'un royaume, déduits de ce qu'il a, de ce qui lui manque et de ce qu'il veut. */
export function interestsOf({ realm }: Pick<Campaign, "realm">, id: KingdomId): readonly InterestId[] {
  const { stocks, ambition, priority, techs } = kingdomOf(realm, id);
  const list: (InterestId | false)[] = [
    (stocks.water < 160 || ambition === "secureWater") && "water", stocks.food < 220 && "food", stocks.stone < 150 && "stone", stocks.crystals < 5 && "crystals",
    ambition === "controlTrade" && "market", ambition === "expandBorders" && "border", (ambition === "restoreClaims" || Object.values(realm.lands).some(({ claims, ownerId }) => claims.includes(id) && ownerId !== id)) && "claims",
    (priority === "defence" || priority === "military") && "security", techs.length < 4 && "learning", (ambition === "keepPeace" || priority === "recovery") && "peace",
  ];
  return [...new Set(list.filter((entry): entry is InterestId => entry !== false))].slice(0, 4);
}
