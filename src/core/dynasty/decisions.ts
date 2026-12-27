import { echo } from "@/core/story/echoes";
import { rulesOf } from "@/core/difficulty";
import { weekOf } from "@/core/calendar";
import { missingFor, receive, spend } from "@/core/economy/inventory";
import { withModifier } from "@/core/economy/modifiers";
import type {
  Campaign, Character, ChoiceRequirement, DecisionChoice, DecisionId, DecisionOutcome, Dynasty, PendingDecision, ResourceAmounts, TraitId,
} from "@/core/types";
import { bestOf, clamp, totalOf } from "./attributes";
import { dismiss } from "./court";
import { DECISIONS, decisionRule, type DecisionContext, type DecisionRule } from "./decisionLibrary";
import { addCharacters, editCharacter, record, withDynasty } from "./edit";
import { createChild, dynastyRandom } from "./generation";
import { welcomeSuitors, weddingOf } from "./marriage";
import { characterOf, courtiersOf, governorOf, livingFamily, reignOf, roleOf, rulerOf } from "./query";
import { EXPERIENCE, gainExperience } from "./progression";
import { changeOpinion } from "./relationships";
import { addDeeds, changeStanding } from "./standing";
import { designateHeir, successionOrder } from "./succession";
import { WEEKS_PER_LIFE_YEAR, ageAt } from "./time";

const FIRST_WEEK = 2;
/** Semaines de calme entre deux décisions royales. */
export const DECISION_GAP = 4;
const CHANCE = 0.42;
export const DEFAULT_COOLDOWN = 45;

const contextOf = (campaign: Campaign): DecisionContext => {
  const { dynasty, day } = campaign;
  const week = weekOf(day);
  const ruler = rulerOf(dynasty);
  return { campaign, dynasty, reign: reignOf(dynasty), ruler, week, age: ageAt(ruler, week) };
};

/** Un événement attend son heure : ni trop tôt après le dernier, ni deux fois quand il est unique. */
function isReady({ id, cooldown = DEFAULT_COOLDOWN, once }: DecisionRule, { dynasty, reign, week }: DecisionContext): boolean {
  const seen = dynasty.decisionLog.findLast((entry) => entry.id === id);
  if (!seen) return true;
  if (once === "dynasty") return false;
  if (once === "reign") return seen.week < reign.startWeek;
  return week - seen.week >= cooldown;
}

/**
 * Tire la décision de la semaine, s'il y en a une. Le sort ne dépend que de la graine et de la
 * semaine ; le choix de l'événement dépend du souverain, de sa famille et de l'état de l'empire.
 */
export function drawDecision(campaign: Campaign): PendingDecision | null {
  const context = contextOf(campaign);
  const { dynasty, week, ruler } = context;
  if (dynasty.decision || dynasty.succession || campaign.economy.event || week < FIRST_WEEK) return null;

  // La suite d'une ancienne décision passe avant les nouvelles.
  const due = dynasty.followUps.find((followUp) => followUp.week <= week);
  if (due) {
    const cast = Object.keys(due.cast).length > 0 ? due.cast : decisionRule(due.id).cast(context);
    if (cast) return { id: due.id, week, cast };
  }
  const last = dynasty.decisionLog.at(-1);
  if (last && week - last.week < DECISION_GAP) return null;
  const random = dynastyRandom(campaign.worldSeed, `decision-${week}`);
  if (!random.chance(CHANCE * rulesOf(campaign).events.frequency)) return null;
  const ready = DECISIONS.filter((rule) => rule.weight > 0 && isReady(rule, context)).flatMap((rule) => {
    const cast = rule.cast(context);
    const pull = ruler.traits.reduce((product, trait) => product * (rule.drawnBy?.[trait] ?? 1), 1);
    return cast ? [{ rule, cast, weight: rule.weight * pull }] : [];
  });
  let ticket = random.next() * ready.reduce((sum, { weight }) => sum + weight, 0);
  const drawn = ready.find(({ weight }) => (ticket -= weight) < 0);
  return drawn ? { id: drawn.rule.id, week, cast: drawn.cast } : null;
}

/** Met une décision devant le joueur et la note au journal, une seule fois. */
export function openDecision(campaign: Campaign): Campaign {
  const { dynasty } = campaign;
  const decision = drawDecision(campaign);
  // Une suite arrivée à terme disparaît, qu'elle ait pu se jouer ou non.
  const followUps = dynasty.followUps.filter(({ id, week }) => week > weekOf(campaign.day) || (decision !== null && decision.id !== id) || campaign.economy.event !== null || dynasty.succession !== null);
  if (!decision) return followUps.length === dynasty.followUps.length ? campaign : withDynasty(campaign, { ...dynasty, followUps });
  return withDynasty(campaign, {
    ...dynasty, decision, followUps,
    decisionLog: [...dynasty.decisionLog, { id: decision.id, week: decision.week, choice: null }],
  });
}

/* ---------- Répondre ---------- */

export type ChoiceRefusal = { reason: "resources"; missing: ResourceAmounts } | { reason: "requirement"; requirement: ChoiceRequirement };

export function meets(dynasty: Dynasty, requirement: ChoiceRequirement): boolean {
  const { attributes, traits } = governorOf(dynasty);
  return requirement.kind === "trait" ? traits.includes(requirement.id) : attributes[requirement.id] >= requirement.min;
}

export function checkChoice({ dynasty, stocks }: Campaign, { requires, cost = {} }: DecisionChoice): ChoiceRefusal | null {
  if (requires && !meets(dynasty, requires)) return { reason: "requirement", requirement: requires };
  const missing = missingFor(stocks, cost);
  return missing && { reason: "resources", missing };
}

/** Chance de réussir une issue incertaine : cinq points par point d'attribut. */
export const chanceOf = (dynasty: Dynasty, { attribute, chance }: NonNullable<DecisionChoice["gamble"]>): number =>
  clamp(chance + (governorOf(dynasty).attributes[attribute] - 5) * 0.06, 0.1, 0.92);

/** Ce choix ressemble-t-il au souverain ? Agir selon sa nature forme mieux que la contrarier. */
export function temperamentOf(traits: readonly TraitId[], { suits = [], offends = [] }: DecisionChoice): { true: readonly TraitId[]; against: readonly TraitId[] } {
  return { true: suits.filter((trait) => traits.includes(trait)), against: offends.filter((trait) => traits.includes(trait)) };
}

/** Un souverain sage, ou bien conseillé par un savant, voit plus loin que les autres. */
export const seesFurther = (dynasty: Dynasty): boolean => {
  const { traits, attributes } = governorOf(dynasty);
  const scholar = dynasty.court.scholar;
  return traits.includes("wise") || attributes.scholarship >= 8 || (scholar !== null && characterOf(dynasty, scholar).attributes.scholarship >= 7);
};

function act(campaign: Campaign, pending: PendingDecision, { act: action, study }: DecisionOutcome): Campaign {
  const { dynasty, worldSeed } = campaign;
  const week = weekOf(campaign.day);
  const { cast } = pending;
  const edit = (next: Dynasty) => withDynasty(campaign, next);
  switch (action) {
    case undefined:
      return campaign;
    case "inviteSuitors":
      return edit(welcomeSuitors(dynasty, worldSeed, week));
    case "dismiss": {
      const role = roleOf(dynasty, (cast.plotter ?? cast.courtier)!);
      return role ? dismiss(campaign, role) : campaign;
    }
    case "nameFirst": {
      const [first] = successionOrder(dynasty);
      return first ? edit(designateHeir(dynasty, first.id, week)) : campaign;
    }
    case "nameBest": {
      const best = [...successionOrder(dynasty)].filter((person) => ageAt(person, week) >= 6).sort((a, b) => totalOf(b.aptitudes) - totalOf(a.aptitudes))[0];
      return best ? edit(designateHeir(dynasty, best.id, week)) : campaign;
    }
    case "study": {
      const pupil = characterOf(dynasty, (cast.child ?? cast.heir)!);
      const subject = study ?? bestOf(pupil.aptitudes);
      const aptitudes = { ...pupil.aptitudes, [subject]: clamp(pupil.aptitudes[subject] + 1, 1, 9) };
      // Un héritier déjà adulte apprend tout de suite ; un enfant, au fil des saisons.
      const attributes = pupil.study === null && cast.heir ? { ...pupil.attributes, [subject]: clamp(pupil.attributes[subject] + 1, 1, 9) } : pupil.attributes;
      return edit(editCharacter(dynasty, pupil.id, cast.heir ? { attributes, aptitudes: attributes } : { study: subject, aptitudes }));
    }
    case "blessMarriage": {
      const heir = characterOf(dynasty, cast.heir!);
      return heir.spouse ? campaign : edit(weddingOf(dynasty, worldSeed, week, heir));
    }
    case "adopt": {
      const ruler = rulerOf(dynasty);
      const random = dynastyRandom(worldSeed, `ward-${week}`);
      const [born, counted] = createChild(dynasty, random, week, ruler, ruler);
      const child: Character = {
        ...born, birthWeek: week - random.int(7, 10) * WEEKS_PER_LIFE_YEAR, adopted: true, origin: "foundling", parents: [ruler.id],
        look: { ...born.look, skin: random.int(0, 4), face: random.int(0, 3), eyes: random.int(0, 3) },
        attributes: { administration: 2, diplomacy: 2, military: 2, scholarship: 2, charisma: 2, [bestOf(born.aptitudes)]: 4 },
        traits: random.chance(0.5) ? ["patient"] : ["ambitious"],
      };
      return edit(record(addCharacters(counted, child), week, "adoption", 3, [child.id, ruler.id]));
    }
  }
}

function applyOpinions(dynasty: Dynasty, cast: PendingDecision["cast"], opinions: Readonly<Record<string, number>>): Dynasty {
  let next = dynasty;
  for (const [target, change] of Object.entries(opinions)) {
    const people =
      target === "court" ? courtiersOf(next) : target === "family" ? livingFamily(next)
        : cast[target] ? [characterOf(next, cast[target])] : target in next.court ? courtiersOf(next).filter(({ id }) => roleOf(next, id) === target) : [];
    for (const { id } of people) next = changeOpinion(next, id, change);
  }
  return next;
}

/** Applique des conséquences. Seul endroit où une décision change la partie. */
export function applyOutcome(campaign: Campaign, pending: PendingDecision, outcome: DecisionOutcome): Campaign {
  const week = weekOf(campaign.day);
  let next = receive(campaign, outcome.gain ?? {}, "fortune");
  for (const { id, weeks } of outcome.modifiers ?? []) next = withModifier(next, id, weeks === null ? null : week + weeks);
  next = act(next, pending, outcome);
  let { dynasty } = next;
  dynasty = applyOpinions(dynasty, pending.cast, outcome.opinions ?? {});
  dynasty = addDeeds(changeStanding(dynasty, outcome), outcome.deeds ?? {});
  if (outcome.health) {
    const ruler = rulerOf(dynasty);
    // Une décision affaiblit, elle ne tue pas : la mort s'annonce toujours.
    dynasty = editCharacter(dynasty, ruler.id, { health: clamp(ruler.health + outcome.health, 5, 100) });
  }
  if (outcome.experience) dynasty = gainExperience(dynasty, outcome.experience, week);
  if (outcome.memory && !dynasty.memories.includes(outcome.memory)) dynasty = { ...dynasty, memories: [...dynasty.memories, outcome.memory] };
  if (outcome.followUp) dynasty = { ...dynasty, followUps: [...dynasty.followUps, { id: outcome.followUp.id, week: week + outcome.followUp.weeks, cast: {} }] };
  return withDynasty(next, dynasty);
}

/** Issue d'un pari : `null` quand le choix n'en contient pas. */
export type Luck = "win" | "lose" | null;
export type AnswerResult = { ok: true; campaign: Campaign; luck: Luck } | { ok: false; refusal: ChoiceRefusal };

/** Répond à une décision, une seule fois : elle disparaît avec la réponse. */
export function answerDecision(campaign: Campaign, id: DecisionId, choiceId: string): AnswerResult {
  const pending = campaign.dynasty.decision;
  if (!pending || pending.id !== id) return { ok: true, campaign, luck: null };
  const choice = decisionRule(id).choices.find((candidate) => candidate.id === choiceId);
  if (!choice) throw new Error(`Choix inconnu : ${id}/${choiceId}`);
  const refusal = checkChoice(campaign, choice);
  if (refusal) return { ok: false, refusal };

  const { cost = {}, gamble, suits = [], offends = [] } = choice;
  const week = weekOf(campaign.day);
  const governor = governorOf(campaign.dynasty);
  const { true: natural, against } = temperamentOf(governor.traits, choice);
  const luck: Luck = gamble ? (dynastyRandom(campaign.worldSeed, `luck-${id}-${pending.week}`).chance(chanceOf(campaign.dynasty, gamble)) ? "win" : "lose") : null;

  let next = applyOutcome(spend(campaign, cost, "fortune"), pending, choice);
  if (gamble && luck) next = applyOutcome(next, pending, gamble[luck]);
  let { dynasty } = next;
  dynasty = gainExperience(dynasty, Math.round(EXPERIENCE.decision * (natural.length > 0 ? 1.5 : against.length > 0 ? 0.4 : 1)), week);
  // La cour a ses propres convictions : chacun juge ce choix selon son caractère.
  for (const person of courtiersOf(dynasty)) {
    const praise = suits.filter((trait) => person.traits.includes(trait)).length - offends.filter((trait) => person.traits.includes(trait)).length;
    dynasty = changeOpinion(dynasty, person.id, praise * 4);
  }
  dynasty = {
    ...dynasty, decision: null,
    decisionLog: dynasty.decisionLog.map((entry, index, log) => (index === log.length - 1 ? { ...entry, choice: choiceId } : entry)),
  };
  dynasty = record(dynasty, week, "decision", 2, Object.values(pending.cast).filter((person) => dynasty.characters[person]), [id, choiceId, ...(luck ? [luck] : [])].join("/"));
  return { ok: true, campaign: echo(withDynasty(next, dynasty), id, choiceId), luck };
}

