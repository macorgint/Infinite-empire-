import { DAYS_PER_SEASON, DAYS_PER_WEEK, weekOf } from "@/core/calendar";
import { ADULT_AGE, WEEKS_PER_LIFE_YEAR, ageAt } from "@/core/dynasty";
import { armiesOf, marchBoost, weeksToArrive } from "@/core/realm";
import { daysToLearn } from "@/core/research";
import type { Campaign, JournalLink } from "@/core/types";

export type UpcomingKind = "building" | "expansion" | "army" | "majority" | "season" | "expedition" | "tech" | "caravan" | "contract" | "smuggling" | "wedding" | "route" | "council";

/** Un moment déjà prévu : la barre du temps l'annonce avant qu'il n'arrive. */
export interface Upcoming {
  id: string;
  kind: UpcomingKind;
  day: number;
  params: Readonly<Record<string, string | number>>;
  link: JournalLink | null;
}

const closeOf = (campaign: Campaign, weeks: number) => (weekOf(campaign.day) + weeks) * DAYS_PER_WEEK;

/** Moments à venir, du plus proche au plus lointain. Rien d'incertain n'y figure : ni mort, ni guerre, ni hasard. */
export function listUpcoming(campaign: Campaign): readonly Upcoming[] {
  const { capital, realm, dynasty, day } = campaign;
  const week = weekOf(day);
  const list: Upcoming[] = [];
  for (const { id, type, project } of capital.buildings) if (project) list.push({ id, kind: "building", day: project.endDay, params: { type, level: project.targetLevel }, link: null });
  if (capital.expansion) list.push({ id: "expansion", kind: "expansion", day: capital.expansion.endDay, params: { level: capital.expansion.targetLevel }, link: null });
  for (const army of armiesOf(realm, realm.playerId)) {
    if (army.route.length === 0) continue;
    const landId = army.route.at(-1)!;
    list.push({ id: army.id, kind: "army", day: closeOf(campaign, weeksToArrive(realm, army, marchBoost(campaign, army))), params: { landId }, link: { to: "land", id: landId } });
  }
  for (const person of Object.values(dynasty.characters)) {
    if (!person.royal || person.deathWeek !== null || ageAt(person, week) !== ADULT_AGE - 1) continue;
    list.push({ id: person.id, kind: "majority", day: (person.birthWeek + ADULT_AGE * WEEKS_PER_LIFE_YEAR) * DAYS_PER_WEEK, params: { name: person.name }, link: { to: "person", id: person.id } });
  }
  for (const { id, stage, returnDay, leaderId } of campaign.exploration.expeditions) if (stage !== "back") list.push({ id, kind: "expedition", day: returnDay, params: { name: dynasty.characters[leaderId]?.name ?? "" }, link: { to: "view", view: "exploration" } });
  for (const { id, answerDay, personId, partner } of campaign.families.proposals) list.push({ id, kind: "wedding", day: answerDay, params: { name: dynasty.characters[personId]?.name ?? "", partner: partner.name }, link: { to: "view", view: "families" } });
  const townOf = (siteId: string) => campaign.atlas.sites[siteId]?.name ?? "";
  for (const { id, stage, arrives, siteId } of campaign.trade.routes) if (stage === "outbound" || stage === "inbound") list.push({ id, kind: "caravan", day: arrives, params: { town: townOf(siteId), stage }, link: { to: "view", view: "trade" } });
  for (const { id, status, isServed, due, good, kingdomId } of campaign.trade.agreements) if (status === "active" && !isServed) list.push({ id, kind: "contract", day: due, params: { good, kingdom: realm.kingdoms[kingdomId]!.name }, link: { to: "view", view: "trade" } });
  for (const { id, arrives, siteId, stage } of campaign.covert.operations) list.push({ id, kind: "smuggling", day: arrives, params: { town: townOf(siteId), stage }, link: { to: "view", view: "covert" } });
  for (const { id, answerBy, kingdomId } of campaign.covert.incidents) if (answerBy !== null) list.push({ id, kind: "smuggling", day: answerBy, params: { kingdom: realm.kingdoms[kingdomId]!.name, stage: "answer" }, link: { to: "view", view: "covert" } });
  for (const { id, ready, siteId } of campaign.trade.routes) if (ready > day) list.push({ id: `ready-${id}`, kind: "route", day: ready, params: { town: townOf(siteId) }, link: { to: "view", view: "trade" } });
  for (const { id, closes, outcome, accusedId } of realm.council.cases) if (outcome === null) list.push({ id, kind: "council", day: closes * DAYS_PER_WEEK, params: { kingdom: realm.kingdoms[accusedId]!.name }, link: { to: "kingdom", id: accusedId } });
  const { current } = campaign.research;
  if (current) list.push({ id: "tech", kind: "tech", day: day + daysToLearn(campaign, current), params: { tech: current }, link: { to: "view", view: "technology" } });
  list.push({ id: "season", kind: "season", day: (Math.floor(day / DAYS_PER_SEASON) + 1) * DAYS_PER_SEASON, params: {}, link: null });
  return list.filter((item) => item.day > day).toSorted((a, b) => a.day - b.day || a.id.localeCompare(b.id));
}
