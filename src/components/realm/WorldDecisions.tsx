"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { foreignKingdoms } from "@/core/realm";
import type { KingdomId } from "@/core/types";
import { courtTexts } from "@/i18n/courtTexts";
import { describeSeason } from "@/i18n/describeDynasty";
import { describeDecision } from "@/i18n/describeGrand";
import { kingdomName } from "@/i18n/describeRealm";
import { Banner, Pick } from "./parts";
import { useRealm } from "./useRealm";

const { world: text } = courtTexts;
const SHOWN = 14;

/** Ce que les autres royaumes ont décidé, et pourquoi : aucune cour n'agit sans raison. */
export function WorldDecisions() {
  const { campaign, realm } = useRealm();
  const [chosen, setChosen] = useState<KingdomId | "all">("all");
  const [count, setCount] = useState(SHOWN);
  const kingdoms = foreignKingdoms(realm);
  const decisions = kingdoms.filter(({ id }) => chosen === "all" || chosen === id).flatMap(({ id, decisions: own }) => own.map((decision, rank) => ({ id, decision, key: `${id}-${decision.week}-${rank}` }))).toSorted((a, b) => b.decision.week - a.decision.week);
  return (
    <section className="stack">
      <p className="note"><Rich text={text.intro} /></p>
      <Pick label={text.filter} value={chosen} options={[["all", text.all], ...kingdoms.map(({ id }) => [id, kingdomName(realm, id)] as const)]} onPick={setChosen} />
      {decisions.length === 0 ? <p><Rich text={text.empty} /></p> : (
        <ul className="moments">{decisions.slice(0, count).map(({ id, decision, key }) => <li key={key}><small><Rich text={describeSeason(decision.week)} plain /></small><span><Banner id={id} />{describeDecision(campaign, id, decision)}</span></li>)}</ul>
      )}
      {decisions.length > count && <button type="button" className="text-button" onClick={() => setCount(count + SHOWN)}>{text.more}</button>}
    </section>
  );
}
