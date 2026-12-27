import { rulesOf } from "@/core/difficulty";
import { buildingDefinition } from "@/core/capital/buildings";
import { staffPlan } from "@/core/cities/labour";
import { memsesId } from "@/core/cities/state";
import { legitimacyInfluence } from "@/core/dynasty/effects";
import { reignOf } from "@/core/dynasty/query";
import type { BuildingType, LedgerLine, MineralId, TerrainType } from "@/core/types";
import { SEASON_EFFECTS, LineBook, addFlatModifiers, addRealmLines, crownPercents, modifierPercents, type EconomyContext } from "./context";
import { drinkingWater, eatenFood, evaporation, farmWater, industryWater, spoilage } from "./consumption";

/** Terrains rocheux, plus généreux pour les carrières. */
const ROCKY: ReadonlySet<TerrainType> = new Set(["plateau", "mountains", "canyon", "rockyDesert", "volcanic"]);
const ROCKY_BONUS = 1.25;

/** Une terre moyenne donne la production annoncée ; les autres, de 60 à 140 %. */
const suitability = (note: number) => 0.6 + note * 0.008;

const richness = ({ campaign }: EconomyContext, id: MineralId) =>
  campaign.capital.land.minerals.find((mineral) => mineral.id === id)?.richness ?? 0;

/** Production annoncée d'un type de bâtiment, tous niveaux réunis. */
const output = ({ levels }: EconomyContext, type: BuildingType, resource: "food" | "water" | "stone" | "influence") =>
  (levels.get(type) ?? 0) * (buildingDefinition(type).effects[resource] ?? 0);

const upperHand = ({ morale, arrears }: EconomyContext) => [["morale", morale], ["arrears", arrears]] as const;

/** Ce que perd un type de bâtiment quand il manque de bras : au pire, il rend encore quatre dixièmes. */
const idle = ({ campaign }: EconomyContext, resource: "food" | "water" | "stone"): number =>
  -staffPlan(campaign, memsesId(campaign)).posts.reduce((sum, { source, type, level, rate }) => sum + (source === "building" && rate < 1 ? (buildingDefinition(type as BuildingType).effects[resource] ?? 0) * level * rulesOf(campaign).construction.understaffed * (1 - rate) : 0), 0);

export function waterLines(context: EconomyContext): LedgerLine[] {
  const { campaign, season } = context;
  const { water } = campaign.capital.land;
  const book = new LineBook("water")
    .add("cityWells", "base", 50 + water.availability * 0.6)
    .add("wells", "building", output(context, "wells", "water") * suitability(water.availability))
    .add("reservoir", "building", output(context, "reservoir", "water"))
    .add("understaffed", "bonus", idle(context, "water"))
    .scale([["season", SEASON_EFFECTS[season].water], ["arrears", context.arrears], ...modifierPercents(context, "water")])
    .add("heritage", "base", campaign.economy.heritage.water ?? 0);
  addFlatModifiers(book, context);
  addRealmLines(book, context);
  return book
    .add("people", "consumption", -drinkingWater(context))
    .add("farms", "consumption", -farmWater(context))
    .add("industry", "consumption", -industryWater(context))
    .add("evaporation", "loss", -evaporation(context)).lines;
}

/** `thirst` : part des besoins en eau qui n'a pas été couverte, de 0 à 1. */
export function foodLines(context: EconomyContext, thirst: number): LedgerLine[] {
  const { campaign, season, effects } = context;
  const { fertility } = campaign.capital.land;
  const book = new LineBook("food")
    .add("fields", "base", 40 + fertility * 0.35)
    .add("estate", "building", output(context, "estate", "food") * suitability(fertility))
    .add("understaffed", "bonus", idle(context, "food"))
    .scale([
      ["irrigation", effects.farming],
      ["season", SEASON_EFFECTS[season].food],
      ...modifierPercents(context, "food"),
      ...upperHand(context),
      ...crownPercents(context, "food"),
      ["thirst", thirst * -50],
    ])
    .add("heritage", "base", campaign.economy.heritage.food ?? 0);
  addFlatModifiers(book, context);
  addRealmLines(book, context);
  return book.add("people", "consumption", -eatenFood(context)).add("spoilage", "loss", -spoilage(context)).lines;
}

export function stoneLines(context: EconomyContext): LedgerLine[] {
  const { campaign, effects } = context;
  const { terrain } = campaign.capital.land;
  const veins = richness(context, "sandstone") * 0.12 + richness(context, "obsidian") * 0.06;
  const book = new LineBook("stone")
    .add("oldQuarry", "base", 20 + campaign.capital.level * 5)
    .add("veins", "base", veins)
    .add("quarry", "building", output(context, "quarry", "stone") * (ROCKY.has(terrain) ? ROCKY_BONUS : 1))
    .add("workshop", "building", output(context, "workshop", "stone"))
    .add("foundry", "building", output(context, "foundry", "stone"))
    .add("understaffed", "bonus", idle(context, "stone"))
    .scale([["refining", effects.refining], ...modifierPercents(context, "stone"), ...crownPercents(context, "craft"), ...upperHand(context)])
    .add("heritage", "base", campaign.economy.heritage.stone ?? 0);
  addFlatModifiers(book, context);
  addRealmLines(book, context);
  return book.lines;
}

export function influenceLines(context: EconomyContext): LedgerLine[] {
  const book = new LineBook("influence").add("throne", "base", 1);
  for (const type of ["palace", "administration", "temple"] as const) book.add(type, "building", output(context, type, "influence"));
  const { ruler, court, campaign } = context;
  book.add("ruler", "other", ruler.influence + legitimacyInfluence(reignOf(campaign.dynasty))).add("court", "other", court.influence);
  addFlatModifiers(book, context);
  addRealmLines(book, context);
  return book.lines;
}

/** Sans gisement dans la province, seuls le marché et les découvertes donnent des cristaux. */
export function crystalLines(context: EconomyContext): LedgerLine[] {
  const book = new LineBook("crystals")
    .add("veins", "base", richness(context, "crystals") * 0.011)
    .scale([["refining", context.effects.refining], ...crownPercents(context, "craft")]);
  addFlatModifiers(book, context);
  addRealmLines(book, context);
  return book.lines;
}

export { richness };
