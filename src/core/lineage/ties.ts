import { WEEKS_PER_SEASON } from "@/core/calendar";
import { everyone, isAlive, reignOf } from "@/core/dynasty/query";
import { changeOpinion } from "@/core/dynasty/relationships";
import { ageAt } from "@/core/dynasty/time";
import { affinity } from "@/core/dynasty/traits";
import { bondBetween, bondKey, rememberBond } from "@/core/families/bonds";
import { greatHouses } from "@/core/families/houses";
import { note } from "@/core/journal";
import type { Campaign, Character, CharacterId, Tie, TieKind } from "@/core/types";
import { withLineage } from "./state";

/*
 * Amis, rivaux, alliés, maîtres. Un lien nommé naît de ce que deux personnes sont et ont vécu : il porte la raison
 * qui a le plus pesé. Il dure plus longtemps que l'humeur qui l'a créé, puis se défait si elle disparaît.
 */

const TIES_EACH = 4;
const TIES_KEPT = 90;

export const tiesOf = ({ lineage }: Pick<Campaign, "lineage">, id: CharacterId): readonly Tie[] => lineage.ties.filter(({ a, b }) => a === id || b === id);
export const tieBetween = ({ lineage }: Pick<Campaign, "lineage">, a: CharacterId, b: CharacterId, kind?: TieKind): Tie | null =>
  lineage.ties.find((tie) => ((tie.a === a && tie.b === b) || (tie.a === b && tie.b === a)) && (!kind || tie.kind === kind)) ?? null;

export function bindTie(campaign: Campaign, tie: Tie): Campaign {
  if (tie.a === tie.b || !campaign.dynasty.characters[tie.a] || !campaign.dynasty.characters[tie.b]) return campaign;
  const others = campaign.lineage.ties.filter(({ a, b }) => bondKey(a, b) !== bondKey(tie.a, tie.b));
  return withLineage(campaign, { ties: [...others, tie].slice(-TIES_KEPT) });
}
export const breakTie = (campaign: Campaign, a: CharacterId, b: CharacterId): Campaign => withLineage(campaign, { ties: campaign.lineage.ties.filter((tie) => bondKey(tie.a, tie.b) !== bondKey(a, b)) });

/** Raison la plus lourde d'un lien, prise dans ce que les deux personnes ont vécu. */
const reasonOf = (campaign: Campaign, a: CharacterId, b: CharacterId, sign: 1 | -1): Tie["reason"] => {
  const factors = bondBetween(campaign, a, b).factors.filter(({ id, points }) => id !== "kin" && Math.sign(points) === sign).toSorted((x, y) => Math.abs(y.points) - Math.abs(x.points));
  const [first] = factors;
  return !first || first.id === "affinity" || first.id === "temper" || first.id === "kin" ? "temper" : first.id;
};

/** Personnes qui se côtoient : la famille, la cour et la tête des grandes maisons. */
function circle(campaign: Campaign, week: number): readonly Character[] {
  const { dynasty, families } = campaign;
  const near = new Set<string>([...Object.values(dynasty.court).flatMap((id) => id ?? []), ...greatHouses(families).flatMap(({ headId, members }) => [headId, ...members.slice(0, 5)])]);
  return everyone(dynasty).filter((person) => isAlive(person) && ageAt(person, week) >= 7 && (person.royal || near.has(person.id)));
}

/** Une fois par saison, des liens se nouent et se défont. */
export function weaveTies(campaign: Campaign, week: number): Campaign {
  const { rulerId } = reignOf(campaign.dynasty);
  const people = circle(campaign, week);
  const known = new Map<string, number>();
  let next = withLineage(campaign, {
    ties: campaign.lineage.ties.filter(({ a, b, kind, since }) => {
      const [one, two] = [campaign.dynasty.characters[a], campaign.dynasty.characters[b]];
      if (!one || !two) return false;
      if (!isAlive(one) || !isAlive(two)) return kind === "mentor" || kind === "love";
      if (kind === "mentor" || kind === "love" || week - since < 4 * WEEKS_PER_SEASON) return true;
      const { value } = bondBetween(campaign, a, b);
      return kind === "rival" ? value < 6 : value > 0;
    }),
  });
  for (const { a, b } of next.lineage.ties) for (const id of [a, b]) known.set(id, (known.get(id) ?? 0) + 1);
  const isFull = (id: CharacterId) => (known.get(id) ?? 0) >= TIES_EACH;
  // Le tour de chacun change de saison en saison : l'examen reste court même dans une grande cour.
  const offset = week / WEEKS_PER_SEASON;
  people.forEach((person, rank) => {
    for (let step = 1; step <= 6; step++) {
      const other = people[(rank + Math.floor(offset) * 3 + step * 5) % people.length]!;
      if (other.id === person.id || isFull(person.id) || isFull(other.id) || person.spouse === other.id || tieBetween(next, person.id, other.id) || Math.abs(ageAt(person, week) - ageAt(other, week)) > 22) continue;
      if (person.parents.includes(other.id) || other.parents.includes(person.id)) continue;
      const isRuler = person.id === rulerId || other.id === rulerId;
      const value = isRuler ? (person.id === rulerId ? other : person).opinion : bondBetween(next, person.id, other.id).value + (affinity(person.traits, other.traits) > 9 ? 4 : 0);
      const isOpen = person.traits.includes("sociable") || other.traits.includes("sociable") ? 4 : 0;
      const isClosed = person.traits.includes("reserved") || other.traits.includes("reserved") ? 6 : 0;
      const kind: TieKind | null = value <= -18 ? "rival" : value + isOpen - isClosed >= (isRuler ? 42 : 22) ? (person.royal !== other.royal && ageAt(person, week) >= 20 && ageAt(other, week) >= 20 ? "ally" : "friend") : null;
      if (!kind) continue;
      const reason = isRuler ? "temper" : reasonOf(next, person.id, other.id, kind === "rival" ? -1 : 1);
      next = bindTie(next, { a: person.id, b: other.id, kind, since: week, reason });
      next = kind === "rival" ? rememberBond(next, person.id, other.id, "rivalry", -8) : isRuler ? { ...next, dynasty: changeOpinion(next.dynasty, person.id === rulerId ? other.id : person.id, 5) } : rememberBond(next, person.id, other.id, "friendship", 9);
      for (const id of [person.id, other.id]) known.set(id, (known.get(id) ?? 0) + 1);
      if (person.royal || other.royal) next = note(next, "lineage", { weight: 1, tone: kind === "rival" ? "bad" : "good", params: { event: "tie", kind, first: person.name, second: other.name }, link: { to: "person", id: person.royal ? person.id : other.id }, key: `tie-${bondKey(person.id, other.id)}` });
    }
  });
  // Un maître et son élève gardent leur lien toute leur vie.
  for (const [id, { mentorId }] of Object.entries(next.families.education)) if (mentorId && next.dynasty.characters[id] && next.dynasty.characters[mentorId] && !tieBetween(next, id, mentorId, "mentor")) next = bindTie(next, { a: mentorId, b: id, kind: "mentor", since: week, reason: "guidance" });
  return next;
}
