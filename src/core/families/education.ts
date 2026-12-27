import { weekOf } from "@/core/calendar";
import { clamp } from "@/core/dynasty/attributes";
import { editCharacter } from "@/core/dynasty/edit";
import { dynastyRandom } from "@/core/dynasty/generation";
import { characterOf, isAlive } from "@/core/dynasty/query";
import { ADULT_AGE, ageAt, isAdult } from "@/core/dynasty/time";
import { fits } from "@/core/dynasty/traits";
import { note } from "@/core/journal";
import type { AttributeId, Campaign, Character, CharacterId, Education, EducationGrade, EducationPath, HouseKind, TraitId } from "@/core/types";
import { availableMentors } from "./mentors";

export const EDUCATION_PATHS: readonly EducationPath[] = ["political", "military", "scientific", "diplomatic", "religious", "economic", "administrative", "courtly", "traditional"];
export const SCHOOL_AGE = 4;

/** Ce que chaque voie forme, et les caractères qu'elle peut éveiller. */
export const PATHS: Readonly<Record<EducationPath, { main: AttributeId; second: AttributeId; traits: readonly TraitId[] }>> = {
  political: { main: "charisma", second: "diplomacy", traits: ["charismatic", "manipulative", "ambitious"] },
  military: { main: "military", second: "administration", traits: ["honourable", "ruthless", "authoritarian"] },
  scientific: { main: "scholarship", second: "administration", traits: ["intelligent", "curious", "innovative"] },
  diplomatic: { main: "diplomacy", second: "charisma", traits: ["diplomatic", "patient", "compassionate"] },
  religious: { main: "charisma", second: "scholarship", traits: ["religious", "compassionate", "traditionalist"] },
  economic: { main: "administration", second: "diplomacy", traits: ["pragmatic", "cautious", "generous"] },
  administrative: { main: "administration", second: "scholarship", traits: ["just", "loyal", "patient"] },
  courtly: { main: "charisma", second: "diplomacy", traits: ["sociable", "charismatic", "proud"] },
  traditional: { main: "administration", second: "military", traits: ["traditionalist", "honourable", "courageous"] },
};
export const DEFAULT_PATH: Readonly<Record<HouseKind, EducationPath>> = { royal: "administrative", noble: "administrative", political: "political", merchant: "economic", military: "military", religious: "religious", provincial: "traditional", scholarly: "scientific", rising: "administrative" };

/** Ce qu'un enfant retiendra chaque année, et pourquoi. */
export function lessonFactors(campaign: Campaign, child: Character, { path, mentorId }: Pick<Education, "path" | "mentorId">): readonly { id: "talent" | "mentor" | "schools" | "temper"; points: number }[] {
  const { main } = PATHS[path];
  const mentor = mentorId ? campaign.dynasty.characters[mentorId] : undefined;
  const has = (trait: TraitId) => child.traits.includes(trait);
  return [
    { id: "talent" as const, points: Math.round((child.aptitudes[main] - 4) * 1.1 * 10) / 10 },
    { id: "mentor" as const, points: mentor && isAlive(mentor) ? Math.round(((mentor.attributes[main] - 3) * 0.7 + (mentor.attributes.scholarship - 3) * 0.4) * 10) / 10 : 0 },
    { id: "schools" as const, points: Math.round((campaign.capital.boons.schooling ?? 0) * 0.15 * 10) / 10 },
    { id: "temper" as const, points: (has("intelligent") ? 2 : 0) + (has("curious") ? 1.5 : 0) + (has("patient") ? 1 : 0) - (has("impulsive") ? 1.5 : 0) - (has("jealous") ? 0.5 : 0) },
  ].filter(({ points }) => points !== 0);
}

export type EducationRefusal = { reason: "notPupil" } | { reason: "mentor" };

/** Choisit la voie et le maître d'un enfant de la maison. Changer de voie fait perdre une partie de l'acquis. */
export function educate(campaign: Campaign, id: CharacterId, path: EducationPath, mentorId: CharacterId | null): { ok: true; campaign: Campaign } | { ok: false; refusal: EducationRefusal } {
  const { dynasty, families, day } = campaign;
  const child = dynasty.characters[id];
  const week = weekOf(day);
  if (!child?.royal || !isAlive(child) || isAdult(child, week) || ageAt(child, week) < SCHOOL_AGE) return { ok: false, refusal: { reason: "notPupil" } };
  if (mentorId && !availableMentors(campaign, id).some((mentor) => mentor.id === mentorId)) return { ok: false, refusal: { reason: "mentor" } };
  const before = families.education[id];
  const quality = !before ? 25 : before.path === path ? before.quality : Math.round(before.quality * 0.6);
  return {
    ok: true,
    campaign: {
      ...campaign, dynasty: editCharacter(dynasty, id, { study: PATHS[path].main }),
      families: { ...families, education: { ...families.education, [id]: { path, mentorId, quality, grade: null } } },
    },
  };
}

const gradeOf = (score: number): EducationGrade => (score < 38 ? "poor" : score < 62 ? "fair" : score < 84 ? "good" : "brilliant");
const GAINS: Readonly<Record<EducationGrade, readonly [number, number]>> = { poor: [0, 0], fair: [0.6, 0], good: [1.2, 0.5], brilliant: [2, 1] };

/** Une année d'école passe ; à seize ans, l'élève passe l'épreuve finale. Même la meilleure éducation peut décevoir. */
export function schoolYear(campaign: Campaign, id: CharacterId): Campaign {
  const { dynasty, families, worldSeed, day } = campaign;
  const week = weekOf(day);
  const education = families.education[id];
  const child = dynasty.characters[id];
  if (!education || education.grade || !child || !isAlive(child)) return campaign;
  const age = ageAt(child, week);
  const quality = clamp(education.quality + 3 + lessonFactors(campaign, child, education).reduce((sum, { points }) => sum + points, 0), 0, 100);
  if (age < ADULT_AGE) return { ...campaign, families: { ...families, education: { ...families.education, [id]: { ...education, quality } } } };
  const random = dynastyRandom(worldSeed, `graduation-${id}`);
  const grade = gradeOf(quality + random.int(-14, 14));
  const { main, second, traits } = PATHS[education.path];
  const [strong, light] = GAINS[grade];
  const { attributes } = child;
  const learned = grade === "good" || grade === "brilliant" ? traits.find((trait) => fits(child.traits, trait)) : undefined;
  // Quatre traits au plus : une personne reste lisible.
  const gained = learned && child.traits.length < 4 && random.chance(grade === "brilliant" ? 0.9 : 0.5) ? learned : null;
  const next: Campaign = {
    ...campaign,
    dynasty: editCharacter(dynasty, id, {
      attributes: { ...attributes, [main]: clamp(Math.round(attributes[main] + strong), 1, 10), [second]: clamp(Math.round(attributes[second] + light), 1, 10) },
      traits: gained ? [...child.traits, gained] : child.traits, study: null,
    }),
    families: { ...families, education: { ...families.education, [id]: { ...education, quality, grade } } },
  };
  return characterOf(dynasty, id).royal ? note(next, "educationDone", { params: { name: child.name, path: education.path, grade, trait: gained ?? "" }, tone: grade === "poor" ? "bad" : "good", weight: 2, link: { to: "person", id } }) : next;
}
