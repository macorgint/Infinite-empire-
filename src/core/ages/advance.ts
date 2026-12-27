import { weekOf } from "@/core/calendar";
import { note } from "@/core/journal";
import type { Ages, Campaign } from "@/core/types";
import { ageAfter, ageDefinition } from "./definitions";
import { advanceCourtAges, surveyCourts } from "./courts";
import { needsFor, outlook } from "./needs";
import { pathSince } from "./identity";
import { FIRST_AGE, currentAge } from "./state";

/** Une semaine de l'histoire longue : le trône apprend qu'un âge est à sa portée, et les autres cours avancent. */
export function advanceAges(campaign: Campaign): Campaign {
  const week = weekOf(campaign.day);
  const next = advanceCourtAges(campaign, week);
  const { next: age, ready } = outlook(next);
  if (!age || !ready || next.ages.heralded === age) return next;
  return note({ ...next, ages: { ...next.ages, heralded: age } }, "ageReady", { weight: 2, tone: "good", params: { age }, link: { to: "view", view: "ages" }, key: `age-${age}` });
}

/** Premier jour d'une partie neuve. */
export const beginAges = (campaign: Campaign): Campaign => ({ ...campaign, ages: { ...FIRST_AGE, courts: surveyCourts(campaign, 0, true) } });

/**
 * Une partie d'avant les âges reçoit celui que son développement soutient déjà. Le temps passé compte comme de la
 * maturité ; aucune cérémonie n'est inventée, et chaque institution reste à choisir.
 */
export function inferAges(campaign: Campaign): Campaign {
  const week = weekOf(campaign.day);
  let ages: Ages = { ...FIRST_AGE, courts: surveyCourts(campaign, week, false) };
  for (;;) {
    const id = ageAfter(ages.log.at(-1)!.id);
    if (!id) break;
    const needs = needsFor({ ...campaign, ages }, id).filter((need) => need.id !== "maturity");
    const isMature = week >= ages.log.length * 36;
    const { choose } = ageDefinition(id);
    // La technique des lignées n'existait pas encore : elle ne peut pas manquer à une ancienne partie.
    const isBuilt = needs.every(({ kind, met, id: measured }) => kind === "path" || met || measured === "keyTechs") && needs.filter(({ kind, met }) => kind === "path" && met).length >= choose;
    if (!isMature || !isBuilt) break;
    ages = { ...ages, log: [...ages.log, { id, week, institution: null, path: pathSince(campaign, 0), inferred: true, ruler: null }] };
  }
  return { ...campaign, ages };
}

export const ageStart = (campaign: Campaign): number => currentAge(campaign).week;
