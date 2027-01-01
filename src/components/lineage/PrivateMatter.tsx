"use client";

import { Rich } from "@/components/text/Rich";
import { PersonButton } from "@/components/dynasty/PersonButton";
import { useDynasty } from "@/components/dynasty/useDynasty";
import { Order, Price, Why } from "@/components/realm/parts";
import { Meter } from "@/components/ui/Meter";
import { WEEKS_PER_SEASON } from "@/core/calendar";
import { ageAt } from "@/core/dynasty";
import { missingFor } from "@/core/economy";
import { bondKey } from "@/core/families";
import { AFFAIR_ACCEPTS, AFFAIR_AGE, AFFAIR_COST, affairFactors, affairOf, affairScore, companionsFor, secretChildrenOf } from "@/core/lineage";
import type { Character } from "@/core/types";
import { t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { nameOf } from "@/i18n/describeDynasty";
import { lineageTexts } from "@/i18n/lineageTexts";
import { useCampaign } from "@/state/CampaignProvider";

const SHOWN = 6;

/** Liaison d'un adulte de la famille : la commencer, la finir ou la dire. */
export function PrivateMatter({ person }: { person: Character }) {
  const { affair: text, affairFactors: reasons } = lineageTexts;
  const { campaign, dynasty, week } = useDynasty();
  const { act } = useCampaign();
  if (ageAt(person, week) < AFFAIR_AGE) return null;
  const current = affairOf(campaign, person.id);
  const other = current && dynasty.characters[current.a === person.id ? current.b : current.a];
  const missing = missingFor(campaign.stocks, AFFAIR_COST);
  const companions = current ? [] : companionsFor(campaign, person.id).map((one) => ({ one, score: affairScore(campaign, person, one) })).toSorted((a, b) => b.score - a.score || a.one.id.localeCompare(b.one.id)).slice(0, SHOWN);
  return (
    <details className="disclosure private-matter" open={current !== null || undefined}>
      <summary>{text.title}</summary>
      <p className="note"><Rich text={text.help} /></p>
      {current && other ? (
        <div className="affair" data-tone="covert">
          <p><Rich text={(current.known !== null ? text.currentKnown : text.current)(nameOf(dynasty, other))} /></p>
          <PersonButton person={other} />
          {current.known === null && <><Meter label={lineageTexts.profile.rumour} value={Math.round(current.rumour)} max={100} display={`${Math.round(current.rumour)}${t.percent}`} />
          <p className="note"><Rich text={text.rumour(`${Math.round(current.rumour)}${t.percent}`)} /></p></>}
          <div className="house-orders">
            <Order label={text.end} refusal={null} onOrder={() => act({ kind: "endAffair", id: current.id })} />
            {current.known === null && <div><Order label={text.reveal} refusal={null} tone="danger" onOrder={() => act({ kind: "revealAffair", id: current.id })} /><p className="note"><Rich text={text.revealHelp} /></p></div>}
          </div>
        </div>
      ) : companions.length === 0 ? <p><Rich text={text.none} /></p> : (
        <ul className="companions">
          {companions.map(({ one, score }) => {
            const isRefused = week - (campaign.lineage.refusals[bondKey(person.id, one.id)] ?? -99) < 2 * WEEKS_PER_SEASON;
            return (
              <li key={one.id}>
                <PersonButton person={one}><span>{t.dynasty.years(ageAt(one, week))}. {score >= AFFAIR_ACCEPTS ? text.chances.likely : text.chances.unlikely}</span></PersonButton>
                <Why items={affairFactors(campaign, person, one).map(({ id, points }) => ({ id, label: reasons[id], points }))} />
                <Price cost={AFFAIR_COST} />
                <Order label={text.start} fullLabel={`${text.start}${t.colon}${one.name}`} refusal={isRefused ? text.refused(one.name) : missing && t.refusals.missing(describeAmounts(missing))} onOrder={() => act({ kind: "courtInSecret", id: person.id, otherId: one.id })} />
              </li>
            );
          })}
        </ul>
      )}
      <SecretChildren person={person} />
    </details>
  );
}

/** Enfants que le monde croit d'un autre, et ce que le trône peut en dire. */
export function SecretChildren({ person }: { person: Character }) {
  const { profile: text, affair } = lineageTexts;
  const { campaign, dynasty } = useDynasty();
  const { act } = useCampaign();
  const children = secretChildrenOf(campaign, person.id);
  if (children.length === 0) return null;
  return (
    <section>
      <h4>{text.secrets}</h4>
      {children.map((child) => {
        const secret = campaign.lineage.hidden.find(({ childId }) => childId === child.id)!;
        const other = dynasty.characters[secret.parentId === person.id ? secret.otherId : secret.parentId];
        return (
          <div key={child.id} className="affair" data-tone="covert">
            <p><Rich text={text.secretChild(nameOf(dynasty, child), other ? nameOf(dynasty, other) : t.realm.none)} /></p>
            <PersonButton person={child} />
            <Meter label={text.rumour} value={Math.round(secret.rumour)} max={100} display={`${Math.round(secret.rumour)}${t.percent}`} />
            <Order label={text.acknowledge} refusal={null} onOrder={() => act({ kind: "revealChild", id: child.id })} />
            <p className="note"><Rich text={affair.revealHelp} /></p>
          </div>
        );
      })}
    </section>
  );
}
