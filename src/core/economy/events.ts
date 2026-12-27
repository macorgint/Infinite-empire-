import { rulesOf } from "@/core/difficulty";
import { weekOf } from "@/core/calendar";
import { reportCapital } from "@/core/capital/effects";
import type { Campaign, EconomicEventId, ResourceAmounts } from "@/core/types";
import { randomFor } from "@/core/world/seed";
import { EVENTS, eventDefinition } from "./eventLibrary";
import { missingFor, receive, spend } from "./inventory";
import { withModifier } from "./modifiers";
import { withResidents } from "./population";

const FIRST_WEEK = 3;
const MIN_GAP = 3;
const CHANCE = 0.38;
/** Semaines avant qu'un même événement puisse revenir. */
export const EVENT_COOLDOWN = 20;
/** En dessous, un malheur de plus ne serait qu'une punition. */
const FRAGILE_TREASURY = 150;

const isStruggling = ({ economy, stocks }: Campaign) =>
  stocks.gold < FRAGILE_TREASURY || economy.satisfaction < 40 || Object.values(economy.streaks).some((weeks) => weeks > 0);

/**
 * Tire l'événement de la semaine, s'il y en a un. Le tirage ne dépend que de la graine et
 * de la semaine : recharger la page ne change pas le sort.
 */
export function drawEvent(campaign: Campaign): EconomicEventId | null {
  const { economy, worldSeed, day } = campaign;
  const week = weekOf(day);
  const { events } = rulesOf(campaign);
  const last = economy.eventLog.at(-1);
  if (economy.event || week < FIRST_WEEK || (last && week - last.week < MIN_GAP)) return null;
  const random = randomFor(worldSeed, `economy-event-${week}`);
  if (!random.chance(CHANCE * events.frequency)) return null;
  const struggling = isStruggling(campaign);
  const candidates = EVENTS.filter(({ id, once, tone, when }) => {
    const seen = economy.eventLog.findLast((entry) => entry.id === id);
    if (seen && (once || week - seen.week < EVENT_COOLDOWN)) return false;
    if (tone === "bad" && struggling) return false;
    return when?.(campaign) ?? true;
  });
  // Un niveau exigeant penche vers les épreuves ; un niveau clément, vers les bonnes nouvelles.
  const pull = ({ weight, tone }: (typeof candidates)[number]) => weight * (tone === "bad" ? events.adversity : 1);
  let ticket = random.next() * candidates.reduce((total, event) => total + pull(event), 0);
  return candidates.find((event) => (ticket -= pull(event)) < 0)?.id ?? null;
}

export type ChoiceResult = { ok: true; campaign: Campaign } | { ok: false; missing: ResourceAmounts };

/** Applique une réponse, une seule fois : l'événement disparaît avec elle. */
export function answerEvent(campaign: Campaign, event: EconomicEventId, choiceId: string): ChoiceResult {
  if (campaign.economy.event !== event) return { ok: true, campaign };
  const choice = eventDefinition(event).choices.find(({ id }) => id === choiceId);
  if (!choice) throw new Error(`Choix inconnu : ${event}/${choiceId}`);
  const missing = missingFor(campaign.stocks, choice.cost ?? {});
  if (missing) return { ok: false, missing };
  let next = receive(spend(campaign, choice.cost ?? {}, "fortune"), choice.gain ?? {}, "fortune");
  if (choice.residents) next = withResidents(next, reportCapital(next.capital).housing, choice.residents);
  for (const { id, weeks } of choice.modifiers ?? []) next = withModifier(next, id, weeks === null ? null : weekOf(campaign.day) + weeks);
  return { ok: true, campaign: { ...next, economy: { ...next.economy, event: null } } };
}
