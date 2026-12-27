import { weekOf } from "@/core/calendar";
import { reignOf } from "@/core/dynasty";
import { scoreBetween } from "@/core/realm";
import { readChoice, taleRule } from "@/core/story";
import type { Campaign, Legacy, StoryChoice, StoryEffects, Tale, TaleId } from "@/core/types";
import { CAPITAL_NAME } from "@/core/world/capital";
import { describeAmounts, list } from "./capitalTexts";
import { fill, nameOf } from "./describeDynasty";
import { describeRealmChoice, kingdomName, landName } from "./describeRealm";
import { formatAmount, formatNumber, formatSigned, t } from "./index";
import { storyTexts as text } from "./storyTexts";

type Names = Readonly<Record<string, string>>;
/** Un récit peut n'avoir ni personne ni province en vue : la phrase garde alors un sens. */
const valuesOf = (names: Names): Names => ({ kingdom: "", house: "", ...names, land: names.land ?? CAPITAL_NAME, person: names.person ?? text.someone, capital: CAPITAL_NAME });
/** Une phrase qui commence par « votre émissaire » garde sa majuscule. */
const say = (template: string, names: Names): string => {
  const told = fill(template, valuesOf(names));
  return told.charAt(0).toUpperCase() + told.slice(1);
};

/** Ce que l'histoire garde d'une réponse. */
const pastOf = (kind: TaleId, stage: string, choice: string, luck: string | undefined, names: Names): string => {
  const [, win, lose] = text.tales[kind].stages[stage]!.choices[choice]!;
  return say(luck === "lose" && lose ? lose : win, names);
};

export const taleTitle = (kind: TaleId, names: Names): string => say(text.tales[kind].title, names);
export const tellTale = (_campaign: Campaign, kind: TaleId, stage: string, choice: string, luck: string, names: Names) => ({ title: taleTitle(kind, names), text: pastOf(kind, stage, choice, luck, names) });

/** Récit ouvert, tel que la fenêtre le raconte. */
export function describeTale(campaign: Campaign, tale: Tale) {
  const { kind, stage, path } = tale;
  const names = { ...tale.cast.names, ...(tale.cast.characterId && campaign.dynasty.characters[tale.cast.characterId] ? { person: nameOf(campaign.dynasty, campaign.dynasty.characters[tale.cast.characterId]!) } : {}) };
  const { heading, text: story, choices } = text.tales[kind].stages[stage]!;
  return {
    title: taleTitle(kind, names), heading: say(heading, names), text: say(story, names), part: text.stage(path.length + 1), category: text.categories[taleRule(kind).category],
    labelOf: (choice: string) => say(choices[choice]![0], names),
    earlier: path.map((step) => { const [past, choice, luck] = step.split(":") as [string, string, string | undefined]; return pastOf(kind, past, choice, luck, names); }),
  };
}

/** Effets d'une réponse, une ligne par effet, écrits à partir des règles. */
function describeEffects(effects: StoryEffects, names: Names): readonly string[] {
  const values = valuesOf(names);
  const { house, insight, suspicion, supply } = effects;
  const own = [
    ...(house ? [text.effects.house(formatSigned(house), values.house!)] : []), ...(insight ? [text.effects.insight(formatSigned(insight))] : []),
    ...(suspicion ? [text.effects.suspicion(formatSigned(suspicion), values.kingdom!)] : []), ...(supply ? [text.effects.supply(formatSigned(supply))] : []),
  ];
  const known = describeRealmChoice(effects, { k: values.kingdom!, p: values.person! });
  return own.length > 0 && known.length === 1 && known[0] === t.realm.government.nothing ? own : [...known, ...own];
}
const describeLegacyLine = ({ legacy }: StoryEffects): readonly string[] => (legacy ? [text.leaves(text.legacies[legacy.id].name, t.economy.weeks(legacy.weeks))] : []);

export interface TaleChoiceText { now: readonly string[]; later: readonly string[]; gamble: { chance: string; win: string; lose: string } | null }

export function describeTaleChoice(campaign: Campaign, tale: Tale, choice: StoryChoice): TaleChoiceText {
  const { plain, win, lose, chance } = readChoice(campaign, choice);
  const { names } = tale.cast;
  const cost = choice.cost ? [t.realm.government.costs(describeAmounts(choice.cost))] : [];
  const effects = describeEffects(plain, names);
  const isEmpty = effects.length === 1 && effects[0] === t.realm.government.nothing;
  const goesOn = plain.next || win?.next || lose?.next;
  // Une chance peut clore le récit d'un côté et le poursuivre de l'autre : chaque issue le dit alors elle-même.
  const isSplit = !plain.next && win && lose && Boolean(win.next) !== Boolean(lose.next);
  const told = (outcome: StoryEffects) => [...describeEffects(outcome, names), ...describeLegacyLine(outcome), ...(isSplit ? [outcome.next ? text.continues : text.ends] : [])].join(". ");
  return {
    now: [...cost, ...(isEmpty && (cost.length > 0 || choice.gamble) ? [] : effects)],
    later: [...describeLegacyLine(plain), ...(isSplit ? [] : [goesOn ? text.continues : text.ends])],
    gamble: choice.gamble && win && lose ? { chance: text.chance(Math.round(chance! * 100), t.dynasty.attributes[choice.gamble.attribute].name.toLowerCase()), win: told(win), lose: told(lose) } : null,
  };
}

const attitudeOf = (stance: number): string => text.attitudes[stance >= 25 ? "warm" : stance > -15 ? "calm" : stance > -45 ? "cold" : "hostile"];

/** Faits réels qui entourent le récit. */
export function describeContext(campaign: Campaign, { kind, cast }: Tale): readonly string[] {
  const { realm, families, stocks, economy, dynasty, covert } = campaign;
  const { context } = text;
  const { category } = taleRule(kind);
  const land = cast.landId ? realm.lands[cast.landId] : undefined;
  const house = cast.houseId ? families.houses[cast.houseId] : undefined;
  const abroad = Object.values(realm.armies).filter((army) => army.kingdomId === realm.playerId && realm.lands[army.landId]?.ownerId !== realm.playerId);
  return [
    ...(kind === "crystalConspiracy" || kind === "greatBreakthrough" ? [context.crystals(formatAmount("crystals", stocks.crystals))] : []),
    ...(house ? [context.house(house.name, attitudeOf(house.stance))] : []),
    ...(cast.kingdomId ? [context.relation(kingdomName(realm, cast.kingdomId), formatSigned(scoreBetween(campaign, realm.playerId, cast.kingdomId)))] : []),
    ...(category === "summat" && cast.kingdomId ? [context.suspicion(kingdomName(realm, cast.kingdomId), formatNumber(covert.suspicion[cast.kingdomId] ?? 0))] : []),
    ...(land ? [context.land(landName(realm, land.id), formatNumber(land.stability), formatNumber(land.integration))] : []),
    ...(category === "population" || category === "economic" ? [context.satisfaction(formatNumber(economy.satisfaction))] : []),
    ...(kind === "distantArmy" && abroad.length > 0 ? [context.supply(formatNumber(Math.min(...abroad.map(({ supply }) => supply))))] : []),
    ...(category === "dynastic" || category === "political" ? [context.legitimacy(formatNumber(reignOf(dynasty).legitimacy))] : []),
  ];
}

/** Trace d'une décision passée : ce qu'elle est, qui elle touche et ce qu'elle fait encore. */
export function describeLegacy(campaign: Campaign, { kind, cast, until }: Legacy) {
  const { name, text: about } = text.legacies[kind];
  const who = Object.entries(cast.names).filter(([role]) => role !== "person").map(([, value]) => value);
  return { name, about, who: who.length > 0 ? list.format(who) : null, left: until === null ? null : text.marks.until(t.economy.weeks(Math.max(1, until - weekOf(campaign.day)))) };
}
