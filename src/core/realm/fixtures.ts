import { startCampaign } from "@/core/campaign";
import type { Army, Campaign, KingdomId, Land, ProvinceId, Troops } from "@/core/types";
import { generateWorld } from "@/core/world";
import { formArmy } from "./armies";
import { transferLand } from "./conquest";
import { editKingdom, editLand, withRealm } from "./edit";
import { borderLands, foreignKingdoms, hopsIn, landOf } from "./query";

/* Mises en place communes aux tests du royaume. Elles passent par les mêmes fonctions que le jeu. */

export const SEEDS = ["KARU", "DUNE-7", "SHARDS"] as const;
export const worlds = new Map(SEEDS.map((seed) => [seed as string, generateWorld(seed)]));
export const world = worlds.get("KARU")!;
export const fresh = startCampaign(world);
export const ME = fresh.realm.playerId;
export const SEAT = fresh.capital.provinceId;

/** Des réserves pleines, pour que seul l'ordre testé puisse être refusé. */
export const wealthy = (campaign: Campaign): Campaign => ({ ...campaign, stocks: { gold: 6_000, food: 6_000, water: 3_000, stone: 6_000, influence: 900, crystals: 200 } });
export const rich = wealthy(fresh);

/** Royaumes étrangers, du plus proche de Memphis au plus lointain. */
export const neighbours = foreignKingdoms(fresh.realm)
  .map(({ id, capitalId }) => ({ id, hops: hopsIn(fresh.realm, SEAT).get(capitalId) ?? 99 }))
  .sort((a, b) => a.hops - b.hops || a.id.localeCompare(b.id)).map(({ id }) => id);

/** Terre libre qui touche Memphis. */
export const FREE = borderLands(fresh.realm, ME).find(({ ownerId }) => ownerId === null)!.id;

export const give = (campaign: Campaign, landId: ProvinceId, to: KingdomId | null, how: Parameters<typeof transferLand>[3] = "annexed"): Campaign => transferLand(campaign, landId, to, how);
export const changeLand = (campaign: Campaign, landId: ProvinceId, patch: Partial<Land>): Campaign => withRealm(campaign, editLand(campaign.realm, landId, patch));

/** Ajoute une armée toute prête. */
export function muster(campaign: Campaign, kingdomId: KingdomId, landId: ProvinceId, troops: Troops, patch: Partial<Army> = {}): [Army, Campaign] {
  const [army, realm] = formArmy(campaign.realm, kingdomId, landId, troops, { morale: 65, experience: 10, ...patch });
  return [army, withRealm(campaign, realm)];
}

export const without = (campaign: Campaign, id: KingdomId): Campaign =>
  withRealm(campaign, { ...campaign.realm, armies: Object.fromEntries(Object.entries(campaign.realm.armies).filter(([, { kingdomId }]) => kingdomId !== id)) });

export const enrich = (campaign: Campaign, id: KingdomId): Campaign =>
  withRealm(campaign, editKingdom(campaign.realm, id, { stocks: { gold: 5_000, food: 5_000, water: 2_000, stone: 5_000, influence: 500, crystals: 100 }, manpower: 5_000 }));

/** Le royaume possède une province voisine de la capitale d'un autre : de quoi se faire la guerre. */
export function borderWith(campaign: Campaign, other: KingdomId): { campaign: Campaign; mine: ProvinceId; theirs: ProvinceId } {
  const { capitalId } = campaign.realm.kingdoms[other]!;
  const mine = landOf(campaign.realm, capitalId).links.map(({ id }) => id).find((id) => landOf(campaign.realm, id).ownerId === null)!;
  return { campaign: give(campaign, mine, ME), mine, theirs: capitalId };
}

export const wait = (campaign: Campaign, weeks: number, step: (campaign: Campaign) => Campaign): Campaign => {
  let next = campaign;
  for (let week = 0; week < weeks; week++) next = step(next);
  return next;
};
