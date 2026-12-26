import { empireEffect } from "@/core/cities/report";
import { mysteryDefinition } from "@/core/exploration/mysteries";
import { siteValue } from "@/core/exploration/sites";
import { supportOf } from "@/core/families/houses";
import { techBoons } from "@/core/research/effects";
import type { Boons, Campaign, EmpireEffectId, WorkEffectId } from "@/core/types";

/** Ouvrages dont l'effet s'étend à tout l'empire, et ce qu'ils y deviennent. */
const FROM_WORKS: readonly (readonly [WorkEffectId, EmpireEffectId, number])[] = [
  ["caravanSafety", "caravanSafety", 12], ["caravanLoad", "caravanLoad", 15], ["tradeIncome", "tradeIncome", 20], ["research", "research", 40],
  ["foodStorage", "foodStorage", Infinity], ["waterStorage", "waterStorage", Infinity], ["crystalStorage", "crystalStorage", Infinity],
];
/** Les villes comptent pour l'empire entier, dans une limite qui garde leur place aux découvertes et aux techniques. */
const cityBoons = (campaign: Campaign): Boons => Object.fromEntries(FROM_WORKS.map(([effect, boon, most]) => [boon, Math.round(Math.min(most, empireEffect(campaign, effect)))] as const).filter(([, amount]) => amount > 0));

/** Réunit tous les effets durables : lieux étudiés, mystères réglés, techniques acquises et ouvrages des villes. */
export function collectBoons(campaign: Campaign): Boons {
  const { exploration, atlas } = campaign;
  const total: Partial<Record<EmpireEffectId, number>> = {};
  const add = (boons: Boons) => {
    for (const [id, amount] of Object.entries(boons) as [EmpireEffectId, number][]) total[id] = Math.round(((total[id] ?? 0) + amount) * 100) / 100;
  };
  for (const { siteId, studied } of exploration.discoveries) if (studied !== null) add(siteValue(atlas.sites[siteId]!).studied?.boons ?? {});
  for (const { id, choice } of exploration.mysteries) if (choice) add(mysteryDefinition(id).choices[choice].boons);
  add(techBoons(campaign.research));
  for (const house of Object.values(campaign.families.houses)) add(supportOf(house));
  add(cityBoons(campaign));
  return total;
}

const isSame = (a: Boons, b: Boons): boolean => {
  const keys = Object.keys(a) as EmpireEffectId[];
  return keys.length === Object.keys(b).length && keys.every((id) => a[id] === b[id]);
};

/** Met à jour les effets durables, seul endroit où ils s'écrivent. Sans changement, la partie reste la même. */
export function refreshBoons(campaign: Campaign): Campaign {
  const boons = collectBoons(campaign);
  return isSame(boons, campaign.capital.boons) ? campaign : { ...campaign, capital: { ...campaign.capital, boons } };
}

export const boonOf = ({ capital }: Pick<Campaign, "capital">, id: EmpireEffectId): number => capital.boons[id] ?? 0;
/** Coefficient d'un pourcentage : +20 donne 1,2. */
export const boonFactor = (campaign: Pick<Campaign, "capital">, id: EmpireEffectId, sign: 1 | -1 = 1): number => Math.max(0.2, 1 + (sign * boonOf(campaign, id)) / 100);
