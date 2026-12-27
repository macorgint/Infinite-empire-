import { WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import { totalEffects } from "@/core/capital/effects";
import { withModifier } from "@/core/economy/modifiers";
import type { Campaign, Character, CompletionEvent, CourtRole, Dynasty, WeekReport } from "@/core/types";
import { promisedPeople, rememberedPeople } from "@/core/empire/duties";
import { birthShare } from "@/core/lineage/household";
import { forgetStrangers, refreshCandidates } from "./court";
import { openDecision } from "./decisions";
import { editCharacter, record, withDynasty } from "./edit";
import { dynastyRandom, growChild } from "./generation";
import { ageHealth, healthStateOf } from "./health";
import { marryRelatives, welcomeChildren } from "./marriage";
import { EXPERIENCE, REIGN_MILESTONES, gainExperience } from "./progression";
import { COURT_ROLES, characterOf, courtiersOf, everyone, isAlive, isRelative, reignOf, rulerOf } from "./query";
import { driftOpinions } from "./relationships";
import { addDeeds, changeStanding, driftStanding } from "./standing";
import { heirOf, openSuccession } from "./succession";
import { ADULT_AGE, ageAt, isAdult, isBirthday } from "./time";

/** Ce que l'économie a accompli pendant la semaine, et que l'histoire peut retenir. */
export interface WeekDeeds {
  report: WeekReport;
  completed: readonly CompletionEvent[];
}

/** Une personne s'éteint : sa charge se libère, son conjoint reste veuf. */
function bury(dynasty: Dynasty, person: Character, week: number): Dynasty {
  const { spouse, id } = person;
  let next = editCharacter(dynasty, id, { deathWeek: week, health: 0 });
  if (spouse) next = editCharacter(next, spouse, { spouse: null });
  const role = COURT_ROLES.find((candidate) => next.court[candidate] === id);
  next = {
    ...next,
    court: role ? { ...next.court, [role]: null } : next.court,
    heirId: next.heirId === id ? null : next.heirId,
    regentId: next.regentId === id ? null : next.regentId,
    candidates: next.candidates.filter((other) => other !== id),
    suitors: next.suitors.filter((other) => other !== id),
  };
  const isRuler = reignOf(dynasty).rulerId === id;
  // Un membre d'une grande maison sans lien avec le trône s'éteint dans l'histoire de sa seule maison.
  if (!isRelative(dynasty, person) && !role && !dynasty.candidates.includes(id) && !next.chronicle.some(({ who }) => who.includes(id))) return next;
  return record(next, week, "death", isRuler || id === rulerOf(dynasty).spouse ? 3 : 2, [id], String(ageAt(person, week)));
}

/** Anniversaires de la semaine : les enfants grandissent, les adultes vieillissent. */
function celebrateBirthdays(dynasty: Dynasty, seed: string, week: number, care: number): Dynasty {
  let next = dynasty;
  const tutor = dynasty.court.scholar;
  for (const { id } of everyone(dynasty)) {
    const person = characterOf(next, id);
    if (!isAlive(person) || !isBirthday(person, week)) continue;
    const age = ageAt(person, week);
    const random = dynastyRandom(seed, `birthday-${week}-${id}`);
    if (age <= ADULT_AGE) {
      const parents = person.parents.map((parent) => characterOf(next, parent));
      const grown = growChild(person, age, random, parents, tutor !== null && characterOf(next, tutor).attributes.scholarship >= 6);
      next = editCharacter(next, id, grown);
      if (age === ADULT_AGE && person.royal) next = record(next, week, "majority", 2, [id]);
      continue;
    }
    const health = ageHealth(person, age, random, care);
    next = editCharacter(next, id, { health });
    const isRuler = id === reignOf(next).rulerId;
    if (health <= 0) {
      if (!isRuler) next = bury(next, characterOf(next, id), week);
      continue;
    }
    if (!isRuler) continue;
    if (healthStateOf(health) !== healthStateOf(person.health) && health < person.health && health < 58) {
      next = record(next, week, "ailing", healthStateOf(health) === "failing" ? 2 : 1, [id], healthStateOf(health));
    } else if (age % 10 === 0) next = record(next, week, "ageing", 1, [id], String(age));
  }
  return next;
}

/** Le règne tire parti des travaux et des bonnes semaines, et porte la trace des mauvaises. */
function rememberWeek(dynasty: Dynasty, week: number, { report, completed }: WeekDeeds): Dynasty {
  let next = dynasty;
  for (const event of completed) {
    if (event.kind === "expanded") {
      next = record(next, week, "cityGrew", 3, [], String(event.level));
      next = gainExperience(addDeeds(changeStanding(next, { prestige: 12, legitimacy: 3 }), { building: 3 }), EXPERIENCE.expanded, week);
      continue;
    }
    const isNew = event.kind === "built";
    // L'histoire retient la première pierre de chaque ouvrage et les plus hauts niveaux.
    const known = next.chronicle.some(({ kind, detail }) => kind === "built" && detail === `${event.type}/1`);
    if ((isNew && !known) || event.level >= 4) next = record(next, week, "built", event.level >= 4 ? 2 : 1, [], `${event.type}/${event.level}`);
    next = gainExperience(addDeeds(changeStanding(next, { prestige: isNew ? 1 : event.level >= 3 ? 2 : 1 }), { building: 1 }), isNew ? EXPERIENCE.built : EXPERIENCE.upgraded, week);
  }
  const { food, water } = report.flows;
  if (food.unmet > 0 || water.unmet > 0) {
    next = changeStanding(next, { reputation: -1 });
    const last = next.chronicle.findLast(({ kind }) => kind === "shortage");
    if (!last || week - last.week > WEEKS_PER_SEASON) next = record(next, week, "shortage", 2, [], water.unmet > 0 ? "water" : "food");
  }
  return next;
}

/** Une saison s'achève : humeurs, légitimité, candidats et étapes du règne. */
function turnSeason(dynasty: Dynasty, seed: string, week: number, satisfaction: number, gold: number, promised: readonly string[]): Dynasty {
  let next = driftStanding(driftOpinions(dynasty), satisfaction);
  next = gainExperience(next, EXPERIENCE.season, week);
  if (gold >= 2_500) next = addDeeds(next, { wealth: 0.5 });
  if (satisfaction >= 68) next = changeStanding(next, { prestige: 1 });
  const seasons = Math.floor((week - reignOf(next).startWeek) / WEEKS_PER_SEASON);
  if (REIGN_MILESTONES.includes(seasons)) next = changeStanding(gainExperience(next, EXPERIENCE.milestone, week), { prestige: 4, legitimacy: 2 });
  next = refreshCandidates(next, seed, week);
  return marryRelatives(next, seed, week, [heirOf(next)?.id ?? "", ...promised]);
}

/** Un régent disparu est remplacé, et une régence s'achève à la majorité du souverain. */
function settleRegency(dynasty: Dynasty, week: number, wasRegency: boolean): Dynasty {
  const ruler = rulerOf(dynasty);
  if (isAdult(ruler, week)) return dynasty.regentId ? { ...dynasty, regentId: null } : dynasty;
  if (!wasRegency || dynasty.regentId) return dynasty;
  const candidates = everyone(dynasty).filter((person) => isAlive(person) && person.id !== ruler.id && isAdult(person, week) && (isRelative(dynasty, person) || courtiersOf(dynasty).includes(person)));
  const regent = candidates.reduce<Character | undefined>((best, person) => (!best || person.opinion > best.opinion ? person : best), undefined);
  if (!regent) return dynasty;
  const court = Object.fromEntries(COURT_ROLES.map((role) => [role, dynasty.court[role] === regent.id ? null : dynasty.court[role]])) as Record<CourtRole, string | null>;
  return record({ ...dynasty, regentId: regent.id, court }, week, "regency", 2, [ruler.id, regent.id]);
}

/**
 * Fait passer la semaine de la dynastie, après celle de l'économie. À la mort du souverain,
 * la succession s'ouvre et le temps s'arrête jusqu'à ce que le joueur l'ait réglée.
 */
export function advanceDynasty(campaign: Campaign, deeds: WeekDeeds): Campaign {
  const { worldSeed, economy, stocks } = campaign;
  const week = weekOf(campaign.day);
  const wasRegency = campaign.dynasty.regentId !== null;
  let dynasty = rememberWeek(campaign.dynasty, week, deeds);
  dynasty = welcomeChildren(dynasty, worldSeed, week, (person) => birthShare({ ...campaign, dynasty }, person));
  dynasty = celebrateBirthdays(dynasty, worldSeed, week, totalEffects(campaign.capital).health);

  const ruler = rulerOf(dynasty);
  if (ruler.health <= 0) {
    dynasty = openSuccession(bury(dynasty, ruler, week), "death", worldSeed, week);
    return withModifier(withDynasty(campaign, dynasty), "mourning", week + 5);
  }
  dynasty = settleRegency(dynasty, week, wasRegency);
  if (week % WEEKS_PER_SEASON === 0) dynasty = forgetStrangers(turnSeason(dynasty, worldSeed, week, economy.satisfaction, stocks.gold, [...promisedPeople(campaign), ...Object.keys(campaign.lineage.wills)]), rememberedPeople(campaign));
  return openDecision(withDynasty(campaign, dynasty));
}
