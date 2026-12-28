import type { LineageCounselId } from "@/core/advisor";
import type { CourtReaction } from "@/core/ages";
import type { LineageRefusal } from "@/state/lineageActs";
import type { AgeId, AgeMeasure, AttributeId, BuildingType, GoalId, HistoricPath, InheritanceId, InstitutionId, OpeningReason, TermId, TitleId, TraditionId, UnionEnd, UnionKind, WorkId } from "@/core/types";
import { ageTexts } from "./ageTexts";
import { cityTexts } from "./cityTexts";
import { inText } from "./inText";
import { lineageTexts } from "./lineageTexts";
import { describeAmounts } from "./capitalTexts";
import { fillNames } from "./fillNames";
import { formatNumber, t } from ".";

type Told = { title: string; text: string };
const pieces = (detail: string | null) => (detail ?? "").split("|") as [string, string?, string?, string?];

/** Un ouvrage, qu'il soit de la ville ou de la couronne. */
export const nameOfWork = (type: WorkId | BuildingType): string => (type in cityTexts.works ? cityTexts.works[type as WorkId].name : t.buildings[type as BuildingType].name);

/** Raconte un moment des âges : gabarit et noms à y placer. */
export function ageEntry(detail: string | null): Told & { values: Readonly<Record<string, string>> } {
  const [kind, a = "", b = "", c = ""] = pieces(detail);
  const { entries, ages, institutions, paths } = ageTexts;
  if (kind === "monument") return { ...entries.monument, values: { work: nameOfWork(a as WorkId), place: b } };
  const values = { age: ages[a as AgeId].name, institution: institutions[b as InstitutionId]?.name ?? "", path: c ? paths[c as HistoricPath].text : "" };
  return { ...(kind === "institution" ? entries.institution : entries.proclaimed), values };
}

/** Raconte un moment des lignées. */
export function lineageEntry(detail: string | null): Told & { values: Readonly<Record<string, string>> } {
  const [kind, a = "", b = ""] = pieces(detail);
  const { entries, traditions, inheritances, terms, titles, openings, unionKinds, unionEnds } = lineageTexts;
  switch (kind) {
    case "tradition": return { ...entries.tradition, values: { a: traditions[a as TraditionId].name } };
    case "inheritance": return { ...entries.inheritance, values: { a: inText(inheritances[a as InheritanceId].name) } };
    case "vowBroken": return { ...entries.vowBroken, values: { a: inText(terms[a as TermId].name), b } };
    case "title": return { ...entries.title, values: { a: titles[a as TitleId].name } };
    case "throneOpen": return { ...entries.throneOpen, values: { a, b: openings[b as OpeningReason] } };
    case "union": return { ...entries.union, values: { a: unionKinds[a as UnionKind].name, b } };
    case "unionEnd": return a === "integrated" ? { ...entries.integrated, values: { a, b } } : { ...entries.unionEnd, values: { a: unionEnds[a as UnionEnd], b } };
    default: return { ...entries[kind as "residence" | "natural" | "affairKnown" | "childKnown" | "childDenied" | "legitimised" | "acknowledged" | "holding" | "revoked" | "houseRisen" | "houseFallen" | "houseEnnobled" | "claimRejected" | "backedHeir" | "integration" | "royalWedding"], values: { a, b } };
  }
}

/** Une nouvelle du monde sur les âges et les couronnes. `values` porte déjà les noms des royaumes. */
export function tellLineageNews(kind: "newAge" | "ageReaction" | "throneContested" | "crownsUnited" | "unionEnded", detail: string, values: Readonly<Record<string, string>>): string {
  const [a, b = ""] = pieces(detail);
  const { news, reactions, ages } = ageTexts;
  const say = lineageTexts.news;
  switch (kind) {
    case "newAge": return fillNames(news.newAge, { ...values, age: ages[a as AgeId].name });
    case "ageReaction": return fillNames(news.reaction, { ...values, age: ages[a as AgeId].name, reaction: reactions[b as CourtReaction] });
    case "throneContested": return fillNames(say.throneContested, { ...values, reason: lineageTexts.openings[a as OpeningReason] });
    case "crownsUnited": return fillNames(say.crownsUnited, { ...values, kind: inText(lineageTexts.unionKinds[a as UnionKind].name) });
    case "unionEnded": return fillNames(say.unionEnded, { ...values, how: lineageTexts.unionEnds[a as UnionEnd] });
  }
}

/** Une note du registre sur les lignées. */
export function tellLineageNote(params: Readonly<Record<string, string | number>>): string {
  const { notes, goals, terms, openings, unionKinds, unionEnds } = lineageTexts;
  // Un lien porte sa sorte à part : chacune a sa phrase.
  const event = (params.event === "tie" ? `tie${params.kind === "rival" ? "Rival" : params.kind === "ally" ? "Ally" : "Friend"}` : params.event) as keyof typeof notes;
  const more: Record<string, string> = {};
  if (event === "goalMet" || event === "goalLost") more.goal = inText(goals[params.goal as GoalId].name);
  if (event === "goalLost") more.next = inText(goals[params.next as GoalId].name);
  if (event === "vowKept" || event === "vowBroken") more.term = inText(terms[params.term as TermId].name);
  if (event === "throneOpen") more.reason = openings[params.reason as OpeningReason];
  if (event === "union") more.kind = unionKinds[params.kind as UnionKind].name;
  if (event === "unionEnd") more.how = unionEnds[params.how as UnionEnd];
  return fillNames(notes[event], { ...params, ...more });
}

export function describeLineageRefusal({ area, refusal }: LineageRefusal): string {
  if (refusal.reason === "resources") return t.refusals.missing(describeAmounts(refusal.missing));
  return area === "age" ? ageTexts.refusals[refusal.reason] : lineageTexts.refusals[refusal.reason];
}

/** Un conseil sur les âges ou les familles : la situation, la raison et l'action. */
export function tellLineageCounsel(id: LineageCounselId, params: Readonly<Record<string, string | number>>): { title: string; text: string; why: string; go: string } {
  const { counsel, terms, openings } = lineageTexts;
  const more: Record<string, string> = Object.fromEntries(Object.entries(params).map(([key, value]) => [key, typeof value === "number" ? formatNumber(value) : value]));
  if (params.age) more.age = ageTexts.ages[params.age as AgeId].name;
  if (params.need) more.need = ageTexts.measures[params.need as AgeMeasure];
  if (params.term) more.term = inText(terms[params.term as TermId].name);
  if (params.reason) more.reason = openings[params.reason as OpeningReason];
  if (params.attribute) more.attribute = t.dynasty.attributes[params.attribute as AttributeId].name.toLowerCase();
  const { title, text, why, go } = counsel[id];
  return { title: fillNames(title, more), text: fillNames(text, more), why, go };
}
