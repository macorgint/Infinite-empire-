import type {
  Campaign, Cast, Character, CourtRole, DecisionChoice, DecisionId, DispatchCategory, Dynasty, Reign, TraitId,
} from "@/core/types";
import { characterOf, childrenOf, courtiersOf, isAlive, livingFamily, roleOf, siblingsOf } from "./query";
import { ageAt, isAdult } from "./time";
import { heirOf, successionOrder } from "./succession";
import { affinity } from "./traits";
import { loyaltyOf } from "./relationships";

/** Ce qu'un événement peut lire de la partie avant de se proposer. */
export interface DecisionContext {
  campaign: Campaign;
  dynasty: Dynasty;
  reign: Reign;
  ruler: Character;
  week: number;
  age: number;
}

export interface DecisionRule {
  id: DecisionId;
  category: DispatchCategory;
  tone: "good" | "bad" | "offer";
  /** 0 : n'arrive que comme suite d'une autre décision. */
  weight: number;
  /** Semaines avant de pouvoir revenir. */
  cooldown?: number;
  /** Une fois par dynastie, ou une fois par règne. */
  once?: "dynasty" | "reign";
  /** Certains caractères attirent certaines situations. */
  drawnBy?: Partial<Record<TraitId, number>>;
  /** Personnes en scène ; `null` si l'événement n'a pas de sens aujourd'hui. */
  cast: (context: DecisionContext) => Cast | null;
  choices: readonly DecisionChoice[];
}

/* ---------- Distribution des rôles ---------- */

const NOBODY = () => ({});
const inOffice = (dynasty: Dynasty, role: CourtRole) => {
  const id = dynasty.court[role];
  return id && isAlive(characterOf(dynasty, id)) ? id : null;
};
const office = (role: CourtRole, when: (context: DecisionContext) => boolean = () => true) => (context: DecisionContext): Cast | null => {
  const id = inOffice(context.dynasty, role);
  return id && when(context) ? { [role]: id } : null;
};
/** Un visiteur : quelqu'un qui n'a pas de charge, pris parmi les candidats connus. */
const visitor = (name: string, when: (context: DecisionContext) => boolean = () => true) => (context: DecisionContext): Cast | null => {
  const id = context.dynasty.candidates.find((other) => isAlive(characterOf(context.dynasty, other)));
  return id && when(context) ? { [name]: id } : null;
};
const least = (people: readonly Character[], score: (person: Character) => number) =>
  people.reduce<Character | undefined>((low, person) => (!low || score(person) < score(low) ? person : low), undefined);

const satisfaction = ({ campaign }: DecisionContext) => campaign.economy.satisfaction;
const partnerOf = ({ dynasty, ruler }: DecisionContext) => (ruler.spouse ? characterOf(dynasty, ruler.spouse) : null);

/**
 * Bibliothèque des décisions royales. Pour en ajouter une : une règle ici, ses textes dans
 * `i18n/decisionTexts.ts`. Chacune garde au moins un choix gratuit et sans condition.
 */
export const DECISIONS: readonly DecisionRule[] = [
  /* ----- La noblesse, la ville, les marchands ----- */
  {
    id: "noblePrivileges", category: "court", tone: "offer", weight: 2, cooldown: 70, drawnBy: { authoritarian: 1.3 },
    cast: visitor("noble"),
    choices: [
      { id: "grant", gain: { gold: 220 }, modifiers: [{ id: "nobleExemption", weeks: 24 }], reputation: -5, legitimacy: 3, memory: "noblesFavoured", opinions: { noble: 30 }, deeds: { tradition: 1 }, suits: ["traditionalist", "extravagant"], offends: ["just"] },
      { id: "bargain", requires: { kind: "attribute", id: "diplomacy", min: 6 }, cost: { influence: 10 }, gain: { gold: 140 }, legitimacy: 2, opinions: { noble: 12 }, suits: ["diplomatic", "pragmatic"] },
      { id: "refuse", reputation: 5, opinions: { noble: -30 }, memory: "noblesRefused", followUp: { id: "nobleAnger", weeks: 8 }, veiled: true, deeds: { justice: 1 }, suits: ["just", "authoritarian", "honourable"], offends: ["traditionalist"] },
    ],
  },
  {
    id: "nobleAnger", category: "court", tone: "bad", weight: 0,
    cast: visitor("noble"),
    choices: [
      { id: "charm", gamble: { attribute: "charisma", chance: 0.5, win: { legitimacy: 7, prestige: 4, opinions: { noble: 25 } }, lose: { legitimacy: -5, modifiers: [{ id: "resentment", weeks: 8 }] } }, suits: ["charismatic", "diplomatic"] },
      { id: "yield", gain: { gold: 100 }, modifiers: [{ id: "nobleExemption", weeks: 18 }], legitimacy: -3, memory: "noblesFavoured", offends: ["authoritarian", "ambitious"], suits: ["manipulative"] },
      { id: "seize", gain: { gold: 260 }, legitimacy: -4, reputation: 3, opinions: { court: -6 }, deeds: { tyranny: 2 }, suits: ["ruthless", "authoritarian", "cruel", "jealous"], offends: ["just", "cautious"] },
    ],
  },
  {
    id: "waterPetition", category: "works", tone: "offer", weight: 2.5, cooldown: 60, drawnBy: { generous: 1.4, innovative: 1.3 },
    // Une fois les conduites posées, la demande est satisfaite pour de bon.
    cast: ({ campaign }) => (campaign.economy.modifiers.some(({ id }) => id === "newConduits") ? null : {}),
    choices: [
      { id: "build", cost: { gold: 240, stone: 160 }, modifiers: [{ id: "newConduits", weeks: null }], reputation: 9, deeds: { building: 1, mercy: 1 }, suits: ["generous", "innovative", "patient", "compassionate"] },
      { id: "tanks", cost: { influence: 10 }, reputation: 4, deeds: { mercy: 1 }, suits: ["pragmatic", "cautious"] },
      { id: "dismiss", reputation: -9, legitimacy: -2, deeds: { tyranny: 1 }, suits: ["cruel", "ruthless"], offends: ["generous", "just", "compassionate"] },
    ],
  },
  {
    id: "riskyVenture", category: "trade", tone: "offer", weight: 2, cooldown: 55, drawnBy: { ambitious: 1.5, impulsive: 1.6, cautious: 0.5 },
    cast: visitor("merchant", ({ campaign }) => campaign.stocks.gold >= 200),
    choices: [
      { id: "invest", cost: { gold: 300 }, gamble: { attribute: "administration", chance: 0.5, win: { gain: { gold: 720 }, prestige: 5, deeds: { wealth: 2 }, opinions: { merchant: 15 } }, lose: { reputation: -4, opinions: { merchant: -10 } } }, suits: ["ambitious", "impulsive", "extravagant", "curious"], offends: ["cautious"] },
      { id: "share", cost: { gold: 120 }, modifiers: [{ id: "goodVenture", weeks: 18 }], deeds: { wealth: 1 }, suits: ["patient", "pragmatic", "wise", "intelligent"] },
      { id: "decline", opinions: { merchant: -5 }, experience: 4, suits: ["cautious", "traditionalist"] },
    ],
  },
  {
    id: "protection", category: "war", tone: "offer", weight: 2, cooldown: 60, drawnBy: { ambitious: 1.3, diplomatic: 1.3 },
    cast: NOBODY,
    choices: [
      { id: "guards", cost: { gold: 160, food: 120 }, prestige: 9, gain: { influence: 14 }, deeds: { valor: 2 }, suits: ["ambitious", "just"] },
      { id: "envoys", cost: { influence: 8 }, gamble: { attribute: "diplomacy", chance: 0.55, win: { prestige: 7, gain: { influence: 24 }, deeds: { mercy: 1 } }, lose: { prestige: -3 } }, suits: ["diplomatic", "patient"] },
      { id: "refuse", prestige: -5, reputation: 2, suits: ["cautious", "pragmatic"], offends: ["ambitious", "generous"] },
    ],
  },
  {
    id: "hungryQuarter", category: "court", tone: "bad", weight: 5, cooldown: 45,
    cast: (context) => (satisfaction(context) < 52 ? {} : null),
    choices: [
      { id: "feed", cost: { food: 320 }, modifiers: [{ id: "openGranaries", weeks: 6 }], reputation: 8, deeds: { mercy: 2 }, suits: ["generous", "just", "religious", "compassionate"] },
      { id: "speak", gamble: { attribute: "charisma", chance: 0.5, win: { reputation: 7, legitimacy: 4, prestige: 3 }, lose: { reputation: -5, legitimacy: -3 } }, suits: ["charismatic"], offends: ["paranoid"] },
      { id: "guards", legitimacy: 3, reputation: -9, deeds: { tyranny: 2 }, suits: ["authoritarian", "cruel", "ruthless"], offends: ["generous", "just", "compassionate"] },
    ],
  },
  {
    id: "borderRaiders", category: "war", tone: "bad", weight: 1.8, cooldown: 60,
    cast: (context) => office("commander")(context) ?? {},
    choices: [
      { id: "strike", gamble: { attribute: "military", chance: 0.45, win: { prestige: 14, legitimacy: 4, deeds: { valor: 3 }, opinions: { commander: 12 } }, lose: { prestige: -6, reputation: -3, health: -4, opinions: { commander: -8 } } }, suits: ["ambitious", "impulsive", "ruthless"], offends: ["cautious"] },
      { id: "patrol", cost: { gold: 130, stone: 60 }, modifiers: [{ id: "patrolledRoads", weeks: 14 }], deeds: { valor: 1 }, suits: ["cautious", "patient"] },
      { id: "pay", cost: { gold: 90 }, legitimacy: -4, memory: "raidersPaid", suits: ["pragmatic", "diplomatic"], offends: ["ambitious", "ruthless"] },
      { id: "endure", reputation: -6, legitimacy: -3 },
    ],
  },
  {
    id: "officerTrial", category: "court", tone: "offer", weight: 2, cooldown: 65, drawnBy: { just: 1.5 },
    cast: NOBODY,
    choices: [
      { id: "judge", reputation: 7, legitimacy: 2, opinions: { court: -4 }, deeds: { justice: 3 }, suits: ["just", "wise", "intelligent"] },
      { id: "fine", gain: { gold: 190 }, reputation: -6, suits: ["pragmatic"], offends: ["just"] },
      { id: "example", legitimacy: 7, reputation: -7, opinions: { court: -6 }, deeds: { tyranny: 2 }, suits: ["cruel", "authoritarian", "ruthless", "vengeful"], offends: ["generous", "compassionate"] },
      { id: "forgive", opinions: { court: 8 }, reputation: -3, deeds: { mercy: 2 }, suits: ["generous", "religious", "loyal"], offends: ["authoritarian", "vengeful"] },
    ],
  },
  {
    id: "oldFriend", category: "court", tone: "offer", weight: 1.4, once: "reign",
    cast: visitor("friend"),
    choices: [
      { id: "help", cost: { gold: 90 }, opinions: { friend: 40 }, reputation: 3, health: 3, deeds: { mercy: 1 }, suits: ["generous", "charismatic", "compassionate"] },
      { id: "test", experience: 14, opinions: { friend: 10 }, deeds: { justice: 1 }, suits: ["just", "wise", "cautious", "honourable"] },
      { id: "send", opinions: { friend: -35 }, experience: 6, legitimacy: 2, suits: ["ruthless", "paranoid", "pragmatic"], offends: ["generous"] },
    ],
  },

  /* ----- La cour ----- */
  {
    id: "monument", category: "works", tone: "offer", weight: 2.2, once: "reign", drawnBy: { extravagant: 1.8, ambitious: 1.5, pragmatic: 0.6 },
    cast: (context) => {
      if (context.campaign.stocks.stone < 250) return null;
      return office("architect")(context) ?? visitor("architect")(context);
    },
    choices: [
      { id: "grand", cost: { gold: 420, stone: 480 }, prestige: 8, modifiers: [{ id: "greatWorks", weeks: 12 }], followUp: { id: "monumentDone", weeks: 12 }, opinions: { architect: 20 }, deeds: { building: 4 }, veiled: true, suits: ["extravagant", "ambitious", "religious"], offends: ["pragmatic", "cautious"] },
      { id: "modest", cost: { gold: 170, stone: 220 }, prestige: 7, opinions: { architect: 8 }, deeds: { building: 2 }, suits: ["patient", "just"] },
      { id: "refuse", opinions: { architect: -14 }, reputation: 2, suits: ["pragmatic", "cautious"], offends: ["extravagant"] },
    ],
  },
  {
    id: "monumentDone", category: "works", tone: "good", weight: 0,
    cast: NOBODY,
    choices: [
      { id: "people", prestige: 18, reputation: 9, memory: "monumentRaised", deeds: { building: 2, mercy: 1 }, suits: ["generous", "charismatic", "just"] },
      { id: "dynasty", prestige: 26, legitimacy: 6, memory: "monumentRaised", deeds: { building: 2, tradition: 1 }, suits: ["ambitious", "extravagant", "traditionalist"] },
      { id: "faith", prestige: 16, gain: { influence: 30 }, memory: "monumentRaised", deeds: { building: 2, faith: 2 }, suits: ["religious"] },
    ],
  },
  {
    id: "grandRite", category: "omen", tone: "offer", weight: 2.2, cooldown: 50, drawnBy: { religious: 1.8, traditionalist: 1.4 },
    cast: office("priest"),
    choices: [
      { id: "fund", cost: { gold: 170, food: 150 }, legitimacy: 8, modifiers: [{ id: "holySeason", weeks: 6 }], opinions: { priest: 16 }, deeds: { faith: 2 }, suits: ["religious", "traditionalist", "extravagant"] },
      { id: "simple", cost: { gold: 50 }, legitimacy: 3, opinions: { priest: 4 }, deeds: { faith: 1 }, suits: ["cautious", "patient"] },
      { id: "refuse", legitimacy: -4, opinions: { priest: -18 }, reputation: 2, deeds: { reform: 1 }, suits: ["innovative", "pragmatic"], offends: ["religious", "traditionalist"] },
    ],
  },
  {
    id: "spendingWarning", category: "trade", tone: "bad", weight: 3, cooldown: 45,
    cast: office("treasurer", ({ campaign }) => campaign.stocks.gold < 700),
    choices: [
      { id: "austerity", modifiers: [{ id: "austerity", weeks: 10 }], opinions: { treasurer: 14 }, deeds: { wealth: 1 }, suits: ["cautious", "pragmatic", "ruthless"] },
      { id: "sell", cost: { influence: 12 }, gain: { gold: 260 }, legitimacy: -3, opinions: { treasurer: 4 }, offends: ["traditionalist"], suits: ["manipulative"] },
      { id: "ignore", opinions: { treasurer: -14 }, reputation: 3, suits: ["extravagant", "impulsive"], offends: ["cautious"] },
    ],
  },
  {
    id: "slightedCourtier", category: "court", tone: "bad", weight: 3, cooldown: 40,
    cast: ({ dynasty }) => {
      const courtier = least(courtiersOf(dynasty), ({ opinion }) => opinion);
      return courtier && courtier.opinion < 5 ? { courtier: courtier.id } : null;
    },
    choices: [
      { id: "honour", cost: { gold: 110 }, opinions: { courtier: 30 }, suits: ["generous", "extravagant"] },
      { id: "talk", gamble: { attribute: "charisma", chance: 0.6, win: { opinions: { courtier: 24 }, experience: 6 }, lose: { opinions: { courtier: -8 } } }, suits: ["charismatic", "diplomatic", "patient"] },
      { id: "warn", legitimacy: 3, opinions: { courtier: -14 }, deeds: { tyranny: 1 }, suits: ["authoritarian", "ruthless"], offends: ["diplomatic"] },
      { id: "dismiss", act: "dismiss", reputation: 1, suits: ["paranoid", "impulsive", "vengeful"] },
    ],
  },
  {
    id: "rivalMinisters", category: "court", tone: "bad", weight: 1.8, cooldown: 60,
    cast: ({ dynasty }) => {
      const court = courtiersOf(dynasty);
      for (const first of court) {
        const second = court.find((other) => other.id > first.id && affinity(first.traits, other.traits) < 0);
        if (second) return { first: first.id, second: second.id };
      }
      return null;
    },
    choices: [
      { id: "first", opinions: { first: 18, second: -20 }, experience: 4 },
      { id: "second", opinions: { first: -20, second: 18 }, experience: 4 },
      { id: "both", requires: { kind: "attribute", id: "diplomacy", min: 5 }, cost: { influence: 8 }, opinions: { first: 8, second: 8 }, deeds: { justice: 1 }, suits: ["just", "diplomatic", "wise", "loyal"] },
      { id: "scold", opinions: { first: -8, second: -8 }, legitimacy: 4, suits: ["authoritarian", "impulsive"] },
    ],
  },
  {
    id: "conspiracy", category: "court", tone: "bad", weight: 6, cooldown: 50, drawnBy: { paranoid: 0.6 },
    cast: ({ dynasty }) => {
      const plotter = least(courtiersOf(dynasty), (person) => loyaltyOf(dynasty, person));
      // Un complot a toujours une cause visible : une fidélité déjà perdue.
      return plotter && loyaltyOf(dynasty, plotter) < 32 ? { plotter: plotter.id } : null;
    },
    choices: [
      { id: "expose", gamble: { attribute: "administration", chance: 0.55, win: { legitimacy: 9, prestige: 5, act: "dismiss", deeds: { justice: 1 } }, lose: { legitimacy: -7, opinions: { court: -8, plotter: -10 } } }, suits: ["just", "wise"] },
      { id: "purge", act: "dismiss", legitimacy: 2, reputation: -5, opinions: { court: -12 }, deeds: { tyranny: 2 }, suits: ["ruthless", "cruel", "paranoid", "jealous", "vengeful"], offends: ["generous", "loyal"] },
      { id: "pardon", opinions: { plotter: 45, court: 5 }, legitimacy: -3, deeds: { mercy: 3 }, veiled: true, suits: ["generous", "diplomatic", "religious", "loyal", "compassionate"], offends: ["paranoid", "ruthless", "vengeful"] },
    ],
  },
  {
    id: "newSchool", category: "works", tone: "offer", weight: 1.8, once: "dynasty", drawnBy: { innovative: 2, wise: 1.6, traditionalist: 0.6 },
    cast: office("scholar"),
    choices: [
      { id: "found", cost: { gold: 260, stone: 120 }, modifiers: [{ id: "schoolOfWells", weeks: null }], memory: "schoolFounded", prestige: 7, opinions: { scholar: 20 }, deeds: { learning: 3, reform: 2 }, suits: ["innovative", "wise", "intelligent", "curious"], offends: ["traditionalist"] },
      { id: "temple", cost: { gold: 130 }, legitimacy: 5, opinions: { scholar: -4 }, deeds: { faith: 1, learning: 1 }, suits: ["religious", "traditionalist", "intelligent"] },
      { id: "refuse", opinions: { scholar: -16 }, experience: 3, suits: ["pragmatic"], offends: ["innovative"] },
    ],
  },
  {
    id: "oldArchive", category: "omen", tone: "offer", weight: 1.6, once: "dynasty", drawnBy: { wise: 1.6 },
    cast: (context) => (context.week < 20 ? null : office("scholar")(context) ?? visitor("scholar")(context)),
    choices: [
      { id: "publish", legitimacy: -7, reputation: 9, prestige: 5, opinions: { scholar: 18 }, memory: "archiveOpened", deeds: { learning: 2, justice: 2 }, suits: ["just", "wise", "curious", "honourable"], offends: ["traditionalist"] },
      { id: "hide", legitimacy: 4, opinions: { scholar: -14 }, memory: "archiveHidden", followUp: { id: "archiveLeak", weeks: 20 }, veiled: true, deeds: { tradition: 1 }, suits: ["cautious", "paranoid", "manipulative"], offends: ["curious"] },
      { id: "rewrite", cost: { gold: 120 }, legitimacy: 9, opinions: { scholar: -24 }, memory: "archiveHidden", followUp: { id: "archiveLeak", weeks: 26 }, veiled: true, deeds: { tyranny: 1 }, suits: ["ruthless", "ambitious", "manipulative"], offends: ["just", "religious", "honourable"] },
    ],
  },
  {
    id: "archiveLeak", category: "omen", tone: "bad", weight: 0,
    cast: NOBODY,
    choices: [
      { id: "admit", legitimacy: -6, reputation: 8, memory: "archiveOpened", deeds: { justice: 2 }, suits: ["just", "religious", "honourable"] },
      { id: "deny", gamble: { attribute: "charisma", chance: 0.45, win: { legitimacy: 3 }, lose: { legitimacy: -12, reputation: -8 } }, suits: ["charismatic", "paranoid", "manipulative"] },
      { id: "silence", cost: { gold: 160 }, reputation: -4, deeds: { tyranny: 1 }, suits: ["ruthless", "authoritarian", "vengeful"], offends: ["just", "honourable"] },
    ],
  },
  {
    id: "starOmen", category: "omen", tone: "offer", weight: 1.6, cooldown: 80, drawnBy: { religious: 1.6 },
    cast: (context) => office("priest")(context) ?? {},
    choices: [
      { id: "fortune", legitimacy: 5, prestige: 3, deeds: { faith: 1 }, suits: ["religious", "charismatic", "traditionalist"] },
      { id: "study", experience: 16, opinions: { priest: -8, scholar: 10 }, deeds: { learning: 2 }, suits: ["wise", "innovative", "curious"], offends: ["religious"] },
      { id: "warning", reputation: 4, modifiers: [{ id: "austerity", weeks: 5 }], deeds: { faith: 1 }, suits: ["cautious"] },
    ],
  },
  {
    id: "royalLikeness", category: "court", tone: "offer", weight: 1.4, once: "reign", drawnBy: { extravagant: 1.8 },
    cast: NOBODY,
    choices: [
      { id: "ideal", cost: { gold: 90 }, prestige: 8, reputation: -2, suits: ["extravagant", "ambitious", "jealous"] },
      { id: "true", cost: { gold: 60 }, reputation: 5, prestige: 3, deeds: { justice: 1 }, suits: ["just", "wise"] },
      { id: "workers", reputation: 7, opinions: { court: -3 }, deeds: { mercy: 1 }, suits: ["generous", "pragmatic"], offends: ["extravagant"] },
    ],
  },

  /* ----- La famille ----- */
  {
    id: "matchmakers", category: "court", tone: "offer", weight: 6, cooldown: 36,
    cast: ({ dynasty, ruler, age, week }) => (ruler.spouse || age < 18 || age > 58 || week < 4 || dynasty.suitors.length > 0 ? null : {}),
    choices: [
      { id: "invite", act: "inviteSuitors", legitimacy: 2, suits: ["traditionalist", "charismatic"] },
      { id: "later", experience: 3, suits: ["patient", "cautious"] },
      { id: "never", legitimacy: -3, reputation: 4, prestige: 3, suits: ["ambitious", "impulsive"], offends: ["traditionalist"] },
    ],
  },
  {
    id: "giftedHeir", category: "court", tone: "good", weight: 3.5, cooldown: 26,
    cast: ({ dynasty, ruler, week }) => {
      const child = [...childrenOf(dynasty, ruler.id), ...successionOrder(dynasty)].find((person) => isAlive(person) && ageAt(person, week) >= 6 && !isAdult(person, week));
      return child ? { child: child.id } : null;
    },
    choices: [
      { id: "scholars", cost: { gold: 110 }, act: "study", study: "scholarship", opinions: { child: 8 }, deeds: { learning: 1 }, suits: ["wise", "innovative"] },
      { id: "barracks", cost: { food: 120 }, act: "study", study: "military", opinions: { child: 4 }, deeds: { valor: 1 }, suits: ["ambitious", "ruthless", "impulsive"] },
      { id: "council", cost: { influence: 10 }, act: "study", study: "administration", opinions: { child: 6 }, suits: ["cautious", "pragmatic", "authoritarian"] },
      { id: "streets", act: "study", study: "charisma", reputation: 4, opinions: { child: 10 }, suits: ["generous", "just", "charismatic"] },
    ],
  },
  {
    id: "familyQuarrel", category: "court", tone: "bad", weight: 2, cooldown: 50,
    cast: ({ dynasty, week }) => {
      const [elder, younger] = successionOrder(dynasty).filter((person) => isAdult(person, week));
      return elder && younger ? { elder: elder.id, younger: younger.id } : null;
    },
    choices: [
      { id: "elder", legitimacy: 4, opinions: { elder: 14, younger: -22 }, deeds: { tradition: 2 }, suits: ["traditionalist", "authoritarian"] },
      { id: "listen", gamble: { attribute: "diplomacy", chance: 0.55, win: { opinions: { elder: 12, younger: 12 }, prestige: 3 }, lose: { opinions: { elder: -10, younger: -10 }, legitimacy: -3 } }, suits: ["diplomatic", "patient", "just"] },
      { id: "share", cost: { gold: 130 }, opinions: { elder: 4, younger: 18 }, legitimacy: -2, suits: ["generous"], offends: ["traditionalist"] },
    ],
  },
  {
    id: "siblingAmbition", category: "court", tone: "offer", weight: 1.8, once: "reign",
    cast: ({ dynasty, ruler, week }) => {
      const sibling = siblingsOf(dynasty, ruler).find((person) => isAlive(person) && isAdult(person, week) && !roleOf(dynasty, person.id));
      return sibling ? { sibling: sibling.id } : null;
    },
    choices: [
      { id: "estate", cost: { gold: 150 }, opinions: { sibling: 28 }, suits: ["generous", "extravagant"] },
      { id: "duty", opinions: { sibling: 10 }, experience: 6, legitimacy: 2, suits: ["just", "pragmatic", "loyal"] },
      { id: "watch", opinions: { sibling: -20 }, legitimacy: 3, suits: ["paranoid", "authoritarian", "jealous"], offends: ["generous"] },
    ],
  },
  {
    id: "consortCause", category: "court", tone: "offer", weight: 2, cooldown: 60,
    cast: (context) => (partnerOf(context) ? { consort: partnerOf(context)!.id } : null),
    choices: [
      { id: "support", cost: { gold: 130, food: 80 }, reputation: 7, opinions: { consort: 20 }, deeds: { mercy: 1 }, suits: ["generous", "charismatic", "compassionate"], offends: ["jealous"] },
      { id: "together", opinions: { consort: 14 }, health: 3, experience: 4, suits: ["patient", "just"] },
      { id: "refuse", opinions: { consort: -20 }, gain: { influence: 6 }, suits: ["authoritarian", "pragmatic"], offends: ["generous"] },
    ],
  },
  {
    id: "heirMistake", category: "court", tone: "bad", weight: 2, cooldown: 60,
    cast: ({ dynasty, week }) => {
      const heir = heirOf(dynasty);
      return heir && isAdult(heir, week) ? { heir: heir.id } : null;
    },
    choices: [
      { id: "repay", gain: { gold: 60 }, opinions: { heir: -12 }, reputation: 6, deeds: { justice: 2 }, suits: ["just", "authoritarian", "honourable"] },
      { id: "cover", cost: { gold: 120 }, opinions: { heir: 16 }, reputation: -3, suits: ["generous", "paranoid"], offends: ["just", "honourable"] },
      { id: "teach", requires: { kind: "attribute", id: "administration", min: 6 }, opinions: { heir: 10 }, experience: 10, act: "study", study: "administration", suits: ["wise", "patient"] },
    ],
  },
  {
    id: "heirMarriage", category: "court", tone: "offer", weight: 4, cooldown: 40,
    cast: ({ dynasty, week }) => {
      const heir = heirOf(dynasty);
      return heir && !heir.spouse && ageAt(heir, week) >= 19 && ageAt(heir, week) <= 45 ? { heir: heir.id } : null;
    },
    choices: [
      { id: "bless", act: "blessMarriage", opinions: { heir: 22 }, reputation: 4, deeds: { mercy: 1 }, suits: ["generous", "charismatic"] },
      { id: "alliance", act: "blessMarriage", opinions: { heir: -10 }, gain: { influence: 25, gold: 120 }, prestige: 4, deeds: { tradition: 1 }, suits: ["pragmatic", "ambitious", "traditionalist", "manipulative"] },
      { id: "wait", opinions: { heir: -12 }, experience: 3, suits: ["cautious", "paranoid"] },
    ],
  },
  {
    id: "ward", category: "court", tone: "offer", weight: 3, once: "reign",
    cast: ({ dynasty, ruler, age, week }) => (age >= 40 && childrenOf(dynasty, ruler.id).filter(isAlive).length === 0 && week > 10 ? {} : null),
    choices: [
      { id: "adopt", act: "adopt", cost: { gold: 60 }, reputation: 6, legitimacy: -2, deeds: { mercy: 2 }, suits: ["generous", "just", "innovative", "compassionate"], offends: ["traditionalist"] },
      { id: "sponsor", cost: { gold: 80 }, reputation: 5, deeds: { learning: 1 }, suits: ["cautious", "pragmatic"] },
      { id: "decline", experience: 3, suits: ["traditionalist"] },
    ],
  },

  /* ----- Le souverain et la succession ----- */
  {
    id: "illness", category: "omen", tone: "bad", weight: 2.4, cooldown: 34,
    cast: ({ ruler, age }) => (age >= 44 || ruler.health < 60 ? {} : null),
    choices: [
      { id: "rest", health: 14, modifiers: [{ id: "royalRest", weeks: 5 }], suits: ["patient", "cautious", "wise"], offends: ["ambitious"] },
      { id: "healers", cost: { gold: 180 }, health: 12, suits: ["extravagant", "pragmatic"] },
      { id: "vigil", cost: { influence: 12 }, health: 7, legitimacy: 3, deeds: { faith: 1 }, suits: ["religious", "traditionalist"] },
      { id: "hide", health: -7, legitimacy: 5, experience: 12, veiled: true, suits: ["ambitious", "paranoid"], offends: ["cautious"] },
    ],
  },
  {
    id: "nameTheHeir", category: "court", tone: "offer", weight: 5, cooldown: 50,
    cast: ({ dynasty, age, week }) => {
      const [first, second] = successionOrder(dynasty).filter((person) => ageAt(person, week) >= 6);
      return age >= 50 && !dynasty.heirId && first && second ? { first: first.id, second: second.id } : null;
    },
    choices: [
      { id: "custom", act: "nameFirst", legitimacy: 5, deeds: { tradition: 1 }, suits: ["traditionalist", "cautious"] },
      { id: "merit", act: "nameBest", prestige: 3, deeds: { reform: 2 }, suits: ["pragmatic", "innovative", "wise"], offends: ["traditionalist"] },
      { id: "silence", legitimacy: -4, opinions: { first: -8 }, suits: ["paranoid"] },
    ],
  },
  {
    id: "rivalClaim", category: "court", tone: "bad", weight: 5, once: "reign",
    cast: ({ dynasty, reign, ruler, week }) => {
      if (dynasty.reigns.length < 2 || week - reign.startWeek > 60 || reign.legitimacy >= 60) return null;
      const rival = least(livingFamily(dynasty).filter((person) => person.royal && isAdult(person, week) && person.id !== ruler.spouse), ({ opinion }) => opinion);
      return rival && rival.opinion < 0 ? { rival: rival.id } : null;
    },
    choices: [
      { id: "reconcile", cost: { influence: 18 }, opinions: { rival: 40 }, legitimacy: 6, deeds: { mercy: 2 }, suits: ["diplomatic", "generous"] },
      { id: "council", gamble: { attribute: "charisma", chance: 0.55, win: { legitimacy: 14, prestige: 6, opinions: { rival: 5 } }, lose: { legitimacy: -9, opinions: { rival: -10 } } }, suits: ["charismatic", "just"] },
      { id: "exile", legitimacy: 5, reputation: -5, opinions: { rival: -40, family: -10 }, deeds: { tyranny: 2 }, suits: ["ruthless", "paranoid", "authoritarian", "vengeful"], offends: ["generous", "just"] },
    ],
  },
  {
    id: "firstDays", category: "court", tone: "good", weight: 0,
    cast: NOBODY,
    choices: [
      { id: "splendour", cost: { gold: 200, food: 150 }, legitimacy: 9, prestige: 8, modifiers: [{ id: "coronationJoy", weeks: 6 }], suits: ["extravagant", "charismatic", "ambitious"], offends: ["pragmatic"] },
      { id: "bread", cost: { food: 220 }, reputation: 12, legitimacy: 3, deeds: { mercy: 1 }, suits: ["generous", "just", "compassionate"] },
      { id: "work", experience: 25, legitimacy: 2, deeds: { reform: 1 }, suits: ["pragmatic", "innovative", "patient", "curious"] },
    ],
  },
  {
    id: "jubilee", category: "court", tone: "good", weight: 5, once: "reign",
    cast: ({ reign, week }) => (week - reign.startWeek >= 108 ? {} : null),
    choices: [
      { id: "feast", cost: { gold: 220, food: 250 }, prestige: 12, reputation: 8, modifiers: [{ id: "coronationJoy", weeks: 6 }], suits: ["extravagant", "generous"] },
      { id: "amnesty", reputation: 6, opinions: { court: 6, family: 6 }, deeds: { mercy: 2 }, suits: ["just", "religious"] },
      { id: "account", experience: 20, legitimacy: 6, deeds: { justice: 1, reform: 1 }, suits: ["wise", "pragmatic", "cautious", "intelligent"] },
    ],
  },
];

const byId = new Map(DECISIONS.map((decision) => [decision.id, decision]));
export const decisionRule = (id: DecisionId): DecisionRule => byId.get(id)!;
