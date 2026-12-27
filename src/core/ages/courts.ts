import { WEEKS_PER_SEASON } from "@/core/calendar";
import { rulesOf } from "@/core/difficulty";
import { report, withRealm } from "@/core/realm/edit";
import { activeTreaties, foreignKingdoms, kingdomOf, landsOf, realmRandom } from "@/core/realm/query";
import { haveContact } from "@/core/realm/relations";
import type { AgeId, Campaign, CourtAge, Kingdom, KingdomId } from "@/core/types";
import { AGE_IDS, ageAfter, rankOf } from "./definitions";

/*
 * L'âge des autres royaumes. Chacun avance à son pas, d'après ce qu'il est devenu : son savoir, ses terres, ses
 * villes, sa stabilité, ses liens. Son caractère fait le reste, et rien ne lui est donné.
 */

export type CourtFactorId = "knowledge" | "lands" | "cities" | "order" | "ties" | "trouble" | "temper";
/** Points de développement à partir desquels une cour change d'âge. */
export const COURT_STEPS: Readonly<Record<AgeId, number>> = {
  firstCrowns: 0, greatDynasties: 30, monumentalExpansion: 52, imperialConsolidation: 76, scientificAwakening: 102, advancedCivilization: 130, crystalRenaissance: 162,
};
/** Semaines qu'une cour passe au moins dans un âge. */
export const COURT_REST = 5 * WEEKS_PER_SEASON;

const BY_BEHAVIOUR: Readonly<Record<Kingdom["behaviour"], number>> = { ambitious: 1.08, opportunistic: 1.04, diplomatic: 1.04, aggressive: 1, cautious: 0.96, isolationist: 0.88 };
const BY_GOVERNMENT: Readonly<Record<Kingdom["government"], number>> = { absoluteMonarchy: 1.02, nobleMonarchy: 1, theocracy: 0.98, militaryKingdom: 0.96, merchantRepublic: 1.05, tribalConfederation: 0.92 };

export function courtFactors(campaign: Campaign, id: KingdomId): readonly { id: CourtFactorId; points: number }[] {
  const { realm } = campaign;
  const { techs, stability, crisisUntil, behaviour, government } = kingdomOf(realm, id);
  const lands = landsOf(realm, id);
  const treaties = activeTreaties(realm, id);
  const base = [
    { id: "knowledge" as const, points: techs.length * 1.25 }, { id: "lands" as const, points: Math.min(24, lands.length * 1.6) }, { id: "cities" as const, points: Math.min(40, lands.reduce((sum, { development, infrastructure }) => sum + development * 1.5 + infrastructure / 60, 0)) },
    { id: "order" as const, points: (stability - 50) * 0.16 }, { id: "ties" as const, points: Math.min(8, treaties.length * 1.4) }, { id: "trouble" as const, points: crisisUntil !== null ? -8 : 0 },
  ];
  const sum = base.reduce((total, { points }) => total + points, 0);
  return [...base, { id: "temper" as const, points: sum * (BY_BEHAVIOUR[behaviour] * BY_GOVERNMENT[government] - 1) }].map(({ id: factor, points }) => ({ id: factor, points: Math.round(points) })).filter(({ points }) => points !== 0);
}
export const courtScore = (campaign: Campaign, id: KingdomId): number => courtFactors(campaign, id).reduce((sum, { points }) => sum + points, 0);

/** Âge que le développement d'une cour soutient, sans tenir compte du temps. */
export const supportedAge = (campaign: Campaign, id: KingdomId): AgeId => { const score = courtScore(campaign, id); return AGE_IDS.findLast((age) => score >= COURT_STEPS[age]) ?? "firstCrowns"; };

/** Donne à chaque cour l'âge que son état justifie : au premier jour, elles sont toutes dans le premier. */
export const surveyCourts = (campaign: Campaign, week: number, isNew: boolean): Readonly<Record<KingdomId, CourtAge>> =>
  Object.fromEntries(foreignKingdoms(campaign.realm).map(({ id }) => [id, { id: isNew ? "firstCrowns" : supportedAge(campaign, id), since: week }] as const));

/** Une fois par saison, chaque cour qui a mûri entre dans l'âge suivant, un seul à la fois. */
export function advanceCourtAges(campaign: Campaign, week: number): Campaign {
  if (week % WEEKS_PER_SEASON !== 4) return campaign;
  let next = campaign;
  for (const { id, fallenWeek, name } of foreignKingdoms(campaign.realm)) {
    const court = next.ages.courts[id] ?? { id: "firstCrowns", since: week };
    const target = ageAfter(court.id);
    if (!next.ages.courts[id]) next = { ...next, ages: { ...next.ages, courts: { ...next.ages.courts, [id]: court } } };
    if (fallenWeek !== null || !target || week - court.since < COURT_REST / Math.max(0.6, rulesOf(campaign).research.pace) || courtScore(next, id) < COURT_STEPS[target]) continue;
    // Une cour prête attend encore le bon moment : elles ne changent pas toutes d'âge la même semaine.
    if (!realmRandom(campaign.worldSeed, `age-${id}-${week}`).chance(0.45)) continue;
    next = { ...next, ages: { ...next.ages, courts: { ...next.ages.courts, [id]: { id: target, since: week } } } };
    const isKnown = haveContact(next.realm, next.realm.playerId, id);
    const isAhead = rankOf(target) > next.ages.log.length;
    next = withRealm(next, report(next.realm, week, "newAge", "politics", { weight: isKnown && isAhead ? 2 : 1, tone: "plain", kingdoms: [id], detail: `${target}|${name}` }));
  }
  return next;
}
