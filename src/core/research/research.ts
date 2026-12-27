import { hasReachedAge } from "@/core/ages/state";
import { availablePeople, dutyOf } from "@/core/empire/duties";
import { isAlive } from "@/core/dynasty/query";
import { editHouse, houseOfPerson } from "@/core/families/houses";
import { hasReached } from "@/core/exploration/mysteries";
import { note } from "@/core/journal";
import type { AgeId, Campaign, Character, CharacterId, Funding, MysteryId, Research, TechId } from "@/core/types";
import { gainInsight } from "./insight";
import { knows } from "./effects";
import { scienceRate, teamSlots } from "./science";
import { TECHNOLOGIES, costOfTech, technology } from "./technologies";

export type TechStatus = "done" | "active" | "available" | "locked";
export type TechRefusal = { reason: "known" } | { reason: "techs"; missing: readonly TechId[] } | { reason: "mystery"; mystery: MysteryId } | { reason: "age"; age: AgeId };

const isStudied = ({ exploration }: Pick<Campaign, "exploration">, id: MysteryId): boolean => exploration.mysteries.some((mystery) => mystery.id === id && hasReached(mystery, "investigated"));

/** Ce qui manque pour commencer une technique ; `planned` compte comme déjà acquis. */
export function checkTech(campaign: Campaign, id: TechId, planned: readonly TechId[] = []): TechRefusal | null {
  const { requires, mystery, age } = technology(id);
  if (knows(campaign.research, id)) return { reason: "known" };
  if (age && !hasReachedAge(campaign, age)) return { reason: "age", age };
  const missing = requires.filter((required) => !knows(campaign.research, required) && !planned.includes(required));
  if (missing.length > 0) return { reason: "techs", missing };
  return mystery && !isStudied(campaign, mystery) ? { reason: "mystery", mystery } : null;
}

export const statusOfTech = (campaign: Campaign, id: TechId): TechStatus =>
  knows(campaign.research, id) ? "done" : campaign.research.current === id ? "active" : checkTech(campaign, id) ? "locked" : "available";
export const availableTechs = (campaign: Campaign): readonly TechId[] => TECHNOLOGIES.filter(({ id }) => checkTech(campaign, id) === null).map(({ id }) => id);

const withResearch = (campaign: Campaign, change: Partial<Research>): Campaign => ({ ...campaign, research: { ...campaign.research, ...change } });

export const QUEUE_LIMIT = 6;

/** Lance une recherche. Celle qui était en cours garde ses points et passe en tête de la file. */
export function startResearch(campaign: Campaign, id: TechId): { ok: true; campaign: Campaign } | { ok: false; refusal: TechRefusal } {
  const refusal = checkTech(campaign, id);
  if (refusal) return { ok: false, refusal };
  const { current, queue } = campaign.research;
  if (current === id) return { ok: true, campaign };
  const waiting = [...(current ? [current] : []), ...queue.filter((other) => other !== id)].slice(0, QUEUE_LIMIT);
  return { ok: true, campaign: withResearch(campaign, { current: id, queue: waiting }) };
}

/** Ajoute une technique à la file, avec tout ce qu'il faut apprendre avant elle ; l'en retire si elle y est. */
export function queueResearch(campaign: Campaign, id: TechId): { ok: true; campaign: Campaign } | { ok: false; refusal: TechRefusal } {
  const { current, queue } = campaign.research;
  if (queue.includes(id)) return { ok: true, campaign: withResearch(campaign, { queue: soundQueue(campaign, queue.filter((other) => other !== id)) }) };
  const path = pathTo(campaign, id);
  const early = path.map((step) => technology(step).age).find((age) => age !== null && !hasReachedAge(campaign, age));
  const blocked = path.map((step) => technology(step).mystery).find((mystery) => mystery !== null && !isStudied(campaign, mystery));
  if (path.length === 0) return { ok: false, refusal: { reason: "known" } };
  if (early) return { ok: false, refusal: { reason: "age", age: early } };
  if (blocked) return { ok: false, refusal: { reason: "mystery", mystery: blocked } };
  const wanted = [...queue, ...path.filter((step) => step !== current && !queue.includes(step))];
  if (current === null) return { ok: true, campaign: withResearch(campaign, { current: wanted[0]!, queue: wanted.slice(1, QUEUE_LIMIT + 1) }) };
  return { ok: true, campaign: withResearch(campaign, { queue: wanted.slice(0, QUEUE_LIMIT) }) };
}

/** Techniques à apprendre pour atteindre un but, dans l'ordre. */
export function pathTo(campaign: Campaign, id: TechId): readonly TechId[] {
  const path: TechId[] = [];
  const visit = (step: TechId) => {
    if (knows(campaign.research, step) || path.includes(step)) return;
    technology(step).requires.forEach(visit);
    path.push(step);
  };
  visit(id);
  return path;
}

/** Une file ne garde que ce qui pourra commencer à son tour. */
function soundQueue(campaign: Campaign, queue: readonly TechId[]): readonly TechId[] {
  const planned: TechId[] = campaign.research.current ? [campaign.research.current] : [];
  return queue.filter((id) => {
    if (checkTech(campaign, id, planned)) return false;
    planned.push(id);
    return true;
  });
}

export const fundResearch = (campaign: Campaign, funding: Funding): Campaign => withResearch(campaign, { funding });

/* ---------- Les savants ---------- */

export type TeamRefusal = { reason: "teamFull" } | { reason: "teamBusy" };

/** Personnes libres, de la plus savante à la moins savante. */
export const researchCandidates = (campaign: Campaign): readonly Character[] =>
  availablePeople(campaign).toSorted((a, b) => b.attributes.scholarship - a.attributes.scholarship || a.id.localeCompare(b.id));

export function assignScholar(campaign: Campaign, id: CharacterId): { ok: true; campaign: Campaign } | { ok: false; refusal: TeamRefusal } {
  const { team } = campaign.research;
  if (team.includes(id)) return { ok: true, campaign: withResearch(campaign, { team: team.filter((member) => member !== id) }) };
  if (team.length >= teamSlots(campaign)) return { ok: false, refusal: { reason: "teamFull" } };
  if (!availablePeople(campaign).some((person) => person.id === id)) return { ok: false, refusal: { reason: "teamBusy" } };
  return { ok: true, campaign: withResearch(campaign, { team: [...team, id] }) };
}

/** Un mort, un souverain ou une personne appelée ailleurs quitte les travaux de lui-même. */
const presentTeam = (campaign: Campaign): readonly CharacterId[] => {
  const { team } = campaign.research;
  const present = team.filter((id) => {
    const person = campaign.dynasty.characters[id];
    return person !== undefined && isAlive(person) && dutyOf(campaign, id) === "research";
  });
  return present.length === team.length ? team : present;
};

/* ---------- Le temps ---------- */

/** Part du savoir du terrain consommée chaque jour, au rythme où il aide. */
const INSIGHT_SHARE = 0.2;

/** Un jour de recherche. La suite de la file commence d'elle-même. */
export function advanceResearch(campaign: Campaign): Campaign {
  const team = presentTeam(campaign);
  const next = team === campaign.research.team ? campaign : withResearch(campaign, { team });
  const { current, progress, insight } = next.research;
  if (!current) return next;
  const { daily } = scienceRate(next, current);
  const used = insight > 0 ? Math.min(insight, daily * INSIGHT_SHARE) : 0;
  const points = Math.round(((progress[current] ?? 0) + daily) * 100) / 100;
  const worked = withResearch(next, { progress: { ...progress, [current]: points }, insight: Math.max(0, Math.round((insight - used) * 100) / 100) });
  return points < costOfTech(current) ? worked : completeTech(worked, current);
}

/** Une découverte fait la renommée des savants : leur maison y gagne du poids à la cour. */
function honourTeam(campaign: Campaign): Campaign {
  const { team } = campaign.research;
  let { families } = campaign;
  for (const id of new Set(team.map((member) => houseOfPerson(campaign, member)?.id))) {
    const house = id ? families.houses[id] : undefined;
    if (house && house.kind !== "royal") families = editHouse(families, house.id, { influence: Math.min(100, house.influence + 2), prestige: house.prestige + 3, stance: Math.min(100, house.stance + 2) });
  }
  return families === campaign.families ? campaign : { ...campaign, families };
}

/** Acquiert une technique. Une technique déjà connue ne s'acquiert pas une seconde fois. */
export function completeTech(campaign: Campaign, id: TechId): Campaign {
  const { research, day } = campaign;
  if (knows(research, id)) return campaign;
  const spent = research.progress[id];
  const progress: Partial<Record<TechId, number>> = { ...research.progress };
  delete progress[id];
  const surplus = Math.max(0, (spent ?? 0) - costOfTech(id));
  let next = withResearch(campaign, { done: [...research.done, { id, day }], progress, current: research.current === id ? null : research.current, queue: research.queue.filter((other) => other !== id) });
  const { branch, tier } = technology(id);
  next = note(next, "techDone", { params: { tech: id }, tone: "good", weight: tier >= 4 ? 3 : 2, link: { to: "view", view: "technology" } });
  if (TECHNOLOGIES.every((other) => other.branch !== branch || knows(next.research, other.id))) {
    next = note(gainInsight(next, 60), "branchDone", { params: { branch }, tone: "good", weight: 3, link: { to: "view", view: "technology" } });
  }
  next = honourTeam(next);
  if (next.research.current) return next;
  const [first, ...queue] = soundQueue(next, next.research.queue);
  if (first) return withResearch(next, { current: first, queue, progress: { ...progress, [first]: (progress[first] ?? 0) + surplus } });
  return note(withResearch(next, { queue: [] }), "researchIdle", { weight: 2, link: { to: "view", view: "technology" } });
}
