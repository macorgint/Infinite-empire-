import { rulesOf } from "@/core/difficulty";
import { weekOf } from "@/core/calendar";
import { withModifier } from "@/core/economy/modifiers";
import type {
  AccessionKind, Campaign, Character, CharacterId, Dynasty, Reign, ReignEnd, SuccessionLaw, SuccessionOption, SuccessionPath,
} from "@/core/types";
import { chooseAmbition } from "./ambitions";
import { clamp, totalOf } from "./attributes";
import { epithetOf } from "./epithets";
import { addCharacters, editCharacter, editReign, record, takeId, withDynasty } from "./edit";
import { createAdult, dynastyRandom } from "./generation";
import {
  COURT_ROLES, characterOf, childrenOf, courtiersOf, everyone, hasReigned, isAlive, kinshipOf, livingFamily, reignOf, rulerOf, siblingsOf,
} from "./query";
import { ageAt, isAdult } from "./time";
import { settledOpinion } from "./relationships";
import { gainPrestige } from "./progression";
import { backingOf } from "@/core/lineage/succession";
import { housePrestige } from "./standing";

/* ---------- Qui peut hériter, et dans quel ordre ---------- */

/** Peut porter la couronne : vivant, de sang royal ou adopté, et n'a jamais régné. Une naissance hors mariage, une fois connue, ferme ce droit jusqu'à ce que le trône le rende. */
export const canInherit = (dynasty: Dynasty, person: Character): boolean => person.royal && person.life?.birth !== "natural" && isAlive(person) && !hasReigned(dynasty, person.id);

/** Lignée d'une personne, branche par branche : l'aîné, ses enfants, puis le cadet. */
const branchOf = (dynasty: Dynasty, person: Character): readonly Character[] =>
  childrenOf(dynasty, person.id).flatMap((child) => [child, ...branchOf(dynasty, child)]);

/** Descendants du souverain qui peuvent hériter. */
export const directLine = (dynasty: Dynasty): readonly Character[] =>
  branchOf(dynasty, rulerOf(dynasty)).filter((person) => canInherit(dynasty, person));

/** Autres parents : frères et sœurs avec leurs enfants, puis le reste de la maison, du plus âgé au plus jeune. */
export function collateralLine(dynasty: Dynasty): readonly Character[] {
  const ruler = rulerOf(dynasty);
  const direct = new Set(directLine(dynasty).map(({ id }) => id));
  const near = siblingsOf(dynasty, ruler).flatMap((sibling) => [sibling, ...branchOf(dynasty, sibling)]);
  const far = [...everyone(dynasty)].sort((a, b) => a.birthWeek - b.birthWeek);
  return [...new Set([...near, ...far])].filter((person) => person.id !== ruler.id && !direct.has(person.id) && canInherit(dynasty, person));
}

/** Traditions de succession. Nephar suit « l'aîné des enfants » ; les autres servent déjà aux règles et aux phases futures. */
const LAWS: Readonly<Record<SuccessionLaw, (dynasty: Dynasty) => readonly Character[]>> = {
  eldestChild: (dynasty) => [...directLine(dynasty), ...collateralLine(dynasty)],
  chosenHeir: (dynasty) => [...directLine(dynasty), ...collateralLine(dynasty)].sort((a, b) => totalOf(b.aptitudes) - totalOf(a.aptitudes)),
  seniority: (dynasty) => [...directLine(dynasty), ...collateralLine(dynasty)].sort((a, b) => a.birthWeek - b.birthWeek),
  designation: (dynasty) => [...directLine(dynasty), ...collateralLine(dynasty)].sort((a, b) => b.opinion - a.opinion),
};

/** Ordre de succession complet : l'héritier désigné, puis l'ordre de la coutume. */
export function successionOrder(dynasty: Dynasty): readonly Character[] {
  const order = LAWS[dynasty.law](dynasty);
  const chosen = order.find(({ id }) => id === dynasty.heirId);
  return chosen ? [chosen, ...order.filter((person) => person !== chosen)] : order;
}

/** Héritier reconnu : le premier de la lignée directe ou la personne désignée. Un collatéral seul ne suffit pas. */
export function heirOf(dynasty: Dynasty): Character | null {
  const [first] = successionOrder(dynasty);
  return first && (first.id === dynasty.heirId || directLine(dynasty).includes(first)) ? first : null;
}

const CLAIMS = { child: 62, grandchild: 50, sibling: 42, niece: 34 } as const;

export type ClaimReason = "kinship" | "firstLine" | "designated" | "charisma" | "adopted" | "minor" | "prestige" | "title" | "legitimised";

/** Ce qui fait le droit d'une personne à régner, raison par raison. */
export function claimFactors(dynasty: Dynasty, person: Character, week: number): readonly { id: ClaimReason; points: number }[] {
  const kinship = kinshipOf(dynasty, person);
  return [
    { id: "kinship" as const, points: kinship in CLAIMS ? CLAIMS[kinship as keyof typeof CLAIMS] : 26 },
    { id: "firstLine" as const, points: directLine(dynasty)[0]?.id === person.id ? 8 : 0 },
    { id: "designated" as const, points: dynasty.heirId === person.id ? 10 : 0 },
    { id: "charisma" as const, points: (person.attributes.charisma - 4) * 1.5 },
    { id: "adopted" as const, points: person.adopted ? -12 : 0 },
    { id: "title" as const, points: person.life?.title?.id === "crownHeir" ? 6 : 0 }, { id: "legitimised" as const, points: person.life?.birth === "legitimised" ? -14 : 0 },
    { id: "minor" as const, points: isAdult(person, week) ? 0 : -14 },
    { id: "prestige" as const, points: Math.min(8, housePrestige(dynasty) / 40) },
  ].filter(({ points }) => points !== 0);
}

/** Droit de chacun à régner, de 0 à 100. */
export const claimOf = (dynasty: Dynasty, person: Character, week: number): number =>
  clamp(Math.round(claimFactors(dynasty, person, week).reduce((sum, { points }) => sum + points, 0)), 5, 95);

/* ---------- Désigner un héritier ---------- */

export type DesignationRefusal = "ineligible" | "young" | "legitimacy" | "already";
/** Il faut une autorité reconnue pour déranger l'ordre de la coutume. */
export const DESIGNATION_LEGITIMACY = 40;
export const DESIGNATION_AGE = 6;

export function checkDesignation(dynasty: Dynasty, id: CharacterId, week: number): DesignationRefusal | null {
  const person = characterOf(dynasty, id);
  if (dynasty.heirId === id) return "already";
  if (!canInherit(dynasty, person) || person.id === rulerOf(dynasty).id) return "ineligible";
  if (ageAt(person, week) < DESIGNATION_AGE) return "young";
  // Confirmer le premier de l'ordre ne froisse personne : c'est toujours permis.
  return successionOrder(dynasty)[0]?.id !== id && reignOf(dynasty).legitimacy < DESIGNATION_LEGITIMACY ? "legitimacy" : null;
}

export function designateHeir(dynasty: Dynasty, id: CharacterId, week: number): Dynasty {
  if (checkDesignation(dynasty, id, week)) return dynasty;
  const passedOver = successionOrder(dynasty)[0];
  let next: Dynasty = { ...dynasty, heirId: id };
  next = editCharacter(next, id, { opinion: clamp(characterOf(next, id).opinion + 20, -100, 100) });
  if (passedOver && passedOver.id !== id) {
    next = editCharacter(next, passedOver.id, { opinion: clamp(passedOver.opinion - 30, -100, 100) });
    next = editReign(next, { legitimacy: clamp(reignOf(next).legitimacy - 5, 0, 100) });
  }
  return record(next, week, "heirNamed", 2, [id]);
}

/* ---------- La fin d'un règne ---------- */

export type AbdicationRefusal = "heir" | "age";
export const ABDICATION_AGE = 50;

/** On ne quitte le trône que vieux ou malade, et seulement pour un héritier adulte. */
export function checkAbdication(dynasty: Dynasty, week: number): AbdicationRefusal | null {
  const ruler = rulerOf(dynasty);
  const heir = heirOf(dynasty);
  if (!heir || !isAdult(heir, week)) return "heir";
  return ageAt(ruler, week) >= ABDICATION_AGE || ruler.health < 40 ? null : "age";
}

const best = (people: readonly Character[], score: (person: Character) => number): Character | undefined =>
  people.reduce<Character | undefined>((top, person) => (!top || score(person) > score(top) ? person : top), undefined);

/** Régent : un parent adulte, sinon le ministre le plus sûr. */
function chooseRegent(dynasty: Dynasty, childId: CharacterId, week: number): Character | undefined {
  const adults = (people: readonly Character[]) => people.filter((person) => person.id !== childId && isAlive(person) && isAdult(person, week) && !hasReigned(dynasty, person.id));
  const child = characterOf(dynasty, childId);
  return (
    best(adults(child.parents.map((id) => characterOf(dynasty, id))), ({ opinion }) => opinion) ??
    best(adults(livingFamily(dynasty)), ({ opinion, attributes }) => opinion + attributes.administration * 5) ??
    best(adults(courtiersOf(dynasty)), ({ opinion, attributes }) => opinion + attributes.administration * 5)
  );
}

/** Personne reçue dans la maison pour régner : elle prend place après le souverain disparu. */
function claimant(dynasty: Dynasty, seed: string, week: number, path: "council" | "contest"): [Character, Dynasty] {
  const random = dynastyRandom(seed, `claimant-${path}-${week}`);
  const [person, next] = createAdult(dynasty, random, week, {
    age: random.int(22, 34), origin: path === "council" ? "distantBranch" : "frontierPost", royal: true, parents: [rulerOf(dynasty).id],
    traits: path === "contest" ? ["ambitious"] : [], focus: path === "contest" ? "military" : "administration", strength: 1, opinion: 0,
  });
  return [{ ...person, adopted: true }, next];
}

/**
 * Prépare la succession. Le temps s'arrête jusqu'au choix du joueur ; il y a toujours au
 * moins une issue, même quand la famille est éteinte.
 */
export function openSuccession(dynasty: Dynasty, cause: ReignEnd, seed: string, week: number): Dynasty {
  let next = dynasty;
  const options: SuccessionOption[] = [];
  const add = (path: SuccessionPath, person: Character, regentId: CharacterId | null = null) => options.push({ path, characterId: person.id, regentId });
  const heir = heirOf(next);
  if (heir && isAdult(heir, week)) {
    add("heir", heir);
    return { ...next, decision: null, succession: { cause, crisis: false, options } };
  }
  const order = successionOrder(next).filter((person) => person !== heir);
  const adult = order.find((person) => isAdult(person, week));
  if (heir) {
    const regent = chooseRegent(next, heir.id, week);
    if (regent) add("regency", heir, regent.id);
    if (adult) add("nextAdult", adult);
  } else {
    if (adult) add("collateral", adult);
    const minor = order.find((person) => !isAdult(person, week));
    const regent = minor && chooseRegent(next, minor.id, week);
    if (minor && regent) add("regency", minor, regent.id);
    const minister = best(courtiersOf(next).filter((person) => !person.royal), (person) => person.opinion + totalOf(person.attributes) * 2);
    if (minister) add("acclaim", minister);
  }
  if (options.length < 3) {
    const [cousin, counted] = claimant(next, seed, week, "council");
    next = addCharacters(counted, cousin);
    add("council", cousin);
  }
  if (!heir) {
    const [rebel, counted] = claimant(next, seed, week, "contest");
    next = addCharacters(counted, rebel);
    add("contest", rebel);
  }
  return { ...record(next, week, "crisis", 3, [rulerOf(next).id]), decision: null, succession: { cause, crisis: true, options } };
}

export const PATH_STANDING: Readonly<Record<SuccessionPath, { legitimacy: number; reputation: number; accession: AccessionKind }>> = {
  heir: { legitimacy: 0, reputation: 0, accession: "inheritance" },
  regency: { legitimacy: 6, reputation: -2, accession: "inheritance" },
  nextAdult: { legitimacy: -6, reputation: 2, accession: "collateral" },
  collateral: { legitimacy: 6, reputation: 0, accession: "collateral" },
  acclaim: { legitimacy: 4, reputation: 8, accession: "acclaim" },
  council: { legitimacy: 12, reputation: -4, accession: "council" },
  contest: { legitimacy: -8, reputation: -10, accession: "contest" },
};

/** Légitimité du premier jour, telle que l'écran de succession l'annonce. La difficulté et les appuis de la personne y pèsent aussi. */
export function openingLegitimacy(campaign: Campaign, { path, characterId }: SuccessionOption, week: number): number {
  const { dynasty } = campaign;
  const tension = rulesOf(campaign).politics.succession;
  const byRight = clamp(Math.round(claimOf(dynasty, characterOf(dynasty, characterId), week) * 0.8 + 8 + PATH_STANDING[path].legitimacy + reignOf(dynasty).legitimacy * 0.12 + tension), 15, 90);
  // Même un droit parfait perd de son éclat devant une cour froide.
  return clamp(byRight + backingOf(campaign, characterId), 15, 90);
}

export const EMPTY_DEEDS: Reign["deeds"] = {
  building: 0, learning: 0, reform: 0, tradition: 0, mercy: 0, tyranny: 0, justice: 0, faith: 0, valor: 0, wealth: 0, conquest: 0,
};

/** Couronne la personne choisie : l'ancien règne entre dans l'histoire, le nouveau commence. */
export function resolveSuccession(campaign: Campaign, characterId: CharacterId): Campaign {
  const { dynasty, capital } = campaign;
  const option = dynasty.succession?.options.find((candidate) => candidate.characterId === characterId);
  if (!option) return campaign;
  const week = weekOf(campaign.day);
  const past = reignOf(dynasty);
  const { cause, options } = dynasty.succession!;
  const opening = { population: capital.population, capitalLevel: capital.level };
  const legitimacy = openingLegitimacy(campaign, option, week);
  const { reputation, accession } = PATH_STANDING[option.path];

  // Le bilan du règne passé.
  const epithet = epithetOf(past, week);
  let next: Dynasty = editReign(dynasty, { endWeek: week, end: cause, epithet, closing: opening });
  next = record(next, week, "epithet", 3, [past.rulerId], epithet);

  // Les prétendants inventés pour la crise disparaissent s'ils ne sont pas choisis.
  const unused = options.filter(({ path, characterId: id }) => (path === "council" || path === "contest") && id !== characterId).map(({ characterId: id }) => id);
  next = { ...next, characters: Object.fromEntries(Object.entries(next.characters).filter(([id]) => !unused.includes(id))) };
  if (option.path === "acclaim") next = editCharacter(next, characterId, { royal: true, adopted: true, parents: [past.rulerId] });

  // Le nouveau règne.
  const [id, counted] = takeId(next, "reign");
  const ruler = characterOf(counted, characterId);
  const reign: Reign = {
    id, rulerId: characterId, startWeek: week, endWeek: null, end: null,
    accession: option.path === "heir" && dynasty.heirId === characterId && directLine(dynasty)[0]?.id !== characterId ? "designation" : accession,
    legitimacy, prestige: 0, reputation: clamp(Math.round(50 + (ruler.attributes.charisma - 5) * 2 + (past.reputation - 50) * 0.3 + reputation), 15, 85),
    experience: 0, level: 1, points: 1, abilities: [], ambition: chooseAmbition(ruler, campaign, legitimacy, week), deeds: EMPTY_DEEDS, opening, closing: null, epithet: null,
  };
  next = {
    ...counted, reigns: [...counted.reigns, reign], heirId: null, suitors: [], regentId: option.regentId, succession: null, decision: null,
    // Qui règne ne sert plus à la cour.
    court: Object.fromEntries(COURT_ROLES.map((role) => [role, [characterId, option.regentId].includes(counted.court[role]) ? null : counted.court[role]])) as Dynasty["court"],
    followUps: [...counted.followUps.filter(({ cast }) => !Object.values(cast).includes(characterId)), { id: "firstDays", week: week + 1, cast: {} }],
  };
  // Chacun juge le nouveau souverain, en gardant un peu de ce qu'il pensait du trône.
  for (const person of [...livingFamily(next), ...courtiersOf(next)]) {
    const passedOver = options.some((other) => other.characterId === person.id) ? -15 : 0;
    next = editCharacter(next, person.id, { opinion: clamp(Math.round(settledOpinion(next, person) + person.opinion * 0.3 + passedOver), -100, 100) });
  }
  next = record(next, week, "accession", 3, [characterId, past.rulerId], reign.accession);
  if (option.regentId) next = record(next, week, "regency", 3, [characterId, option.regentId]);
  if (option.path === "heir") next = gainPrestige(next, 5);

  let crowned = withDynasty(campaign, next);
  if (option.regentId) crowned = withModifier(crowned, "regencyCouncil", week + 9);
  if (option.path === "council") crowned = withModifier(crowned, "regencyCouncil", week + 9);
  if (option.path === "contest") crowned = withModifier(crowned, "contestedThrone", week + 12);
  return crowned;
}

export function abdicate(campaign: Campaign): Campaign {
  const { dynasty, worldSeed } = campaign;
  const week = weekOf(campaign.day);
  if (dynasty.succession || checkAbdication(dynasty, week)) return campaign;
  const leaving = record(dynasty, week, "abdication", 3, [rulerOf(dynasty).id]);
  return withDynasty(campaign, openSuccession(leaving, "abdication", worldSeed, week));
}
