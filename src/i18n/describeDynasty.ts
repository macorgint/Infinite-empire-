import { ageEntry, lineageEntry } from "./describeLineage";
import { DAYS_PER_WEEK, dateOf } from "@/core/calendar";
import {
  ageAt, ambitionProgress, chanceOf, characterOf, governorOf, regnalNumber, reignOf, rulerOf, seasonsBetween, seesFurther, temperamentOf,
  type ChoiceRefusal, type DynastyMatter, type HealthState,
} from "@/core/dynasty";
import type {
  AmbitionId, BuildingType, Campaign, CapitalLevel, Cast, Character, ChronicleEntry, CourtRole, DecisionChoice, DecisionId, DecisionOutcome, DispatchCategory,
  CouncilActId, Dynasty, DynastyObjectiveId, FactionId, ObjectiveId, RealmBonus, RealmEventId, Reign, ResourceId, TraitId, TreatyKind, WarObjective,
} from "@/core/types";
import { CAPITAL_NAME } from "@/core/world";
import { describeAmounts, list } from "./capitalTexts";
import { decisionTexts } from "./decisionTexts";
import { describeModifier } from "./describeEconomy";
import { formatChange, formatNumber, t } from "./index";
import { elide, languageNow } from "./language";

/** Remplace chaque `{clé}` par sa valeur. Une clé inconnue reste visible : un oubli se voit. */
export const fill = (template: string, values: Readonly<Record<string, string | number>>): string =>
  accord(template.replace(/\{(\w+)\}/g, (hole, key: string) => String(values[key] ?? hole)));
const accord = (text: string): string => (languageNow() === "fr" ? elide(text) : text);

const ROMAN: readonly (readonly [number, string])[] = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
export function roman(value: number): string {
  let rest = value;
  let text = "";
  for (const [size, letters] of ROMAN) for (; rest >= size; rest -= size) text += letters;
  return text;
}

/** Nom complet : un souverain qui reprend un nom reçoit un numéro. */
export function nameOf(dynasty: Dynasty, { id, name }: Pick<Character, "id" | "name">): string {
  const reign = dynasty.reigns.find(({ rulerId }) => rulerId === id);
  const number = reign ? regnalNumber(dynasty, reign) : 1;
  return number > 1 ? `${name} ${roman(number)}` : name;
}
export const nameById = (dynasty: Dynasty, id: string): string => nameOf(dynasty, characterOf(dynasty, id));

/** Saison et année d'une semaine. */
export function describeSeason(week: number): string {
  const { season, year } = dateOf(week * DAYS_PER_WEEK);
  return `${t.seasons[season]}, ${t.date(year).toLowerCase()}`;
}

const signed = (value: number) => formatChange("crystals", value);

export const describeBonus = (bonus: Partial<RealmBonus>): readonly string[] =>
  (Object.entries(bonus) as [keyof RealmBonus, number][]).filter(([, value]) => value !== 0).map(([id, value]) => t.dynasty.bonuses[id](signed(value)));

/* ---------- Décisions ---------- */

const valuesOf = (dynasty: Dynasty, cast: Cast) => ({
  ...Object.fromEntries(Object.entries(cast).map(([role, id]) => [role, nameById(dynasty, id)])),
  ruler: nameOf(dynasty, governorOf(dynasty)), house: dynasty.house,
});

export function describeDecision(dynasty: Dynasty, id: DecisionId, cast: Cast) {
  const values = valuesOf(dynasty, cast);
  const { title, text, choices } = decisionTexts[id];
  return { title: fill(title, values), text: fill(text, values), labelOf: (choice: string) => fill(choices[choice]!.label, values) };
}

/** Conséquences d'une décision, une par ligne, écrites à partir des règles. */
export function describeOutcome(dynasty: Dynasty, cast: Cast, outcome: DecisionOutcome): readonly string[] {
  const { decision, attributes } = t.dynasty;
  const { modifier } = t.economy;
  const { gain, modifiers = [], legitimacy, prestige, reputation, experience, health, opinions = {}, act, study } = outcome;
  return [
    ...(gain ? [decision.gains(describeAmounts(gain))] : []),
    ...modifiers.map(({ id, weeks }) => (weeks === null ? modifier.forever(describeModifier(id)) : modifier.during(describeModifier(id), weeks))),
    ...(legitimacy ? [decision.legitimacy(signed(legitimacy))] : []),
    ...(prestige ? [decision.prestige(signed(prestige))] : []),
    ...(reputation ? [decision.reputation(signed(reputation))] : []),
    ...(experience ? [decision.experience(signed(experience))] : []),
    ...(health ? [decision.health(signed(health))] : []),
    ...Object.entries(opinions).flatMap(([target, change]) => {
      // Une charge vacante n'a personne à contenter.
      const holder = target in dynasty.court ? dynasty.court[target as CourtRole] : null;
      const name = decision.groups[target] ?? (cast[target] ?? holder ? nameById(dynasty, (cast[target] ?? holder)!) : null);
      return name ? [decision.opinion(name, signed(change))] : [];
    }),
    ...(act ? [fill(decision.acts[act], { subject: study ? attributes[study].name.toLowerCase() : "" })] : []),
  ];
}

export interface ChoiceDetails {
  effects: readonly string[];
  gamble: { chance: string; win: readonly string[]; lose: readonly string[] } | null;
  /** Ce que le souverain devine, ou l'aveu qu'il ignore la suite. */
  hidden: string | null;
  temper: { tone: "natural" | "against"; text: string } | null;
}

const traitNames = (traits: readonly TraitId[]) => list.format(traits.map((id) => t.dynasty.traits[id].name.toLowerCase()));

export function describeDecisionChoice(dynasty: Dynasty, cast: Cast, choice: DecisionChoice): ChoiceDetails {
  const { decision, attributes } = t.dynasty;
  const { cost, gamble, veiled, memory, followUp } = choice;
  const { true: natural, against } = temperamentOf(governorOf(dynasty).traits, choice);
  const foreseen = [
    ...(followUp ? [decision.followUp(fill(decisionTexts[followUp.id].title, {}), t.economy.weeks(followUp.weeks))] : []),
    ...(memory ? [decision.memory] : []),
  ];
  const effects = [...(cost ? [decision.costs(describeAmounts(cost))] : []), ...describeOutcome(dynasty, cast, choice)];
  return {
    effects: effects.length > 0 || gamble ? effects : [decision.nothing],
    gamble: gamble
      ? {
          chance: decision.chance(Math.round(chanceOf(dynasty, gamble) * 100), attributes[gamble.attribute].name.toLowerCase()),
          win: describeOutcome(dynasty, cast, gamble.win), lose: describeOutcome(dynasty, cast, gamble.lose),
        }
      : null,
    hidden: !veiled ? null : seesFurther(dynasty) && foreseen.length > 0 ? decision.revealed(list.format(foreseen)) : decision.veiled,
    temper: natural.length > 0 ? { tone: "natural", text: decision.natural(traitNames(natural)) } : against.length > 0 ? { tone: "against", text: decision.against(traitNames(against)) } : null,
  };
}

export function describeChoiceRefusal(dynasty: Dynasty, refusal: ChoiceRefusal): string {
  const { decision, attributes, traits } = t.dynasty;
  if (refusal.reason === "resources") return decision.missing(describeAmounts(refusal.missing));
  const { requirement } = refusal;
  return requirement.kind === "trait"
    ? decision.requires.trait(traits[requirement.id].name.toLowerCase())
    : decision.requires.attribute(attributes[requirement.id].name.toLowerCase(), requirement.min, governorOf(dynasty).attributes[requirement.id]);
}

/* ---------- Chronique ---------- */

const CATEGORY: Partial<Record<ChronicleEntry["kind"], DispatchCategory>> = {
  built: "works", cityGrew: "works", economicGoal: "trade", shortage: "omen", death: "omen", ailing: "omen", crisis: "war",
  warDeclared: "war", warSuffered: "war", victory: "war", defeat: "war", conquest: "war", landLost: "war", revolt: "war", sacked: "war", commander: "war", treaty: "trade",
};

/** Moments ajoutés par l'historien de l'empire : `describeAnnals` les raconte. */
type AnnalKind = "tale" | "reignLegacy" | "noted" | "worldNews" | "milestone";
type HouseEntry = ChronicleEntry & { kind: Exclude<ChronicleEntry["kind"], AnnalKind> };
const ANNAL_KINDS: ReadonlySet<string> = new Set<AnnalKind>(["tale", "reignLegacy", "noted", "worldNews", "milestone"]);
export const isHouseEntry = (entry: ChronicleEntry): entry is HouseEntry => !ANNAL_KINDS.has(entry.kind);

/** Raconte un moment de la maison ou du royaume. Tout vient des faits enregistrés. */
export function describeHouseEntry(dynasty: Dynasty, entry: HouseEntry): { title: string; text: string; category: DispatchCategory } {
  const { entries, accessions, epithets, roles, health, objectives, ambitions } = t.dynasty;
  const { kind, who, detail } = entry;
  const reign = dynasty.reigns.find(({ id }) => id === entry.reignId)!;
  const [name = "", other = "", third = ""] = who.map((id) => nameById(dynasty, id));
  const values = { name, other, third, house: dynasty.house, detail: detail ?? "" };
  const category = CATEGORY[kind] ?? "court";
  const say = ({ title, text }: { title: string; text: string }, more: Readonly<Record<string, string>> = {}) => ({
    category, title: fill(title, { ...values, ...more }), text: fill(text, { ...values, ...more }),
  });
  switch (kind) {
    case "accession":
      return say({ title: entries.accession.title, text: detail === "founding" ? entries.accession.founding : entries.accession.other }, { accession: accessions[detail as Reign["accession"]] });
    case "epithet":
      return say(entries.epithet, { epithet: epithets[detail as keyof typeof epithets].name, reason: epithets[detail as keyof typeof epithets].reason });
    case "appointed":
    case "dismissed":
      return say(entries[kind], { role: roles[detail as CourtRole].name });
    case "built": {
      const [type, level] = detail!.split("/") as [BuildingType, string];
      return say({ title: entries.built.title, text: level === "1" ? entries.built.first : entries.built.level }, { building: t.buildings[type].name, level });
    }
    case "cityGrew":
      return say(entries.cityGrew, { stage: t.capitalStages[Number(detail) as CapitalLevel].name.toLowerCase() });
    case "economicGoal":
      return say(entries.economicGoal, { goal: t.economy.objectives[detail as ObjectiveId].title });
    case "dynastyGoal":
      return say(entries.dynastyGoal, { goal: objectives[detail as DynastyObjectiveId].title });
    case "ambition":
      return say(entries.ambition, { goal: ambitions[detail as AmbitionId].title.toLowerCase() });
    case "ailing":
      return say(entries.ailing, { health: health[detail as HealthState].name.toLowerCase() });
    case "shortage":
      return say(entries.shortage, { resource: t.resources[detail as ResourceId].name.toLowerCase() });
    case "decision": {
      const [id, choice, luck] = detail!.split("/") as [DecisionId, string, "win" | "lose" | undefined];
      const { title, choices } = decisionTexts[id];
      const { past } = choices[choice]!;
      // Les personnes sont rangées dans l'ordre de leurs rôles, tel que l'événement les a citées.
      const names = decisionRoles(id).reduce<Record<string, string>>((all, role, index) => ({ ...all, [role]: who[index] ? nameById(dynasty, who[index]) : "" }), {});
      const more = { ...names, ruler: nameOf(dynasty, characterOf(dynasty, reign.rulerId)) };
      return say({ title, text: typeof past === "string" ? past : past[luck ?? "win"] }, more);
    }
    case "warDeclared": case "warSuffered": case "peace": case "victory": case "defeat": case "conquest": case "landJoined": case "landLost": case "alliance": case "treaty": case "treatyBroken":
    case "vassal": case "submission": case "governor": case "commander": case "factionCrisis": case "factionCalm": case "revolt": case "reform": case "sacked": case "realmEvent": case "generalDefected":
      return say(t.realm.entries[kind], realmValues(entry, name));
    case "age": { const { values: more, ...told } = ageEntry(detail); return say(told, more); }
    case "lineage": { const { values: more, ...told } = lineageEntry(detail); return say(told, more); }
    default:
      return say(entries[kind]);
  }
}

/** Faits d'un moment politique : la chronique garde des noms, pour rester vraie quand un royaume a disparu. */
function realmValues({ kind, detail }: ChronicleEntry, name: string): Readonly<Record<string, string>> {
  const { objectives, peaceEndings, breakers, treaties, factions, acts, events } = t.realm;
  const [a = "", b = "", c = "", d = ""] = (detail ?? "").split("|");
  const values = { a, b, c, capital: CAPITAL_NAME };
  switch (kind) {
    case "warDeclared":
      return { ...values, objective: objectives[b as WarObjective].name.toLowerCase() + (c ? `, ${c}` : "") };
    case "peace":
      return { ...values, ending: peaceEndings[b]! };
    case "conquest":
      return { ...values, b: b || t.realm.freeLand.toLowerCase() };
    case "treaty":
      return { ...values, treaty: treaties[b as TreatyKind].name };
    case "treatyBroken":
      return { ...values, breaker: breakers[c as "us" | "them"](a) };
    case "commander":
      return { ...values, army: t.realm.army(t.realm.ordinals[Number(a) - 1] ?? a) };
    case "factionCrisis":
    case "factionCalm":
      return { ...values, faction: factions[a as FactionId].name.toLowerCase() };
    case "reform":
      return { ...values, act: acts[a as CouncilActId].name };
    case "realmEvent": {
      const { title, choices } = events[a as RealmEventId];
      const names = { k: c, l: d, p: name || t.realm.someone };
      return { ...values, event: fill(title, names), choice: fill(choices[b]!, names).toLowerCase() };
    }
    default:
      return values;
  }
}

/** Rôles cités par un événement, dans l'ordre où la règle les distribue. */
const ROLES: Partial<Record<DecisionId, readonly string[]>> = {
  noblePrivileges: ["noble"], nobleAnger: ["noble"], riskyVenture: ["merchant"], borderRaiders: ["commander"], oldFriend: ["friend"], monument: ["architect"],
  grandRite: ["priest"], spendingWarning: ["treasurer"], slightedCourtier: ["courtier"], rivalMinisters: ["first", "second"], conspiracy: ["plotter"],
  newSchool: ["scholar"], oldArchive: ["scholar"], starOmen: ["priest"], giftedHeir: ["child"], familyQuarrel: ["elder", "younger"], siblingAmbition: ["sibling"],
  consortCause: ["consort"], heirMistake: ["heir"], heirMarriage: ["heir"], nameTheHeir: ["first", "second"], rivalClaim: ["rival"],
};
export const decisionRoles = (id: DecisionId): readonly string[] => ROLES[id] ?? [];

/** Bilan d'un règne, fait de mesures réelles. `closing` manque tant que le règne dure. */
export function describeReign(campaign: Campaign, reign: Reign): readonly string[] {
  const { dynasty, capital, day } = campaign;
  const { story, accessions, ambitions, epithets, seasons, years } = t.dynasty;
  const ruler = characterOf(dynasty, reign.rulerId);
  const name = nameOf(dynasty, ruler);
  const until = reign.endWeek ?? day / DAYS_PER_WEEK;
  const { opening, closing } = reign;
  const now = closing ?? { population: capital.population, capitalLevel: capital.level };
  const ofReign = dynasty.chronicle.filter(({ reignId }) => reignId === reign.id);
  const count = (kind: ChronicleEntry["kind"], test: (entry: ChronicleEntry) => boolean = () => true) => ofReign.filter((entry) => entry.kind === kind && test(entry)).length;
  const children = count("birth", ({ who }) => who[1] === ruler.id || who[2] === ruler.id) + count("adoption", ({ who }) => who[1] === ruler.id);
  const decisions = count("decision");
  const ambition = fill(reign.ambition.done ? story.ambitionDone : story.ambitionLost, { goal: ambitions[reign.ambition.id].title.toLowerCase() });
  return [
    fill(story.opened, { name, age: years(ageAt({ ...ruler, deathWeek: null }, reign.startWeek)), accession: accessions[reign.accession] }),
    fill(reign.endWeek === null ? story.ruling : story.ruled, { length: seasons(seasonsBetween(reign.startWeek, until)) }),
    fill(story.grew, { before: formatNumber(opening.population), after: formatNumber(now.population) }) +
      (now.capitalLevel > opening.capitalLevel ? fill(story.levels, { before: opening.capitalLevel, after: now.capitalLevel }) : "") + ".",
    ...(decisions > 0 ? [fill(story.decisions, { count: decisions })] : []),
    ...(children > 0 ? [children === 1 ? story.child : fill(story.children, { count: children })] : []),
    ...(reign.ambition.done || reign.end ? [ambition] : []),
    ...(reign.end ? [fill(story.ended[reign.end], { name, age: ageAt({ ...ruler, deathWeek: null }, until) })] : []),
    ...(reign.epithet ? [fill(story.named, { name, epithet: epithets[reign.epithet].name, reason: epithets[reign.epithet].reason })] : []),
  ];
}

export function describeAmbition(campaign: Campaign): { title: string; text: string; value: number; target: number; done: boolean } {
  const reign = reignOf(campaign.dynasty);
  const { id, target, done } = reign.ambition;
  const { title, text } = t.dynasty.ambitions[id];
  return { title, text: text(formatNumber(target)), value: done ? target : Math.min(target, Math.floor(ambitionProgress(campaign, reign))), target, done };
}

/** Première phrase de la biographie : l'histoire d'avant le palais. */
export const describeOrigin = (dynasty: Dynasty, character: Character): string => fill(t.dynasty.origins[character.origin], { name: character.name });

export function describeMatter(dynasty: Dynasty, matter: DynastyMatter): { title: string; text: string } {
  const { matters, roles, years } = t.dynasty;
  const { title, text } = matters[matter.kind];
  const values: Record<string, string | number> = { ruler: nameOf(dynasty, rulerOf(dynasty)) };
  if ("who" in matter) values.name = nameOf(dynasty, matter.who);
  if ("years" in matter) values.years = years(Math.max(1, matter.years ?? 1));
  if ("value" in matter) values.value = matter.value;
  if (matter.kind === "vacant") Object.assign(values, { role: roles[matter.role].name, count: t.dynasty.matter.offices(matter.count) });
  if (matter.kind === "decision" && dynasty.decision) return { title: describeDecision(dynasty, dynasty.decision.id, dynasty.decision.cast).title, text };
  return { title: fill(title, values), text: fill(text, values) };
}
