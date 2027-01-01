"use client";

import { Rich } from "@/components/text/Rich";
import { AGE_IDS, INSTITUTIONS, courtFactors, currentAge, heldMonuments, rankOf } from "@/core/ages";
import { KingdomLink, Order, Why } from "@/components/realm/parts";
import { foreignKingdoms, haveContact } from "@/core/realm";
import type { AgeId, AgeRecord } from "@/core/types";
import { t } from "@/i18n";
import { ageTexts as text } from "@/i18n/ageTexts";
import { lineageTexts } from "@/i18n/lineageTexts";
import { describeBoons } from "@/i18n/capitalTexts";
import { describeSeason } from "@/i18n/describeDynasty";
import { nameOfWork } from "@/i18n/describeLineage";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { AgeEmblem } from "./AgeEmblem";
import { InstitutionChoice } from "./InstitutionChoice";
import { useState } from "react";
import type { InstitutionId } from "@/core/types";

/** Les sept âges sur une ligne, avec celui où se tient l'empire. */
export function AgeTimeline() {
  const { campaign } = useCampaign();
  const rank = rankOf(currentAge(campaign).id);
  return (
    <ol className="age-line" aria-label={text.timeline}>
      {AGE_IDS.map((id, index) => (
        <li key={id} data-state={index + 1 < rank ? "past" : index + 1 === rank ? "now" : "ahead"} aria-current={index + 1 === rank ? "step" : undefined}>
          <AgeEmblem age={id} size={44} /><span>{text.ages[id].name}</span>
        </li>
      ))}
    </ol>
  );
}

/** Ce que l'empire a vraiment vécu, âge par âge. */
export function AgeHistory() {
  const { campaign } = useCampaign();
  const monuments = heldMonuments(campaign);
  return (
    <>
      <section>
        <h3>{text.history}</h3>
        <ol className="age-history">{campaign.ages.log.toReversed().map((entry) => <Passage key={entry.id} entry={entry} />)}</ol>
      </section>
      <section>
        <h3>{text.monuments}</h3>
        {monuments.length === 0 ? <p className="note"><Rich text={text.noMonuments} /></p> : <ul className="finds">{monuments.map(({ ref, type, place, week }) => <li key={ref} className="find"><strong><Rich text={text.monumentEntry(nameOfWork(type), place)} plain /></strong><small><Rich text={describeSeason(week)} plain /></small><span>{text.historic}</span></li>)}</ul>}
      </section>
    </>
  );
}

function Passage({ entry: { id, week, institution, path, inferred, ruler } }: { entry: AgeRecord }) {
  const { act } = useCampaign();
  const [chosen, setChosen] = useState<InstitutionId | null>(null);
  return (
    <li>
      <AgeEmblem age={id} size={40} />
      <div>
        <strong>{text.ages[id].name}</strong>
        <small><Rich text={inferred ? text.inferred : text.historyEntry(describeSeason(week), ruler ?? "")} plain /></small>
        {path && <p><b>{text.paths[path].name}.</b> {text.paths[path].text}</p>}
        {institution && <p>{text.institutions[institution].name}{t.colon}<span className="effect"><Rich text={describeBoons(INSTITUTIONS[institution]).join(", ")} plain /></span></p>}
        {!institution && rankOf(id) > 1 && (
          <div className="stack">
            <p className="note"><Rich text={text.institutionOpen} /></p>
            <InstitutionChoice age={id} chosen={chosen} onChoose={setChosen} />
            <Order label={text.adopt} refusal={chosen ? null : text.refusals.institution} onOrder={() => chosen && act({ kind: "adoptInstitution", age: id, institution: chosen })} />
          </div>
        )}
      </div>
    </li>
  );
}

/** Les âges des autres royaumes : visibles dès que l'on se connaît. */
export function CourtAges() {
  const { campaign } = useCampaign();
  const { navigate } = useGameUi();
  const { realm, ages } = campaign;
  const own = rankOf(currentAge(campaign).id);
  const courts = foreignKingdoms(realm).filter(({ id, fallenWeek }) => fallenWeek === null && haveContact(realm, realm.playerId, id)).map(({ id }) => ({ id, age: (ages.courts[id]?.id ?? "firstCrowns") as AgeId })).toSorted((a, b) => rankOf(b.age) - rankOf(a.age) || a.id.localeCompare(b.id));
  return (
    <section>
      <h3>{text.realms}</h3>
      <p className="note"><Rich text={text.realmsText} /></p>
      {courts.length === 0 && <p>{lineageTexts.unions.unknownCourts} <button type="button" className="text-button" onClick={() => navigate("diplomacy")}>{t.views.diplomacy.label}</button></p>}
      <ul className="court-ages">
        {courts.map(({ id, age }) => {
          const rank = rankOf(age);
          return (
            <li key={id}>
              <AgeEmblem age={age} size={38} />
              <div>
                <KingdomLink id={id} />
                <span>{text.ages[age].name}</span>
                <small data-trend={rank > own ? "down" : rank < own ? "up" : undefined}>{rank > own ? text.ahead : rank < own ? text.behind : text.level}</small>
                <Why items={courtFactors(campaign, id).map(({ id: factor, points }) => ({ id: factor, label: text.courtFactors[factor], points }))} />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="note"><strong>{text.effects}.</strong> {text.effectsText}</p>
    </section>
  );
}
