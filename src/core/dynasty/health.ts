import type { Character } from "@/core/types";
import type { Random } from "@/core/world/random";
import { clamp } from "./attributes";

export type HealthState = "strong" | "well" | "tired" | "frail" | "failing";

const SCALE: readonly (readonly [number, HealthState])[] = [[80, "strong"], [58, "well"], [38, "tired"], [18, "frail"]];
export const healthStateOf = (health: number): HealthState => SCALE.find(([floor]) => health >= floor)?.[1] ?? "failing";

/** Perte de santé d'une année, selon l'âge : presque rien avant 42 ans, puis de plus en plus. */
const wearAt = (age: number): readonly [number, number] =>
  age < 42 ? [0, 0] : age < 50 ? [1, 3] : age < 58 ? [2, 5] : age < 66 ? [4, 9] : [7, 13];

/** La médecine ralentit l'âge, elle ne l'arrête pas. */
const CARE_LIMIT = 60;

/** Certaines années sont mauvaises. Elles fatiguent beaucoup, mais ne tuent jamais à elles seules. */
const BAD_YEAR = { from: 45, chance: 0.14, least: 7, most: 15, floor: 12 } as const;

/**
 * Une année de plus. On ne meurt que lorsque la santé atteint zéro : la fin d'un règne se
 * voit venir plusieurs saisons à l'avance, et le repos ou les soins la retardent. `care` est la
 * médecine de l'empire, en pour cent.
 */
export function ageHealth({ health }: Character, age: number, random: Random, care = 0): number {
  const [least, most] = wearAt(age);
  const mending = age < 58 && health < 85 ? (age < 42 ? 6 : 2) : 0;
  const aged = clamp(health - random.int(least, most) * (1 - Math.min(CARE_LIMIT, care) / 100) + mending, 0, 100);
  const isBad = age >= BAD_YEAR.from && random.chance(BAD_YEAR.chance);
  return isBad ? Math.max(Math.min(aged, BAD_YEAR.floor), aged - random.int(BAD_YEAR.least, BAD_YEAR.most)) : aged;
}

/** Années de vie probables si rien ne change ; `null` tant que la question ne se pose pas. */
export function yearsLeft(health: number, age: number): number | null {
  let left = health;
  for (let years = 0; years < 60; years++) {
    if (left <= 0) return years > 12 ? null : years;
    const [least, most] = wearAt(age + years + 1);
    left -= (least + most) / 2 + (age + years >= BAD_YEAR.from ? 1.5 : 0);
  }
  return null;
}
