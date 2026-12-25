import { weekOf } from "@/core/calendar";
import { changeStanding } from "@/core/dynasty/standing";
import { receive } from "@/core/economy/inventory";
import { note } from "@/core/journal";
import { gainInsight } from "@/core/research/insight";
import type { Aim, AimField, AimId, Aims, Campaign, Playstyle } from "@/core/types";
import { randomFor } from "@/core/world/seed";
import { AIMS } from "./library";
import { FIELD_OF } from "./state";

export * from "./library";
export * from "./state";

/** Trois desseins à la fois, chacun dans un domaine différent : de quoi choisir, jamais de quoi se perdre. */
export const MAX_AIMS = 3;
/** Semaines avant qu'une même sorte de dessein revienne. */
const REST = 18;
/** Un dessein laissé de côté si longtemps cède sa place sans bruit. */
const STALE = 108;
const DONE_KEPT = 60;

/** Goût de chaque manière de régner pour chaque domaine. Un poids nul écarte le domaine. */
const TASTES: Readonly<Record<Playstyle, Readonly<Record<AimField, number>>>> = {
  balanced: { exploration: 3, dynasty: 3, science: 3, commerce: 3, covert: 0.8, expansion: 1 },
  peaceful: { exploration: 4, dynasty: 4, science: 3, commerce: 3, covert: 0, expansion: 0 },
  commercial: { exploration: 2, dynasty: 2, science: 1.5, commerce: 6, covert: 2, expansion: 0.3 },
  scientific: { exploration: 4, dynasty: 1.5, science: 6, commerce: 1.5, covert: 0, expansion: 0.3 },
  expansionist: { exploration: 2, dynasty: 2, science: 1.5, commerce: 1.5, covert: 0.6, expansion: 6 },
};

const withAims = (campaign: Campaign, patch: Partial<Aims>): Campaign => ({ ...campaign, aims: { ...campaign.aims, ...patch } });

/** Chemin déjà fait et chemin total, comptés depuis le jour où le dessein est né. */
export function aimProgress(campaign: Campaign, { kind, from, goal, subject }: Aim): { value: number; target: number } {
  const target = Math.max(1, goal - from);
  return { value: Math.min(target, Math.max(0, Math.floor((AIMS[kind].measure(campaign, subject) ?? from) - from))), target };
}

/** Desseins possibles aujourd'hui, avec leur poids. */
export function possibleAims(campaign: Campaign): readonly { kind: AimId; weight: number }[] {
  const { aims, day } = campaign;
  const week = weekOf(day);
  const busy = new Set(aims.active.map(({ kind }) => FIELD_OF[kind]));
  return (Object.keys(AIMS) as AimId[]).flatMap((kind) => {
    const weight = TASTES[aims.style][FIELD_OF[kind]] / (1 + aims.done.filter((past) => past.kind === kind).length * 0.6);
    const last = aims.left[kind];
    return weight > 0 && !busy.has(FIELD_OF[kind]) && (last === undefined || week - last >= REST) && AIMS[kind].draft(campaign) ? [{ kind, weight }] : [];
  });
}

/** Ajoute au plus un dessein. */
function drawAim(campaign: Campaign): Campaign {
  const { aims, worldSeed, day } = campaign;
  if (aims.active.length >= MAX_AIMS) return campaign;
  const options = possibleAims(campaign);
  if (options.length === 0) return campaign;
  let roll = randomFor(worldSeed, `aim-${aims.nextId}-${weekOf(day)}`).next() * options.reduce((sum, { weight }) => sum + weight, 0);
  const { kind } = options.find(({ weight }) => (roll -= weight) < 0) ?? options.at(-1)!;
  const { goal, subject = null } = AIMS[kind].draft(campaign)!;
  const from = AIMS[kind].measure(campaign, subject);
  if (from === null || from >= goal) return campaign;
  return withAims(campaign, { nextId: aims.nextId + 1, active: [...aims.active, { id: `aim-${aims.nextId}`, kind, since: weekOf(day), from, goal, subject }] });
}

const leave = (campaign: Campaign, { id, kind }: Aim): Campaign => withAims(campaign, { active: campaign.aims.active.filter((other) => other.id !== id), left: { ...campaign.aims.left, [kind]: weekOf(campaign.day) } });

/** Une fois par semaine : récompense ce qui est atteint, oublie ce qui n'a plus de sens, puis propose la suite. */
export function advanceAims(campaign: Campaign): Campaign {
  const week = weekOf(campaign.day);
  let next = campaign;
  for (const aim of campaign.aims.active) {
    const { kind, subject, goal, since } = aim;
    const value = AIMS[kind].measure(next, subject);
    if (value !== null && value >= goal) {
      const { reward: { prestige, insight = 0, gain = {} } } = AIMS[kind];
      next = leave(next, aim);
      next = gainInsight(receive({ ...next, dynasty: changeStanding(next.dynasty, { prestige }) }, gain, "fortune"), insight);
      next = withAims(next, { done: [...next.aims.done, { kind, subject, week }].slice(-DONE_KEPT) });
      next = note(next, "goalMet", { weight: 2, tone: "good", params: { aim: kind, prestige, subject: subject ?? "" }, link: { to: "view", view: "dynasty" } });
    } else if (value === null || week - since >= STALE) next = leave(next, aim);
  }
  return drawAim(next);
}

/** Change de manière de régner. Les desseins que ce règne ne veut plus quittent la liste ; les autres restent. */
export function chooseStyle(campaign: Campaign, style: Playstyle): Campaign {
  if (campaign.aims.style === style) return campaign;
  return withAims(campaign, { style, active: campaign.aims.active.filter(({ kind }) => TASTES[style][FIELD_OF[kind]] > 0) });
}

/** Met un dessein de côté : un autre prendra sa place. */
export function dropAim(campaign: Campaign, id: string): Campaign {
  const aim = campaign.aims.active.find((other) => other.id === id);
  return aim ? leave(campaign, aim) : campaign;
}
