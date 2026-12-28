import { WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import { addCharacters, editCharacter } from "@/core/dynasty/edit";
import { createAdult, createChild, dynastyRandom } from "@/core/dynasty/generation";
import { join } from "@/core/dynasty/marriage";
import { childrenOf, everyone, isAlive, reignOf, roleOf, rulerOf } from "@/core/dynasty/query";
import { settledOpinion } from "@/core/dynasty/relationships";
import { changeStanding } from "@/core/dynasty/standing";
import { ageAt, isAdult, isBirthday } from "@/core/dynasty/time";
import { affinity } from "@/core/dynasty/traits";
import { note } from "@/core/journal";
import { dutyOf } from "@/core/empire/duties";
import type { Campaign, Character, ChronicleEntry, House } from "@/core/types";
import { bondBetween, pruneBonds, rememberBond } from "./bonds";
import { schoolYear } from "./education";
import { changeFeud, changeStance, chooseHead, editHouse, greatHouses, livingMembers, membersOf, recordHouse } from "./houses";
import { isCloseKin, stageAt, trackUnions } from "./kin";
import { inviteProposals } from "./matches";
import { advanceMatters } from "./matters";
import { advancePlots } from "./plots";
import { settledStance } from "./stance";
import { advanceWishes } from "./wishes";

/** Une maison ne grandit pas sans fin : l'histoire doit rester lisible, et la partie légère. */
const HOUSE_SIZE = 8;
const FERTILE = { from: 19, to: 42 };

const entryNumber = ({ id }: ChronicleEntry) => Number(id.slice(6));

/** Ce que la chronique vient d'écrire laisse une trace entre les personnes qu'elle cite. */
function learnFromChronicle(campaign: Campaign): Campaign {
  const { dynasty, families } = campaign;
  const fresh = dynasty.chronicle.filter((entry) => entryNumber(entry) > families.entriesSeen);
  if (fresh.length === 0) return campaign;
  let next = campaign;
  for (const { kind, who, detail } of fresh) {
    const people = who.flatMap((id) => dynasty.characters[id] ?? []);
    const [first, second, third] = people;
    if (!first) continue;
    if (kind === "marriage" && second) next = rememberBond(next, first.id, second.id, "wedding", 14);
    if (kind === "birth" && second && third) next = rememberBond(next, second.id, third.id, "child", 10);
    if (kind === "death") {
      // Le deuil rapproche les enfants et le parent qui reste.
      const mourners = [...childrenOf(dynasty, first.id), ...(first.spouse ? [dynasty.characters[first.spouse]!] : [])].filter((person) => person && isAlive(person)).slice(0, 5);
      mourners.forEach((person, rank) => mourners.slice(rank + 1).forEach((other) => (next = rememberBond(next, person.id, other.id, "grief", affinity(person.traits, other.traits) < -10 ? -8 : 9))));
    }
    if (kind === "heirNamed") {
      // Un aîné écarté en veut à celui qu'on lui préfère.
      for (const other of everyone(dynasty)) if (other.id !== first.id && other.royal && isAlive(other) && other.birthWeek < first.birthWeek && other.parents.some((id) => first.parents.includes(id))) next = rememberBond(next, first.id, other.id, "passedOver", other.traits.includes("jealous") || other.traits.includes("ambitious") ? -34 : -22);
    }
    if (kind === "accession" && second) for (const other of everyone(dynasty)) if (other.id !== first.id && isAlive(other) && other.royal && other.parents.some((id) => first.parents.includes(id)) && other.traits.includes("ambitious")) next = rememberBond(next, other.id, first.id, "succession", -14);
    if (kind === "appointed" && detail) {
      // Une charge convoitée fait un heureux et un jaloux.
      const house = greatHouses(families).find(({ wish, members, headId }) => wish?.id === "courtSeat" && !members.includes(first.id) && headId !== first.id);
      if (house) next = rememberBond(next, house.headId, first.id, "rivalry", -18);
    }
  }
  return { ...next, families: { ...next.families, entriesSeen: Math.max(...fresh.map(entryNumber)) } };
}

/** Vie propre des grandes maisons : naissances, unions entre elles, chefs, richesse et influence. */
function liveHouses(campaign: Campaign, week: number): Campaign {
  let next = campaign;
  for (const { id } of greatHouses(campaign.families)) {
    const random = dynastyRandom(campaign.worldSeed, `house-${id}-${week}`);
    next = welcomeHeirs(next, id, week, random);
    if (livingMembers(next, next.families.houses[id]!).every((person) => !isAdult(person, week))) next = recallBranch(next, id, week, random);
    const house = next.families.houses[id]!;
    const headId = chooseHead(next, house, week);
    if (headId !== house.headId) {
      const [gone, head] = [next.dynasty.characters[house.headId], next.dynasty.characters[headId]!];
      let families = editHouse(next.families, id, { headId, stance: Math.round(house.stance * 0.6 + head.opinion * 0.2) + 0, influence: Math.max(6, Math.round(house.influence - 5)) });
      if (gone) families = recordHouse(families, id, { week, kind: "death", who: gone.name, detail: String(ageAt(gone, week)) });
      families = recordHouse(families, id, { week, kind: "head", who: head.name, detail: null });
      next = note({ ...next, families }, "familyHead", { weight: 1, params: { house: house.name, name: head.name, gone: gone?.name ?? "" }, link: { to: "person", id: headId } });
    }
  }
  return next;
}

type Dice = ReturnType<typeof dynastyRandom>;

function welcomeHeirs(campaign: Campaign, id: string, week: number, random: Dice): Campaign {
  const { dynasty, families } = campaign;
  const house = families.houses[id]!;
  const living = livingMembers(campaign, house);
  if (living.length >= HOUSE_SIZE) return campaign;
  const mother = living.find((person) => {
    const partner = person.spouse ? dynasty.characters[person.spouse] : undefined;
    if (!partner || !isAlive(partner) || partner.gender === person.gender || person.royal || partner.royal) return false;
    const age = ageAt(person.gender === "female" ? person : partner, week);
    // Un couple venu de deux maisons donne ses enfants à la première des deux.
    if (families.houses[id]!.members.indexOf(partner.id) < 0 && greatHouses(families).some((other) => other.id < id && other.members.includes(partner.id))) return false;
    return age >= FERTILE.from && age <= FERTILE.to && childrenOf(dynasty, person.id).length < 4 && week - (childrenOf(dynasty, person.id).at(-1)?.birthWeek ?? -99) >= 14;
  });
  if (!mother || !random.chance(0.045)) return campaign;
  const partner = dynasty.characters[mother.spouse!]!;
  const [drawn, counted] = createChild(dynasty, random, week, mother, partner);
  const child: Character = { ...drawn, royal: false, origin: mother.origin, opinion: 0 };
  const grown = recordHouse(editHouse(families, id, { members: [...house.members, child.id] }), id, { week, kind: "birth", who: child.name, detail: mother.name });
  return { ...campaign, dynasty: addCharacters(counted, child), families: grown };
}

/** Une maison sans adulte rappelle un cousin lointain : elle s'affaiblit, mais ne s'éteint pas. */
function recallBranch(campaign: Campaign, id: string, week: number, random: Dice): Campaign {
  const house = campaign.families.houses[id]!;
  const origin = campaign.dynasty.characters[house.founderId]?.origin ?? "distantBranch";
  const [cousin, dynasty] = createAdult(campaign.dynasty, random, week, { age: random.int(24, 38), origin, opinion: 0 });
  return { ...campaign, dynasty: addCharacters(dynasty, cousin), families: editHouse(campaign.families, id, { members: [...house.members, cousin.id], prestige: Math.round(house.prestige * 0.7), influence: Math.round(house.influence * 0.6) }) };
}

/** Mariages entre grandes maisons : ils suivent les amitiés et les renforcent. */
function weddingsBetween(campaign: Campaign, week: number): Campaign {
  const { dynasty, families, worldSeed } = campaign;
  const random = dynastyRandom(worldSeed, `alliances-${week}`);
  if (!random.chance(0.4)) return campaign;
  const promised = new Set(families.proposals.flatMap(({ partner, personId }) => [partner.id, personId]));
  const cast = families.matters.flatMap((matter) => Object.values(matter.cast));
  const single = (house: House) => livingMembers(campaign, house).filter((person) => !person.spouse && !person.royal && ageAt(person, week) >= 20 && ageAt(person, week) <= 40 && !promised.has(person.id) && !cast.includes(person.id));
  const houses = random.shuffle(greatHouses(families));
  for (const house of houses) for (const other of houses) {
    if (house.id >= other.id || (house.relations[other.id] ?? 0) < -5) continue;
    for (const person of single(house)) {
      const partner = single(other).find((candidate) => candidate.gender !== person.gender && Math.abs(candidate.birthWeek - person.birthWeek) < 90 && !isCloseKin(dynasty, person, candidate));
      if (!partner) continue;
      let next = changeFeud(families, house.id, other.id, 22);
      next = recordHouse(next, house.id, { week, kind: "marriage", who: person.name, detail: partner.name });
      next = recordHouse(next, other.id, { week, kind: "marriage", who: partner.name, detail: person.name });
      return { ...campaign, dynasty: join(dynasty, person.id, partner.id), families: next };
    }
  }
  return campaign;
}

/** Un célibataire d'une petite maison épouse quelqu'un de la ville, qui entre dans sa famille. */
function weddingsInTown(campaign: Campaign, week: number): Campaign {
  let next = campaign;
  for (const { id } of greatHouses(campaign.families)) {
    const random = dynastyRandom(campaign.worldSeed, `town-${id}-${week}`);
    const house = next.families.houses[id]!;
    const living = livingMembers(next, house);
    const cited = next.families.matters.flatMap((matter) => Object.values(matter.cast));
    const single = living.find((person) => !person.spouse && !person.royal && ageAt(person, week) >= 22 && ageAt(person, week) <= 38 && !cited.includes(person.id) && !next.families.proposals.some(({ partner }) => partner.id === person.id));
    if (!single || living.length > 5 || !random.chance(0.22)) continue;
    const [partner, dynasty] = createAdult(next.dynasty, random, week, { gender: single.gender === "female" ? "male" : "female", age: Math.max(19, ageAt(single, week) - random.int(-3, 5)), origin: random.pick(["oldQuarter", "masonGuild", "lakePeople", "scribeHall"] as const) });
    next = { ...next, dynasty: join(addCharacters(dynasty, partner), single.id, partner.id), families: recordHouse(editHouse(next.families, id, { members: [...house.members, partner.id] }), id, { week, kind: "marriage", who: single.name, detail: partner.name }) };
  }
  return next;
}

/** Une saison dans les maisons : attitudes, influence, richesse, et ce que les jeunes gens deviennent les uns pour les autres. */
function turnSeason(campaign: Campaign, week: number): Campaign {
  let next = weddingsInTown(weddingsBetween(campaign, week), week);
  let { families, dynasty } = next;
  let legitimacy = 0;
  for (const house of greatHouses(families)) {
    const members = livingMembers(next, house);
    for (const person of members) if (isAdult(person, week) && !roleOf(dynasty, person.id) && !(person.spouse && dynasty.characters[person.spouse]?.royal)) dynasty = editCharacter(dynasty, person.id, { opinion: person.opinion + Math.max(-4, Math.min(4, settledOpinion(dynasty, person) - person.opinion)) });
    const gap = settledStance(next, house) - house.stance;
    const offices = members.filter(({ id }) => { const duty = dutyOf(next, id); return duty === "office" || duty === "governor" || duty === "commander"; }).length;
    const influence = house.influence + offices * 1.5 + (22 - house.influence) * 0.08;
    families = editHouse(changeStance(families, house.id, Math.max(-4, Math.min(4, gap))), house.id, {
      influence: Math.round(Math.max(4, Math.min(100, influence)) * 10) / 10,
      wealth: Math.round(Math.max(0, house.wealth * 0.985 + (house.kind === "merchant" ? 16 : 6) + offices * 6)), prestige: Math.round((house.prestige + offices * 0.6 - house.prestige * 0.012) * 10) / 10,
    });
    if (house.stance <= -40) legitimacy -= 1;
  }
  // Les rancunes entre maisons s'usent lentement, sauf si elles servent la même place.
  const great = greatHouses(families);
  great.forEach((house, rank) => great.slice(rank + 1).forEach((other) => {
    const value = house.relations[other.id] ?? 0;
    const rivalry = house.wish && other.wish && house.wish.id === other.wish.id ? -7 : 0;
    const drift = affinity(dynasty.characters[house.headId]?.traits ?? [], dynasty.characters[other.headId]?.traits ?? []) / 8;
    families = changeFeud(families, house.id, other.id, Math.round(rivalry + drift - value * 0.05));
  }));
  next = { ...next, families, dynasty: legitimacy ? changeStanding(dynasty, { legitimacy }) : dynasty };
  next = shareChildhood(next, week);
  return forgetBranches({ ...next, families: pruneBonds(next.families, next.dynasty, week) });
}

/** Des frères et sœurs qui grandissent ensemble s'attachent ou se heurtent, selon leurs caractères. Un maître marque son élève. */
function shareChildhood(campaign: Campaign, week: number): Campaign {
  let next = campaign;
  const { dynasty, families } = campaign;
  const young = everyone(dynasty).filter((person) => person.royal && isAlive(person) && ageAt(person, week) >= 5 && ageAt(person, week) < 20);
  young.forEach((person, rank) => young.slice(rank + 1).forEach((other) => {
    if (!person.parents.some((id) => other.parents.includes(id)) || (ageAt(person, week) + ageAt(other, week)) % 4 !== 0) return;
    const match = affinity(person.traits, other.traits);
    const isJealous = person.traits.includes("jealous") || other.traits.includes("jealous");
    next = rememberBond(next, person.id, other.id, match < 0 || isJealous ? "quarrel" : "childhood", match < 0 ? -13 : isJealous ? -10 : 7);
  }));
  for (const [id, { mentorId, grade }] of Object.entries(families.education)) if (mentorId && !grade && week % (2 * WEEKS_PER_SEASON) === 0) next = rememberBond(next, id, mentorId, "guidance", 6);
  for (const person of young) for (const other of young) {
    if (person.id >= other.id || !person.parents.some((id) => other.parents.includes(id))) continue;
    const { kind } = bondBetween(next, person.id, other.id);
    if (kind === "hostile" || kind === "rivalrous" || kind === "jealous" || kind === "loving") next = note(next, "bondChanged", { weight: 1, tone: kind === "loving" ? "good" : "bad", params: { matter: "bond", choice: kind, first: person.name, second: other.name }, link: { to: "person", id: person.id }, key: `bond-${person.id}-${other.id}-${kind}`, quiet: 900 });
  }
  return next;
}

/** Oublie les disparus dont plus aucun vivant ne descend. Les fondateurs, les chefs et les parents restent. */
function forgetBranches(campaign: Campaign): Campaign {
  let { families } = campaign;
  const needed = new Set(everyone(campaign.dynasty).filter(isAlive).flatMap(({ parents }) => parents));
  for (const house of greatHouses(families)) {
    const kept = membersOf(campaign, house).filter((person) => isAlive(person) || needed.has(person.id) || person.id === house.founderId || person.id === house.headId || campaign.dynasty.chronicle.some(({ who }) => who.includes(person.id))).map(({ id }) => id);
    if (kept.length < house.members.length) families = editHouse(families, house.id, { members: kept });
  }
  const education = Object.fromEntries(Object.entries(families.education).filter(([id]) => campaign.dynasty.characters[id]));
  const unions = families.unions.filter(({ a, b }) => campaign.dynasty.characters[a] && campaign.dynasty.characters[b] && (campaign.dynasty.characters[a]!.royal || campaign.dynasty.characters[b]!.royal || (isAlive(campaign.dynasty.characters[a]!) || isAlive(campaign.dynasty.characters[b]!))));
  return { ...campaign, families: { ...families, education, unions } };
}

/** Anniversaires marquants et années d'école. */
function celebrate(campaign: Campaign, week: number): Campaign {
  let next = campaign;
  for (const person of everyone(campaign.dynasty)) {
    if (!isAlive(person) || !isBirthday(person, week)) continue;
    if (next.families.education[person.id]) next = schoolYear(next, person.id);
    if (!person.royal || person.id === rulerOf(next.dynasty).id) continue;
    const age = ageAt(person, week);
    // La majorité est déjà dans la chronique.
    if (stageAt(age) !== stageAt(age - 1) && age !== 16) next = note(next, "lifeStage", { params: { name: person.name, stage: stageAt(age), age }, link: { to: "person", id: person.id } });
  }
  return next;
}

/** Fait passer la semaine des familles, après celles de la dynastie et du royaume. */
export function advanceFamilies(campaign: Campaign): Campaign {
  const week = weekOf(campaign.day);
  let next = learnFromChronicle(campaign);
  next = celebrate(next, week);
  next = liveHouses(next, week);
  next = { ...next, families: trackUnions(next.families, next.dynasty, week) };
  if (next.dynasty.succession) return next;
  next = advancePlots(advanceWishes(next));
  if (week % WEEKS_PER_SEASON === 0) next = turnSeason(next, week);
  if (week % 3 === 0) next = inviteProposals(next);
  next = advanceMatters(next);
  const { house } = next.dynasty;
  const royal = next.families.houses["house-royal"]!;
  const headId = reignOf(next.dynasty).rulerId;
  return royal.headId === headId && royal.name === house ? next : { ...next, families: editHouse(next.families, royal.id, { headId, name: house }) };
}
