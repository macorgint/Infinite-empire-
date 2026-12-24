import type { Army, Campaign, Kingdom, KingdomId, Land, Mark, NewsItem, NewsKind, ProvinceId, Realm, Treaty, War } from "@/core/types";
import { landOf, kingdomOf } from "./query";

/** Modifications élémentaires, toujours par copie : l'état précédent reste intact. */
export const withRealm = (campaign: Campaign, realm: Realm): Campaign => (realm === campaign.realm ? campaign : { ...campaign, realm });
export const editRealm = (campaign: Campaign, patch: Partial<Realm>): Campaign => ({ ...campaign, realm: { ...campaign.realm, ...patch } });

export const editLand = (realm: Realm, id: ProvinceId, patch: Partial<Land>): Realm => ({ ...realm, lands: { ...realm.lands, [id]: { ...landOf(realm, id), ...patch } } });
export const editKingdom = (realm: Realm, id: KingdomId, patch: Partial<Kingdom>): Realm => ({
  ...realm, kingdoms: { ...realm.kingdoms, [id]: { ...kingdomOf(realm, id), ...patch } },
});
export function editArmy(realm: Realm, id: string, patch: Partial<Army>): Realm {
  const army = realm.armies[id];
  return army ? { ...realm, armies: { ...realm.armies, [id]: { ...army, ...patch } } } : realm;
}
export function removeArmy(realm: Realm, id: string): Realm {
  const armies = { ...realm.armies };
  delete armies[id];
  return { ...realm, armies };
}
export const editWar = (realm: Realm, id: string, patch: Partial<War>): Realm => ({ ...realm, wars: realm.wars.map((war) => (war.id === id ? { ...war, ...patch } : war)) });
export const editTreaty = (realm: Realm, id: string, patch: Partial<Treaty>): Realm => ({
  ...realm, treaties: realm.treaties.map((treaty) => (treaty.id === id ? { ...treaty, ...patch } : treaty)),
});

/** Réserve un identifiant qui ne servira jamais deux fois. */
export const takeRealmId = (realm: Realm, prefix: string): [string, Realm] => [`${prefix}-${realm.nextId}`, { ...realm, nextId: realm.nextId + 1 }];

/** Ajoute une cause à une liste de souvenirs ; la même cause s'y additionne. */
export function addMark<Cause extends string>(marks: readonly Mark<Cause>[], cause: Cause, amount: number, limit = 60): readonly Mark<Cause>[] {
  if (amount === 0) return marks;
  const before = marks.find((mark) => mark.cause === cause)?.amount ?? 0;
  const total = amount > 0 ? Math.min(Math.max(limit, before), before + amount) : Math.max(-60, before + amount);
  return [...marks.filter((mark) => mark.cause !== cause), { cause, amount: total }];
}

/** Les souvenirs s'effacent d'un petit pas chaque semaine. */
export function fadeMarks<Cause extends string>(marks: readonly Mark<Cause>[], step: number): readonly Mark<Cause>[] {
  if (marks.length === 0) return marks;
  return marks.map(({ cause, amount }) => ({ cause, amount: Math.sign(amount) * Math.max(0, Math.round((Math.abs(amount) - step) * 100) / 100) })).filter(({ amount }) => amount !== 0);
}

const NEWS_KEPT = 90;

interface NewsOutline {
  weight?: NewsItem["weight"];
  tone?: NewsItem["tone"];
  kingdoms?: readonly KingdomId[];
  landId?: ProvinceId | null;
  detail?: string | null;
}

/** Inscrit une nouvelle ; les plus anciennes laissent leur place. */
export function report(realm: Realm, week: number, kind: NewsKind, topic: NewsItem["topic"], { weight = 1, tone = "plain", kingdoms = [], landId = null, detail = null }: NewsOutline = {}): Realm {
  const [id, next] = takeRealmId(realm, "news");
  return { ...next, news: [...next.news, { id, week, kind, topic, weight, tone, kingdoms, landId, detail }].slice(-NEWS_KEPT) };
}

export const setCooldown = (realm: Realm, key: string, week: number): Realm => ({ ...realm, cooldowns: { ...realm.cooldowns, [key]: week } });
