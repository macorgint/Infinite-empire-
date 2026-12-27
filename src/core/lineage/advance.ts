import { WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import { dynastyRandom } from "@/core/dynasty/generation";
import { everyone, isAlive } from "@/core/dynasty/query";
import { ageAt } from "@/core/dynasty/time";
import { bondBetween } from "@/core/families/bonds";
import { isMarriageable, matchesFor, wed } from "@/core/families/matches";
import type { Campaign } from "@/core/types";
import { advanceCourts, createCourts } from "./courts";
import { keepCustoms, willOf } from "./household";
import { driftRepute, pursueGoals } from "./life";
import { tendHouses } from "./nobility";
import { compatibilityOf } from "./registry";
import { whisper } from "./secrets";
import { withLineage } from "./state";
import { weighVows } from "./terms";
import { weaveTies } from "./ties";
import { advanceUnions, watchThrones } from "./unions";

/** Un proche à qui le trône laisse le choix finit par choisir. Personne d'autre ne décide pour lui. */
function followHearts(campaign: Campaign, week: number): Campaign {
  let next = campaign;
  for (const [id, will] of Object.entries(campaign.lineage.wills)) {
    const person = next.dynasty.characters[id];
    if (!person || (will !== "free" && will !== "encouraged") || !isMarriageable(next, person)) continue;
    if (!dynastyRandom(next.worldSeed, `heart-${id}-${week}`).chance(will === "free" ? 0.28 : 0.2)) continue;
    const scene = next;
    const [chosen] = matchesFor(next, id).filter(({ kingdomId }) => kingdomId === null)
      .map((match) => ({ match, score: compatibilityOf(scene, person, match.partner) + bondBetween(scene, id, match.partner.id).value * 0.6 + (will === "encouraged" ? (scene.families.houses[match.houseId!]?.prestige ?? 0) * 0.4 : 0) }))
      .toSorted((a, b) => b.score - a.score || a.match.partner.id.localeCompare(b.match.partner.id));
    if (chosen && chosen.score >= 52) next = wed(next, { personId: id, ...chosen.match, byHeart: true });
  }
  const wills = Object.fromEntries(Object.entries(next.lineage.wills).filter(([id]) => { const person = next.dynasty.characters[id]; return person && isAlive(person) && !person.spouse && ageAt(person, week) < 63; }));
  return Object.keys(wills).length === Object.keys(next.lineage.wills).length ? next : withLineage(next, { wills });
}

/** Fait passer la semaine des lignées, après celle des familles et des royaumes. Rien n'y bouge pendant une succession. */
export function advanceLineage(campaign: Campaign): Campaign {
  const week = weekOf(campaign.day);
  let next = advanceUnions(watchThrones(campaign, week), week);
  if (next.dynasty.succession) return next;
  next = weighVows(next, week);
  if (week % WEEKS_PER_SEASON !== 0) return next;
  next = withLineage(next, { courts: advanceCourts(next, week) });
  next = whisper(followHearts(weaveTies(next, week), week), week);
  next = driftRepute(pursueGoals(next, week));
  return keepCustoms(tendHouses(next, week), week);
}

/** Premier jour : les familles étrangères prennent place, et les trônes connus servent de repère. */
export const beginLineage = (campaign: Campaign): Campaign => withLineage(campaign, {
  courts: createCourts(campaign.worldSeed, campaign.realm, weekOf(campaign.day)),
  thrones: Object.fromEntries(Object.values(campaign.realm.kingdoms).filter(({ id, fallenWeek }) => id !== campaign.realm.playerId && fallenWeek === null).map(({ id, reigns }) => [id, reigns] as const)),
});
