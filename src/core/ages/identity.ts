import type { Campaign, ChronicleEntry, HistoricPath } from "@/core/types";

/*
 * L'identité historique d'un empire. Elle ne se choisit pas : elle se lit dans la chronique, dans ce que l'empire a
 * vraiment fait pendant l'âge qui s'achève.
 */

type Leaning = Exclude<HistoricPath, "balanced">;
const BY_KIND: Readonly<Partial<Record<ChronicleEntry["kind"], readonly [Leaning, number]>>> = {
  warDeclared: ["military", 2], victory: ["military", 3], conquest: ["military", 4], commander: ["military", 1], alliance: ["diplomatic", 4], treaty: ["diplomatic", 2], peace: ["diplomatic", 2], landJoined: ["diplomatic", 2], vassal: ["diplomatic", 3],
  marriage: ["dynastic", 2], birth: ["dynastic", 1.5], accession: ["dynastic", 2], lineage: ["dynastic", 2], built: ["builder", 0.6], cityGrew: ["builder", 3], economicGoal: ["commercial", 1.5],
};
const BY_NOTE: Readonly<Record<string, readonly [Leaning, number]>> = {
  techDone: ["scholarly", 1], branchDone: ["scholarly", 4], mysterySolved: ["scholarly", 3], cityFounded: ["builder", 3], cityChartered: ["builder", 2], cityGrown: ["builder", 1], workDone: ["builder", 0.4], accordSigned: ["commercial", 2],
  merchantRenowned: ["commercial", 2], postOpened: ["commercial", 2], blocFormed: ["diplomatic", 3], blocJoined: ["diplomatic", 3],
};

export function pathWeights(campaign: Pick<Campaign, "dynasty">, since: number): Readonly<Record<Leaning, number>> {
  const total: Record<Leaning, number> = { military: 0, scholarly: 0, diplomatic: 0, commercial: 0, builder: 0, dynastic: 0 };
  for (const { week, kind, note, detail } of campaign.dynasty.chronicle) {
    if (week < since) continue;
    const found = kind === "milestone" ? (["commercial", detail?.startsWith("summat") ? 2 : 0.5] as const) : note ? BY_NOTE[note.kind] : BY_KIND[kind];
    if (found) total[found[0]] += found[1];
  }
  return total;
}

/** Une voie l'emporte quand elle pèse au moins le tiers de l'histoire ; sinon l'empire a tenu l'équilibre. */
export function pathSince(campaign: Pick<Campaign, "dynasty">, since: number): HistoricPath {
  const ranked = (Object.entries(pathWeights(campaign, since)) as [Leaning, number][]).toSorted((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const total = ranked.reduce((sum, [, weight]) => sum + weight, 0);
  const [best] = ranked;
  return best && total >= 5 && best[1] / total >= 0.34 ? best[0] : "balanced";
}
