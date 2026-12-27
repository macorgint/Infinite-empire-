import { courtBoon } from "@/core/ages/state";
import { techBoons } from "@/core/research/effects";
import { technology } from "@/core/research/technologies";
import type { Boons, Campaign, EmpireEffectId, KingdomId, MilitaryPower, TechId } from "@/core/types";
import { kingdomOf } from "./query";

/*
 * Ce que le savoir donne à un royaume, joueur ou non. Les techniques étrangères ont les mêmes
 * effets militaires que celles de Memses : aucun camp n'a sa propre règle.
 */

const cache = new WeakMap<readonly TechId[], Boons>();
export function foreignBoons(techs: readonly TechId[]): Boons {
  const found = cache.get(techs);
  if (found) return found;
  const boons = techBoons({ done: techs.map((id) => ({ id, day: 0 })) });
  cache.set(techs, boons);
  return boons;
}

export const scienceOf = ({ realm, capital, ages }: Pick<Campaign, "realm" | "capital"> & Partial<Pick<Campaign, "ages">>, id: KingdomId | null, effect: EmpireEffectId): number =>
  id === null ? 0 : id === realm.playerId ? capital.boons[effect] ?? 0 : (foreignBoons(kingdomOf(realm, id).techs)[effect] ?? 0) + courtBoon({ ages }, id, effect);

export const techsOf = ({ realm, research }: Pick<Campaign, "realm" | "research">, id: KingdomId): readonly TechId[] =>
  id === realm.playerId ? research.done.map((entry) => entry.id) : kingdomOf(realm, id).techs;
export const masters = (campaign: Pick<Campaign, "realm" | "research">, id: KingdomId, tech: TechId): boolean => techsOf(campaign, id).includes(tech);

/** Un royaume dispose-t-il d'un pouvoir militaire ouvert par une technique ? */
export const hasPower = (campaign: Pick<Campaign, "realm" | "research">, id: KingdomId | null, power: MilitaryPower): boolean =>
  id !== null && techsOf(campaign, id).some((tech) => technology(tech).unlocks.some((unlock) => unlock.kind === "power" && unlock.power === power));
