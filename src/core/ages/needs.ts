import { weekOf } from "@/core/calendar";
import { citiesOf, ownWorks, peopleOf } from "@/core/cities/state";
import { rulesOf } from "@/core/difficulty";
import { reignOf } from "@/core/dynasty/query";
import { housePrestige } from "@/core/dynasty/standing";
import { successionOrder } from "@/core/dynasty/succession";
import { greatHouses } from "@/core/families/houses";
import { hasReached } from "@/core/exploration/mysteries";
import { activeTreaties, landsOf, menOf } from "@/core/realm/query";
import { knows } from "@/core/research/effects";
import { technology } from "@/core/research/technologies";
import type { AgeId, AgeMeasure, AgeNeed, Campaign } from "@/core/types";
import { LANDMARKS, ageAfter, ageDefinition } from "./definitions";
import { currentAge } from "./state";

/** Mesures qui grandissent sans limite : la difficulté les demande plus ou moins hautes. Les notes sur cent ne bougent pas. */
const SCALED: ReadonlySet<AgeMeasure> = new Set<AgeMeasure>(["people", "works", "army", "prestige", "maturity"]);

/** Une seule façon de mesurer chaque chose, lue dans l'état réel de l'empire. */
export function measure(campaign: Campaign, id: AgeMeasure): number {
  const { realm, dynasty, research, exploration, capital, economy, trade, families } = campaign;
  const { playerId } = realm;
  switch (id) {
    case "maturity": return Math.max(0, weekOf(campaign.day) - currentAge(campaign).week);
    case "techs": return research.done.length;
    case "keyTechs": return 0;
    case "knowledge": return research.done.filter((entry) => technology(entry.id).tier >= 3).length;
    case "people": return Math.round(capital.population + citiesOf(campaign, playerId).reduce((sum, city) => sum + peopleOf(city), 0));
    case "cities": return 1 + citiesOf(campaign, playerId).length;
    case "lands": return landsOf(realm, playerId).length;
    case "works": return capital.buildings.reduce((sum, { level }) => sum + level, 0) + ownWorks(campaign).reduce((sum, { level }) => sum + level, 0);
    case "calm": return Math.round(economy.satisfaction);
    case "order": { const lands = landsOf(realm, playerId); return Math.round(lands.reduce((sum, { stability }) => sum + stability, 0) / Math.max(1, lands.length)); }
    case "legitimacy": return Math.round(reignOf(dynasty).legitimacy);
    case "line": return successionOrder(dynasty).length;
    case "army": return Math.round(menOf(realm, playerId));
    case "treaties": return activeTreaties(realm, playerId).length;
    case "routes": return trade.routes.length;
    case "discoveries": return exploration.discoveries.length + exploration.mysteries.filter((mystery) => hasReached(mystery, "investigated")).length;
    case "monuments": return capital.buildings.filter(({ type }) => type === "palace" || type === "temple").reduce((sum, { level }) => sum + level, 0) + ownWorks(campaign).filter(({ type }) => LANDMARKS.includes(type)).reduce((sum, { level }) => sum + level * 2, 0);
    case "prestige": return Math.round(housePrestige(dynasty));
    case "houses": return greatHouses(families).filter(({ stance }) => stance >= 20).length;
  }
}

const roundTo = (value: number) => (value >= 1_000 ? Math.round(value / 100) * 100 : Math.round(value));

/** Ce qu'il faut pour entrer dans un âge, et où en est l'empire. */
export function needsFor(campaign: Campaign, id: AgeId): readonly AgeNeed[] {
  const { foundations, paths, keys } = ageDefinition(id);
  const { demand } = rulesOf(campaign).ages;
  const need = (kind: AgeNeed["kind"]) => ([measured, target]: [string, number]): AgeNeed => {
    const wanted = SCALED.has(measured as AgeMeasure) ? roundTo(target * demand) : target;
    const value = measure(campaign, measured as AgeMeasure);
    return { id: measured as AgeMeasure, kind, value, target: wanted, met: value >= wanted };
  };
  const known = keys?.techs.filter((tech) => knows(campaign.research, tech)).length ?? 0;
  return [
    ...Object.entries(foundations).map(need("foundation")), ...(keys ? [{ id: "keyTechs" as const, kind: "foundation" as const, value: known, target: keys.known, met: known >= keys.known, techs: keys.techs }] : []),
    ...Object.entries(paths).map(need("path")),
  ];
}

export interface AgeOutlook {
  next: AgeId | null;
  needs: readonly AgeNeed[];
  pathsMet: number;
  choose: number;
  /** De 0 à 100. */
  progress: number;
  ready: boolean;
}

/** Où en est l'empire sur le chemin du prochain âge. */
export function outlook(campaign: Campaign): AgeOutlook {
  const next = ageAfter(currentAge(campaign).id);
  if (!next) return { next: null, needs: [], pathsMet: 0, choose: 0, progress: 100, ready: false };
  const needs = needsFor(campaign, next);
  const { choose } = ageDefinition(next);
  const share = ({ value, target }: AgeNeed) => Math.max(0, Math.min(1, value / Math.max(1, target)));
  const foundations = needs.filter(({ kind }) => kind === "foundation");
  const paths = needs.filter(({ kind }) => kind === "path").map(share).toSorted((a, b) => b - a).slice(0, choose);
  const pathsMet = needs.filter(({ kind, met }) => kind === "path" && met).length;
  const parts = [...foundations.map(share), ...paths];
  return { next, needs, pathsMet, choose, progress: Math.floor((parts.reduce((sum, part) => sum + part, 0) / parts.length) * 100), ready: foundations.every(({ met }) => met) && pathsMet >= choose };
}
