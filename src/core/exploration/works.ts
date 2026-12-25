import { missingFor, receive, spend } from "@/core/economy/inventory";
import { changeStanding } from "@/core/dynasty/standing";
import { note } from "@/core/journal";
import { addMark } from "@/core/realm/edit";
import { holderOf, landOf } from "@/core/realm/query";
import { gainInsight } from "@/core/research/insight";
import type { Campaign, DepositId, DepositKind, MysteryChoice, MysteryId, ResourceAmounts, ResourceId, Site } from "@/core/types";
import { discoveryOf } from "./sites";
import { advanceMystery, mysteryDefinition } from "./mysteries";
import { mineralYield } from "./spoils";

/* ---------- Décider du sort d'un mystère ---------- */

/** Une fois ses trésors remontés, un mystère s'exploite, se préserve ou s'étudie : le choix est définitif. */
export function settleMystery(campaign: Campaign, id: MysteryId, choice: MysteryChoice): Campaign {
  const mystery = campaign.exploration.mysteries.find((other) => other.id === id);
  if (mystery?.stage !== "recovered") return campaign;
  const { gain, insight, prestige } = mysteryDefinition(id).choices[choice];
  let next = gainInsight(receive(advanceMystery(campaign, id, "settled", choice), gain, "fortune"), insight);
  next = { ...next, dynasty: changeStanding(next.dynasty, { prestige }) };
  // Les prêtres veillent sur les choses anciennes ; les marchands préfèrent qu'elles servent.
  const { factions } = next.realm;
  const [faith, commerce] = choice === "exploit" ? [-10, 8] : choice === "preserve" ? [12, -2] : [2, 2];
  next = { ...next, realm: { ...next.realm, factions: {
    ...factions,
    priesthood: { ...factions.priesthood, marks: addMark(factions.priesthood.marks, "event", faith) },
    merchants: { ...factions.merchants, marks: addMark(factions.merchants.marks, "event", commerce) },
  } } };
  return note(next, "mysterySolved", { params: { mystery: id, choice, prestige, insight }, tone: "good", weight: 3, link: { to: "view", view: "exploration" } });
}

/* ---------- Ouvrir un gisement ---------- */

const YIELD: Readonly<Record<DepositKind, readonly [ResourceId, number]>> = {
  sandstone: ["stone", 0.13], obsidian: ["stone", 0.16], gold: ["gold", 0.2], salt: ["gold", 0.16], crystals: ["crystals", 0.016], grain: ["food", 0.35], water: ["water", 0.3], sanctum: ["influence", 0.012],
};

/** Ce qu'une mine donne chaque semaine. */
export function mineYield(kind: DepositKind, richness: number): readonly [ResourceId, number] {
  const [resource, rate] = YIELD[kind];
  return [resource, Math.round(rate * richness * 10) / 10];
}
/** Chaque chantier ouvert rend le suivant plus cher. */
export const mineCost = ({ exploration: { mines } }: Campaign): ResourceAmounts => ({ gold: 260 + mines.length * 120, stone: 120 + mines.length * 50 });

export type MineRefusal = { reason: "open" } | { reason: "unknown" } | { reason: "foreign" } | { reason: "resources"; missing: ResourceAmounts };

/** Un gisement se connaît quand on l'a trouvé, ou quand sa province a été parcourue tout entière. */
export const knowsDeposit = (campaign: Campaign, id: DepositId): boolean => discoveryOf(campaign, id) !== undefined || campaign.exploration.surveyed.includes(campaign.atlas.sites[id]?.provinceId ?? "");

export function checkMine(campaign: Campaign, id: DepositId): MineRefusal | null {
  const { exploration, realm, atlas } = campaign;
  if (exploration.mines.some(({ depositId }) => depositId === id)) return { reason: "open" };
  const site = atlas.sites[id];
  if (site?.kind !== "deposit" || !knowsDeposit(campaign, id)) return { reason: "unknown" };
  const land = landOf(realm, site.provinceId);
  if (land.ownerId !== realm.playerId || holderOf(land) !== realm.playerId) return { reason: "foreign" };
  const missing = missingFor(campaign.stocks, mineCost(campaign));
  return missing && { reason: "resources", missing };
}

export function openMine(campaign: Campaign, id: DepositId): { ok: true; campaign: Campaign } | { ok: false; refusal: MineRefusal } {
  const refusal = checkMine(campaign, id);
  if (refusal) return { ok: false, refusal };
  const paid = spend(campaign, mineCost(campaign), "works");
  const { exploration } = paid;
  return { ok: true, campaign: { ...paid, exploration: { ...exploration, mines: [...exploration.mines, { depositId: id, opened: campaign.day }] } } };
}

/** Production hebdomadaire des gisements ouverts ; une terre perdue ne rend plus rien. */
export function mineIncome({ exploration, realm, atlas }: Campaign, resource: ResourceId): number {
  return workingMines({ exploration, realm, atlas }).reduce((total, { type, richness }) => {
    const [id, amount] = mineYield(type as DepositKind, richness);
    return id === resource ? total + amount : total;
  }, 0);
}
/** Minéraux rares que ces mêmes gisements envoient à l'entrepôt chaque semaine. */
export const mineralIncome = (campaign: Pick<Campaign, "exploration" | "realm" | "atlas">): number =>
  Math.round(workingMines(campaign).reduce((sum, { type, richness }) => sum + mineralYield(type as DepositKind, richness), 0) * 10) / 10;

const workingMines = ({ exploration, realm, atlas }: Pick<Campaign, "exploration" | "realm" | "atlas">): readonly Site[] =>
  exploration.mines.flatMap(({ depositId }) => {
    const site = atlas.sites[depositId]!;
    const land = landOf(realm, site.provinceId);
    return land.ownerId !== realm.playerId || holderOf(land) !== realm.playerId || land.revoltSince !== null || exploration.exhausted.includes(depositId) ? [] : [site];
  });
