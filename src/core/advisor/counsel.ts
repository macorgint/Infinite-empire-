import { weekOf } from "@/core/calendar";
import type { AdvisorId, Campaign, CounselPace, CounselRecord, CounselSeverity, CounselState, WeekPlan } from "@/core/types";
import { SEVERITIES, listCounsel, type Counsel, type CounselSource } from "./sources";

/*
 * Mémoire du Conseil. Il retient ce qu'il a dit, pour ne pas le redire : une alerte reste tant que son motif dure,
 * une idée laissée de côté se tait d'elle-même, et un conseil écarté ne revient que si la situation change.
 */

export const ADVISORS: readonly AdvisorId[] = ["economic", "military", "diplomatic", "scientific", "royal"];
export const NO_COUNSEL: CounselState = { muted: [], pace: "regular", records: [] };
const RECORDS_KEPT = 60;

interface PaceRule { shown: ReadonlySet<CounselSeverity>; patience: number }
/** Ce que chaque rythme montre, et semaines pendant lesquelles une simple idée reste affichée. */
export const PACES: Readonly<Record<CounselPace, PaceRule>> = {
  essential: { shown: new Set(["urgent", "decision", "warning"]), patience: 9 },
  regular: { shown: new Set(["urgent", "decision", "warning", "opportunity"]), patience: 14 },
  everything: { shown: new Set(SEVERITIES), patience: 27 },
};
/** Une alerte ou une question ne s'efface jamais toute seule. */
const isLasting = (severity: CounselSeverity): boolean => severity === "urgent" || severity === "warning" || severity === "decision";

export type SeenCounsel = Counsel & { since: number; isNew: boolean };

/** Conseils à montrer maintenant : conseillers écoutés, rythme choisi, rien d'écarté ni de rabâché. */
export function visibleCounsel(campaign: Pick<Campaign, "counsel" | "day">, all: readonly Counsel[]): readonly SeenCounsel[] {
  const { muted, pace, records } = campaign.counsel;
  const { shown, patience } = PACES[pace];
  const week = weekOf(campaign.day);
  const known = new Map(records.map((record) => [record.key, record]));
  return all.flatMap((counsel): SeenCounsel[] => {
    if (muted.includes(counsel.advisor) || !shown.has(counsel.severity)) return [];
    const record = known.get(counsel.key);
    const isSame = record?.signature === counsel.signature;
    if (isSame && record?.state === "dismissed") return [];
    const since = isSame && record?.state === "open" ? record.since : week;
    return !isLasting(counsel.severity) && week - since > patience ? [] : [{ ...counsel, since, isNew: week - since <= 1 }];
  });
}

const recordOf = ({ key, signature, advisor, severity, source }: Counsel, week: number, state: CounselRecord["state"], since = week): CounselRecord => ({ key, signature, advisor, severity, source, since, last: week, state });

/** Chaque semaine : note les conseils nouveaux et clôt ceux dont la cause a disparu. */
export function keepCounsel(campaign: Campaign, plan: WeekPlan): Campaign {
  const { records } = campaign.counsel;
  const week = weekOf(campaign.day);
  const now = new Map(listCounsel(campaign, plan).map((counsel) => [counsel.key, counsel]));
  const kept = records.map((record): CounselRecord => {
    const counsel = now.get(record.key);
    if (!counsel) return record.state === "resolved" ? record : { ...record, state: "resolved" };
    now.delete(record.key);
    const isSame = counsel.signature === record.signature && record.state !== "resolved";
    return isSame ? { ...record, last: week } : recordOf(counsel, week, "open");
  });
  const next = [...kept, ...[...now.values()].map((counsel) => recordOf(counsel, week, "open"))];
  // Ce qui est encore vrai passe avant l'ancien quand la mémoire est pleine.
  const settled = next.filter(({ state }) => state === "resolved").toSorted((a, b) => a.last - b.last);
  const dropped = new Set(settled.slice(0, Math.max(0, next.length - RECORDS_KEPT)));
  return { ...campaign, counsel: { ...campaign.counsel, records: next.filter((record) => !dropped.has(record)) } };
}

/** Écarte un conseil tant que rien n'a changé. */
export function dismissCounsel(campaign: Campaign, counsel: Counsel): Campaign {
  const week = weekOf(campaign.day);
  const old = campaign.counsel.records.find(({ key }) => key === counsel.key);
  const record = recordOf(counsel, week, "dismissed", old?.signature === counsel.signature ? old.since : week);
  return { ...campaign, counsel: { ...campaign.counsel, records: [...campaign.counsel.records.filter(({ key }) => key !== counsel.key), record] } };
}
/** Rend sa place à un conseil écarté. */
export const recallCounsel = (campaign: Campaign, key: string): Campaign => ({
  ...campaign, counsel: { ...campaign.counsel, records: campaign.counsel.records.map((record) => (record.key === key && record.state === "dismissed" ? { ...record, state: "open", since: weekOf(campaign.day) } : record)) },
});
export const muteAdvisor = (campaign: Campaign, id: AdvisorId, isMuted: boolean): Campaign => ({ ...campaign, counsel: { ...campaign.counsel, muted: ADVISORS.filter((one) => (one === id ? isMuted : campaign.counsel.muted.includes(one))) } });
export const setPace = (campaign: Campaign, pace: CounselPace): Campaign => ({ ...campaign, counsel: { ...campaign.counsel, pace } });

/** Conseils passés, du plus récent au plus ancien. */
export const pastCounsel = ({ counsel }: Pick<Campaign, "counsel">): readonly (CounselRecord & { source: CounselSource })[] =>
  counsel.records.filter(({ state }) => state !== "open").toSorted((a, b) => b.last - a.last || b.since - a.since) as (CounselRecord & { source: CounselSource })[];

const SOURCES: ReadonlySet<unknown> = new Set<CounselSource["from"]>(["alert", "realm", "dynasty", "growth", "lineage", "state"]);
export const isSoundCounsel = (counsel: CounselState | undefined): boolean =>
  !!counsel && Array.isArray(counsel.muted) && counsel.muted.every((id) => ADVISORS.includes(id)) && counsel.pace in PACES && Array.isArray(counsel.records) &&
  counsel.records.every(({ key, since, last, source, advisor }) => typeof key === "string" && Number.isFinite(since) && Number.isFinite(last) && ADVISORS.includes(advisor) && SOURCES.has((source as CounselSource | null)?.from));
