import { WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import { rulesOf } from "@/core/difficulty";
import { record, withDynasty } from "@/core/dynasty/edit";
import { addDeeds } from "@/core/dynasty/standing";
import { isAlive } from "@/core/dynasty/query";
import { missingFor, spend } from "@/core/economy/inventory";
import { note } from "@/core/journal";
import { isStanding, realmRandom } from "@/core/realm/query";
import type { Campaign, ResourceAmounts, StoryChoice, StoryEffects, Tale, TaleCast } from "@/core/types";
import { liveCourts } from "./abroad";
import { applyEffects, taleChance, weigh } from "./effects";
import { LEGACIES, isInLedger, leave, legaciesOf } from "./legacies";
import { TALES, taleRule, type CastDraft } from "./tales";

/** Récits menés en même temps, et repos entre deux débuts. */
const TALES_MOST = 2;
const TALE_GAP = 9;
const CHANCE = 0.34;
/** Semaines avant qu'un même récit puisse recommencer, avec d'autres acteurs ou d'autres souvenirs. */
export const TALE_COOLDOWN = 60;
/** Semaines de calme après une étape : les récits n'occupent jamais tout le trône. */
const STAGE_GAP = 2;

const isAsking = ({ economy, dynasty, realm, story }: Campaign): boolean => economy.event !== null || dynasty.decision !== null || dynasty.succession !== null || realm.event !== null || story.event !== null;
const editStory = (campaign: Campaign, patch: Partial<Campaign["story"]>): Campaign => ({ ...campaign, story: { ...campaign.story, ...patch } });

function castOf({ realm, families, dynasty }: Campaign, draft: CastDraft): TaleCast {
  const { kingdomId = null, landId = null, houseId = null, characterId = null } = draft;
  const names = {
    ...(kingdomId && { kingdom: realm.kingdoms[kingdomId]!.name }), ...(landId && { land: realm.lands[landId]!.name }), ...(houseId && { house: families.houses[houseId]!.name }), ...(characterId && { person: dynasty.characters[characterId]!.name }),
  };
  return { kingdomId, landId, houseId, characterId, names };
}

/** Un récit s'éteint quand ceux dont il parle ne sont plus là pour le vivre. */
const stillHolds = ({ realm, dynasty }: Campaign, { cast }: Tale): boolean =>
  (cast.kingdomId === null || isStanding(realm.kingdoms[cast.kingdomId]!)) && (cast.landId === null || realm.lands[cast.landId]!.ownerId === realm.playerId) &&
  (cast.characterId === null || (dynasty.characters[cast.characterId] !== undefined && isAlive(dynasty.characters[cast.characterId]!)));

/** Une saison de conséquences : chaque trace agit sur ceux qu'elle concerne. */
function turnLegacies(campaign: Campaign): Campaign {
  return legaciesOf(campaign).reduce((next, { kind, cast }) => { const { season } = LEGACIES[kind]; return season ? applyEffects(next, cast, season) : next; }, campaign);
}

function openStage(campaign: Campaign, week: number): Campaign {
  if (isAsking(campaign) || week - campaign.story.lastWeek < STAGE_GAP) return campaign;
  const due = campaign.story.tales.filter((tale) => tale.due <= week).toSorted((a, b) => a.due - b.due)[0];
  return due ? editStory(campaign, { event: due.id, lastWeek: week }) : campaign;
}

function beginTale(campaign: Campaign, week: number): Campaign {
  const { story, worldSeed } = campaign;
  if (isAsking(campaign) || story.tales.length >= TALES_MOST) return campaign;
  const lastStart = Math.max(-99, ...story.tales.map(({ start }) => start), ...story.log.map((entry) => entry.week));
  if (week - lastStart < TALE_GAP) return campaign;
  const random = realmRandom(worldSeed, `tale-${week}`);
  if (!random.chance(CHANCE * rulesOf(campaign).events.frequency)) return campaign;
  const ready = TALES.flatMap((rule) => {
    const last = story.log.findLast(({ kind }) => kind === rule.id);
    if (week < rule.from || story.tales.some(({ kind }) => kind === rule.id) || (last && week - last.week < TALE_COOLDOWN)) return [];
    const found = rule.begin(campaign);
    // Un récit déjà vécu cède la place à ceux que cette partie n'a pas encore racontés.
    return found ? [{ rule, cast: found.cast, weight: found.weight * (last ? 0.5 : 1) }] : [];
  });
  let ticket = random.next() * ready.reduce((sum, { weight }) => sum + weight, 0);
  const drawn = ready.find(({ weight }) => (ticket -= weight) < 0);
  if (!drawn) return campaign;
  const tale: Tale = { id: `tale-${story.nextId}`, kind: drawn.rule.id, stage: drawn.rule.first, cast: castOf(campaign, drawn.cast), start: week, due: week, path: [] };
  return editStory(campaign, { nextId: story.nextId + 1, tales: [...story.tales, tale], event: tale.id, lastWeek: week });
}

/** Une semaine d'histoires : les traces agissent ou s'éteignent, les récits avancent, un nouveau peut naître. */
export function advanceStory(campaign: Campaign): Campaign {
  const week = weekOf(campaign.day);
  let next = campaign;
  if (next.story.legacies.some(({ until }) => until !== null && until <= week)) next = editStory(next, { legacies: next.story.legacies.filter(({ until }) => until === null || until > week) });
  if (week % WEEKS_PER_SEASON === 5) next = turnLegacies(next);
  next = liveCourts(next, week);
  const lost = next.story.tales.filter((tale) => !stillHolds(next, tale));
  if (lost.length > 0) {
    next = editStory(next, { tales: next.story.tales.filter((tale) => !lost.includes(tale)), event: lost.some(({ id }) => id === next.story.event) ? null : next.story.event, log: [...next.story.log, ...lost.map(({ kind, path }) => ({ kind, week, path }))] });
    for (const { kind, cast } of lost) next = note(next, "taleFaded", { weight: 1, params: { tale: kind, ...cast.names }, link: { to: "view", view: "chronicle" } });
  }
  return beginTale(openStage(next, week), week);
}

/* ---------- Répondre ---------- */

export const currentTale = ({ story }: Pick<Campaign, "story">): Tale | null => story.tales.find(({ id }) => id === story.event) ?? null;
export const choicesOf = (tale: Tale): readonly StoryChoice[] => taleRule(tale.kind).stages[tale.stage]!;

export type TaleAnswer = { ok: true; campaign: Campaign; luck: "win" | "lose" | null } | { ok: false; refusal: { reason: "resources"; missing: ResourceAmounts } };

/** Effets d'une réponse à ce niveau de difficulté, l'issue incertaine à part. La fenêtre et la partie lisent les mêmes. */
export function readChoice(campaign: Campaign, choice: StoryChoice): { plain: StoryEffects; win: StoryEffects | null; lose: StoryEffects | null; chance: number | null } {
  const { gamble, ...rest } = choice;
  // Le prix se règle à part : il n'est pas un effet.
  const plain = { ...rest, cost: undefined };
  return { plain: weigh(campaign, plain), win: gamble ? weigh(campaign, gamble.win) : null, lose: gamble ? weigh(campaign, gamble.lose) : null, chance: gamble ? taleChance(campaign, gamble) : null };
}

/** Répond au récit ouvert, une seule fois. La suite dépend du choix, et parfois du souverain. */
export function answerTale(campaign: Campaign, taleId: string, choiceId: string): TaleAnswer {
  const tale = currentTale(campaign);
  if (!tale || tale.id !== taleId) return { ok: true, campaign, luck: null };
  const choice = choicesOf(tale).find(({ id }) => id === choiceId);
  if (!choice) throw new Error(`Choix inconnu : ${tale.kind}/${tale.stage}/${choiceId}`);
  const missing = missingFor(campaign.stocks, choice.cost ?? {});
  if (missing) return { ok: false, refusal: { reason: "resources", missing } };
  const week = weekOf(campaign.day);
  const { plain, win, lose, chance } = readChoice(campaign, choice);
  const luck = chance === null ? null : realmRandom(campaign.worldSeed, `${tale.id}-${tale.stage}-${tale.start}`).chance(chance) ? "win" as const : "lose" as const;
  const outcomes = [plain, ...(luck === "win" ? [win!] : luck === "lose" ? [lose!] : [])];
  let next = spend(campaign, choice.cost ?? {}, "realm");
  for (const outcome of outcomes) {
    next = applyEffects(next, tale.cast, outcome);
    if (!outcome.legacy) continue;
    next = leave(next, outcome.legacy.id, outcome.legacy.weeks, week, tale.cast, tale.kind);
    const { deed } = LEGACIES[outcome.legacy.id];
    if (deed) next = withDynasty(next, addDeeds(next.dynasty, { [deed]: 2 }));
  }
  const follow = outcomes.findLast((outcome) => outcome.next)?.next;
  const path = [...tale.path, `${tale.stage}:${choiceId}${luck ? `:${luck}` : ""}`];
  const others = next.story.tales.filter(({ id }) => id !== taleId);
  next = editStory(next, {
    event: null, tales: follow ? [...others, { ...tale, stage: follow.stage, due: week + follow.weeks, path }] : others,
    log: follow ? next.story.log : [...next.story.log, { kind: tale.kind, week, path }],
  });
  const { kingdomId, landId, houseId, characterId, names } = tale.cast;
  const told = record(next.dynasty, week, "tale", follow ? 1 : 2, characterId ? [characterId] : [], [tale.kind, tale.stage, choiceId, luck ?? ""].join("|"), { kingdomIds: kingdomId ? [kingdomId] : [], landId, houseId, names });
  return { ok: true, campaign: withDynasty(next, told), luck };
}

export { isInLedger };
