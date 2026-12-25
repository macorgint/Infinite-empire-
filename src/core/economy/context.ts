import { dateOf, type SeasonId } from "@/core/calendar";
import { reportCapital, totalEffects, type CapitalReport } from "@/core/capital/effects";
import { courtBonus, rulerBonus } from "@/core/dynasty/effects";
import { livingLines } from "@/core/empire/ledger";
import { realmLines } from "@/core/realm/ledger";
import type { BuildingType, Campaign, EffectId, LedgerLine, LineGroup, LineSource, RealmBonus, ResourceAmounts, ResourceId } from "@/core/types";
import { activeModifiers, type ModifierEffects } from "./modifiers";
import { roundAmount } from "./resources";

/** Production de nourriture et d'eau selon la saison, en pour cent. */
export const SEASON_EFFECTS: Readonly<Record<SeasonId, ResourceAmounts>> = {
  storms: { food: -5, water: 20 },
  sowing: {},
  harvest: { food: 20, water: -15 },
};

/** Au-dessus de cette satisfaction, les habitants travaillent mieux que la normale ; en dessous, moins bien. */
const EVEN_MOOD = 60;
const MOOD_WEIGHT = 0.3;

/** Semaines d'entretien impayé avant que les équipes ne ralentissent. */
export const ARREARS_AFTER = 2;
const ARREARS_PENALTY = -15;

/** Les malus réunis n'arrêtent jamais toute la production : il reste toujours de quoi se relever. */
const WORST_PENALTY = -70;

/** Tout ce que les calculs d'une semaine ont besoin de savoir, lu une seule fois. */
export interface EconomyContext {
  campaign: Campaign;
  season: SeasonId;
  effects: Readonly<Record<EffectId, number>>;
  report: CapitalReport;
  modifiers: readonly { id: Campaign["economy"]["modifiers"][number]["id"]; effects: ModifierEffects }[];
  /** Niveaux achevés, réunis par type de bâtiment. */
  levels: ReadonlyMap<BuildingType, number>;
  /** Ce que le souverain et sa cour apportent, chacun sur sa propre ligne. */
  ruler: RealmBonus;
  court: RealmBonus;
  morale: number;
  arrears: number;
}

export function createContext(campaign: Campaign): EconomyContext {
  const { capital, economy, day } = campaign;
  const levels = new Map<BuildingType, number>();
  for (const { type, level } of capital.buildings) if (level > 0) levels.set(type, (levels.get(type) ?? 0) + level);
  return {
    campaign,
    season: dateOf(day).season,
    effects: totalEffects(capital),
    report: reportCapital(capital),
    modifiers: activeModifiers(campaign),
    levels,
    ruler: rulerBonus(campaign.dynasty),
    court: courtBonus(campaign.dynasty),
    morale: Math.round((economy.satisfaction - EVEN_MOOD) * MOOD_WEIGHT),
    arrears: economy.streaks.gold >= ARREARS_AFTER ? ARREARS_PENALTY : 0,
  };
}

/** Réunit les lignes d'une ressource ; les lignes nulles sont ignorées. */
export class LineBook {
  readonly lines: LedgerLine[] = [];
  constructor(readonly resource: ResourceId) {}

  add(source: LineSource, group: LineGroup, amount: number): this {
    const rounded = roundAmount(this.resource, amount);
    if (rounded !== 0) this.lines.push({ resource: this.resource, source, group, amount: rounded });
    return this;
  }

  /** Applique des pourcentages à ce qui est déjà inscrit : chacun donne sa propre ligne, sans intérêts composés. */
  scale(percents: readonly (readonly [LineSource, number | undefined])[], group: LineGroup = "bonus"): this {
    const base = this.total;
    let sum = 0;
    for (const [source, percent = 0] of percents) {
      const applied = Math.max(percent, WORST_PENALTY - sum);
      const effective = percent < 0 ? Math.min(0, applied) : percent;
      sum += effective;
      this.add(source, group, (base * effective) / 100);
    }
    return this;
  }

  get total(): number {
    return this.lines.reduce((sum, { amount }) => sum + amount, 0);
  }
}

/** Pourcentages venus des décrets et des événements. */
export const modifierPercents = ({ modifiers }: EconomyContext, id: ResourceId) =>
  modifiers.map(({ id: source, effects }) => [source, effects.percent?.[id]] as const);

/** Pourcentages venus du souverain et de sa cour. */
export const crownPercents = ({ ruler, court }: EconomyContext, id: "food" | "craft" | "upkeep") => [["ruler", ruler[id]], ["court", court[id]]] as const;

/** Ce que les provinces, les armées et les traités ajoutent ou coûtent. */
export function addRealmLines(book: LineBook, { campaign }: EconomyContext): LineBook {
  for (const [source, group, amount] of [...realmLines(campaign, book.resource), ...livingLines(campaign, book.resource)]) book.add(source, group, amount);
  return book;
}

export function addFlatModifiers(book: LineBook, { modifiers }: EconomyContext): void {
  for (const { id, effects } of modifiers) {
    const amount = effects.flat?.[book.resource] ?? 0;
    book.add(id, amount < 0 ? "administration" : "other", amount);
  }
}
