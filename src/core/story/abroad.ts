import { WEEKS_PER_SEASON } from "@/core/calendar";
import { note } from "@/core/journal";
import { editKingdom, editLand, withRealm } from "@/core/realm/edit";
import { TEMPERS } from "@/core/realm/governments";
import { foreignBalance } from "@/core/realm/ledger";
import { clamp, foreignKingdoms, kingdomOf, landsOf, realmRandom } from "@/core/realm/query";
import { haveContact } from "@/core/realm/relations";
import type { Campaign, Kingdom, LegacyId } from "@/core/types";
import { NO_CAST, leave, legaciesOf } from "./legacies";

/*
 * Les autres cours vivent aussi des événements. Ils naissent de leur état réel, leur souverain y répond selon son
 * caractère, et elles en portent la trace. Rien ne leur est donné : une bonne saison calme le pays, elle ne remplit
 * pas ses coffres.
 */

const REST = 3 * WEEKS_PER_SEASON;
const LASTING = 40;

function happeningOf(campaign: Campaign, kingdom: Kingdom): LegacyId | null {
  const { id, stocks, stability, crisisUntil } = kingdom;
  const lands = landsOf(campaign.realm, id);
  if (lands.length === 0) return null;
  if (stocks.food < 60 && (foreignBalance(campaign, id).food ?? 0) <= 0) return "hungryCourt";
  if (crisisUntil !== null || stability < 38) return "courtScandal";
  if (lands.some((land) => land.id !== kingdom.capitalId && land.stability < 40)) return "restlessLands";
  if (kingdom.study && kingdom.techs.length >= Math.max(...foreignKingdoms(campaign.realm).map(({ techs }) => techs.length))) return "learnedCourt";
  return stability > 64 && stocks.gold > 600 ? "goldenSeason" : null;
}

function live(campaign: Campaign, kingdom: Kingdom, kind: LegacyId, week: number): Campaign {
  const { realm } = campaign;
  const { id, stability, behaviour, stocks } = kingdom;
  const steady = (change: number) => Math.round(clamp(stability + change, 0, 100) * 10) / 10;
  let next = campaign;
  let answer = "endured";
  if (kind === "hungryCourt") {
    // Une cour qui a de quoi achète du grain, au prix que paierait n'importe qui ; les autres serrent les rangs.
    const canBuy = stocks.gold >= 220;
    answer = canBuy ? "bought" : "endured";
    next = withRealm(next, editKingdom(realm, id, canBuy ? { stability: steady(-2), stocks: { ...stocks, gold: stocks.gold - 160, food: stocks.food + 200 } } : { stability: steady(-8) }));
  } else if (kind === "courtScandal") {
    answer = TEMPERS[behaviour].trust >= 1 ? "forgave" : "purged";
    next = withRealm(next, editKingdom(realm, id, { stability: steady(answer === "purged" ? 3 : -3) }));
  } else if (kind === "restlessLands") {
    const land = landsOf(realm, id).filter((other) => other.id !== kingdom.capitalId).toSorted((a, b) => a.stability - b.stability || a.id.localeCompare(b.id))[0]!;
    const isGenerous = TEMPERS[behaviour].trust >= 1 && stocks.gold >= 150;
    answer = isGenerous ? "conceded" : "crushed";
    const patch = isGenerous ? { stability: steady(-1), stocks: { ...stocks, gold: stocks.gold - 100 } } : { stability: steady(-5) };
    next = withRealm(next, editLand(editKingdom(realm, id, patch), land.id, { stability: clamp(land.stability + (isGenerous ? 12 : 7), 0, 100) }));
  } else if (kind === "learnedCourt") {
    answer = "taught";
    next = withRealm(next, editKingdom(realm, id, { stability: steady(2) }));
  } else {
    answer = "feasted";
    next = withRealm(next, editKingdom(realm, id, { stability: steady(4) }));
  }
  next = leave(next, kind, LASTING, week, { ...NO_CAST, kingdomId: id, names: { kingdom: kingdom.name } }, "court", id);
  next = { ...next, story: { ...next.story, courts: { ...next.story.courts, [id]: week } } };
  // Le joueur ne l'apprend que des cours avec lesquelles il parle.
  return haveContact(next.realm, next.realm.playerId, id) ? note(next, "courtTale", { weight: 1, params: { kingdom: kingdom.name, event: kind, answer }, link: { to: "kingdom", id } }) : next;
}

/** Une cour par semaine passe sous le regard du sort. */
export function liveCourts(campaign: Campaign, week: number): Campaign {
  const courts = foreignKingdoms(campaign.realm);
  const kingdom = courts[week % Math.max(1, courts.length)];
  if (!kingdom || week < 10 || week - (campaign.story.courts[kingdom.id] ?? -99) < REST) return campaign;
  const kind = happeningOf(campaign, kingdomOf(campaign.realm, kingdom.id));
  if (!kind || legaciesOf(campaign, kingdom.id).some((legacy) => legacy.kind === kind) || !realmRandom(campaign.worldSeed, `court-tale-${week}`).chance(0.5)) return campaign;
  return live(campaign, kingdom, kind, week);
}
