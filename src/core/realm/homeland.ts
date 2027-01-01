import type { Campaign, Kingdom, KingdomId } from "@/core/types";
import { canPay, earn, pay } from "./accounts";
import { orderWork, checkWork } from "./governance";
import { decide } from "./decisions";
import { editKingdom, report, setCooldown, withRealm } from "./edit";
import { LANES_AFTER, MAX_LANES, lanesOf, openLane } from "./lanes";
import { foreignBalance } from "./ledger";
import { activeTreaties, areAtWar, foreignKingdoms, hopsIn, kingdomOf, landsOf, otherParty, thisWeek } from "./query";
import { haveContact } from "./relations";

/*
 * Les vivres d'un royaume étranger. Ses villes mangent, ses armées aussi : quand les greniers se vident, sa cour
 * cherche une route de grain, en achète à qui en a trop, puis fait travailler ses terres. Si rien n'y fait, la faim
 * ébranle le trône et arrête les levées. Aucun tirage n'intervient : la faim vient toujours des comptes.
 */

/** Semaines de réserve sous lesquelles une cour s'inquiète. */
export const WORRY = 16;
/** Un vendeur garde toujours de quoi tenir. */
const SPARE = 420;
const SACKS = 160;
const PRICE = 0.6;
const FAMINE_REST = 27;

export interface Larder { stock: number; weekly: number; /** Semaines avant des greniers vides ; nul si rien ne baisse. */ weeks: number | null; isShort: boolean; isHungry: boolean }
export function larderOf(campaign: Campaign, id: KingdomId): Larder {
  const { food: stock } = kingdomOf(campaign.realm, id).stocks;
  const weekly = foreignBalance(campaign, id).food ?? 0;
  const weeks = weekly < 0 ? Math.floor(stock / -weekly) : null;
  return { stock, weekly, weeks, isShort: weeks !== null && weeks < WORRY, isHungry: weekly < 0 && stock <= 0 };
}
export const hungryKingdoms = (campaign: Campaign): readonly Kingdom[] => foreignKingdoms(campaign.realm).filter(({ id }) => larderOf(campaign, id).isHungry);

/** Celui qui a le plus de grain à vendre, parmi les voisins qui se parlent. */
function sellerFor(campaign: Campaign, id: KingdomId): KingdomId | null {
  const { realm } = campaign;
  const hops = hopsIn(realm, kingdomOf(realm, id).capitalId);
  return foreignKingdoms(realm).filter((other) => other.id !== id && haveContact(realm, id, other.id) && !areAtWar(realm, id, other.id) && (hops.get(other.capitalId) ?? 9) <= 6 && other.stocks.food >= SPARE + SACKS && !larderOf(campaign, other.id).isShort)
    .toSorted((a, b) => b.stocks.food - a.stocks.food || a.id.localeCompare(b.id))[0]?.id ?? null;
}

/** Ce qu'une cour fait quand ses greniers baissent : une route, un achat, puis des champs. */
export function answerHunger(campaign: Campaign, id: KingdomId): Campaign {
  const larder = larderOf(campaign, id);
  if (!larder.isShort) return campaign;
  const { realm } = campaign;
  if (thisWeek(campaign) >= LANES_AFTER && lanesOf(campaign, id).length < MAX_LANES) {
    const partner = activeTreaties(realm, id).filter(({ kind }) => kind === "trade").map((treaty) => otherParty(treaty, id))
      .find((other) => other !== realm.playerId && !areAtWar(realm, id, other) && lanesOf(campaign, other).length < MAX_LANES && !lanesOf(campaign, id).some(({ from, to }) => from === other || to === other)
        && kingdomOf(realm, other).stocks.food > SPARE && !larderOf(campaign, other).isShort);
    if (partner) return decide(openLane(campaign, partner, id, { good: "food", reason: "shortage" }, id), id, "lane", "need", partner, "food");
  }
  const price = { gold: Math.round(SACKS * PRICE) };
  const seller = larder.stock < SACKS && canPay(campaign, id, price) ? sellerFor(campaign, id) : null;
  if (seller) {
    const sold = earn(pay(earn(pay(campaign, id, price), seller, price), seller, { food: SACKS }), id, { food: SACKS });
    return decide(sold, id, "grain", "need", seller);
  }
  const field = landsOf(realm, id).filter((land) => checkWork(campaign, id, land.id, "develop") === null).toSorted((a, b) => b.fertility - a.fertility || a.id.localeCompare(b.id))[0];
  const work = field && orderWork(campaign, id, field.id, "develop");
  return work?.ok ? decide(work.campaign, id, "work", "need", null, `develop|${field!.name}`) : campaign;
}

/** Une faim nouvelle se sait partout, une fois ; elle dure tant que les greniers restent vides. */
export function tellFamine(before: Campaign, after: Campaign, id: KingdomId): Campaign {
  if (kingdomOf(before.realm, id).stocks.food <= 0 || !larderOf(after, id).isHungry) return after;
  const week = thisWeek(after);
  const key = `famine:${id}`;
  if (week - (after.realm.cooldowns[key] ?? -99) < FAMINE_REST) return after;
  const { capitalId, stability } = kingdomOf(after.realm, id);
  const shaken = editKingdom(setCooldown(after.realm, key, week), id, { stability: Math.max(5, stability - 6) });
  return withRealm(after, report(shaken, week, "famineAbroad", "politics", { weight: 2, tone: "bad", kingdoms: [id], landId: capitalId }));
}
