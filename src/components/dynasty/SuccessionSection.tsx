"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { ADULT_AGE, ageAt, checkDesignation, claimOf, heirOf, isAdult, kinshipOf, successionOrder } from "@/core/dynasty";
import { MEASURES_OF_CLAIM, measuresOf } from "@/core/lineage";
import { lineageTexts } from "@/i18n/lineageTexts";
import { formatSigned, t } from "@/i18n";
import { nameOf } from "@/i18n/describeDynasty";
import { Explain } from "./Explain";
import { PersonButton } from "./PersonButton";
import { useDynasty } from "./useDynasty";
import { Order, Pick, Price } from "@/components/realm/parts";
import { LAW_COST, LAW_TASTES, SUCCESSION_LAWS, checkLaw, greatHouses, rivalsOf } from "@/core/families";
import type { HouseKind, SuccessionLaw } from "@/core/types";
import { describeLivingRefusal } from "@/i18n/describeLiving";
import { useCampaign } from "@/state/CampaignProvider";

const { succession: text } = t.dynasty;
const SHOWN = 6;

/** Qui régnerait aujourd'hui, dans quel ordre, et avec quel droit. */
export function SuccessionSection() {
  const { campaign, dynasty, week, command } = useDynasty();
  const [all, setAll] = useState(false);
  const order = successionOrder(dynasty);
  const heir = heirOf(dynasty);
  return (
    <>
      <section className="heir-banner" data-tone={!heir ? "warning" : isAdult(heir, week) ? "good" : "plain"}>
        <Icon name={heir ? "dynasty" : "alert"} size={30} />
        <div>
          <h3><Rich text={heir ? text.heir(nameOf(dynasty, heir)) : text.noHeir} plain /></h3>
          {!heir && <p><Rich text={text.noHeirText} /></p>}
          {heir && !isAdult(heir, week) && <p><Rich text={text.minor(nameOf(dynasty, heir), t.dynasty.years(ADULT_AGE - ageAt(heir, week)))} /></p>}
        </div>
      </section>

      <section>
        <h3>{text.title} <Explain name={text.claim}>{text.claimHelp}</Explain></h3>
        {order.length === 0 ? <p className="note"><Rich text={text.empty} /></p> : (
          <ol className="heirs">
            {order.slice(0, all ? undefined : SHOWN).map((person, index) => {
              const refusal = checkDesignation(dynasty, person.id, week);
              return (
                <li key={person.id} data-designated={dynasty.heirId === person.id}>
                  <span className="heir-rank">{index + 1}</span>
                  <PersonButton person={person}>
                    <span>{t.dynasty.kinships[kinshipOf(dynasty, person)]}, {t.dynasty.years(ageAt(person, week))}</span>
                  </PersonButton>
                  <span className="heir-claim"><small>{text.claim}</small> <b><Rich text={claimOf(dynasty, person, week)} plain /></b></span>
                  <details className="disclosure heir-measures"><summary>{lineageTexts.profile.measuresTitle}</summary><p className="note"><Rich text={lineageTexts.profile.backingHelp} /></p><dl className="lines">{MEASURES_OF_CLAIM.map((id) => <div key={id}><dt>{lineageTexts.claimMeasures[id].name}</dt><dd><Rich text={Math.round(measuresOf(campaign, person)[id])} /></dd></div>)}</dl></details>
                  {refusal === null ? (
                    <button type="button" className="action" aria-label={`${text.designate}${t.colon}${person.name}`} onClick={() => command({ kind: "designate", id: person.id })}>{text.designate}</button>
                  ) : (
                    <span className="note">{refusal === "already" ? <strong>{text.designated}</strong> : text.refusals[refusal]}</span>
                  )}
                </li>
              );
            })}
          </ol>
        )}
        {!all && order.length > SHOWN && (
          <button type="button" className="text-button" onClick={() => setAll(true)}>{text.others} ({order.length - SHOWN})</button>
        )}
        <p className="note"><Rich text={text.price} /></p>
      </section>

      <section className="tablet-inset">
        <h3>{text.law}{t.colon}{t.dynasty.laws[dynasty.law].name}</h3>
        <p><Rich text={t.dynasty.laws[dynasty.law].text} /></p>
        <LawChange />
      </section>
      <Rivals />
    </>
  );
}

const { law: words } = t.living.family;

/** Une autre tradition, son prix et ce qu'en penseront les maisons. */
function LawChange() {
  const { campaign, dynasty } = useDynasty();
  const { act } = useCampaign();
  const others = SUCCESSION_LAWS.filter((law) => law !== dynasty.law);
  const [chosen, setChosen] = useState<SuccessionLaw>(others[0]!);
  const law = chosen === dynasty.law ? others[0]! : chosen;
  const refusal = checkLaw(campaign, law);
  const tastes = greatHouses(campaign.families).map(({ name, kind }) => ({ name, points: LAW_TASTES[law][kind as Exclude<HouseKind, "royal">] })).filter(({ points }) => points !== 0);
  return (
    <details className="disclosure">
      <summary>{words.title}</summary>
      <p className="note"><Rich text={words.help} /></p>
      <Pick label={text.law} value={law} options={others.map((id) => [id, t.dynasty.laws[id].name] as const)} onPick={(id) => setChosen(id as SuccessionLaw)} />
      <p><Rich text={t.dynasty.laws[law].text} /></p>
      <p className="note"><Rich text={tastes.map(({ name, points }) => words.taste(name, formatSigned(points))).join(", ")} /></p>
      <Price cost={LAW_COST} />
      <Order label={words.adopt} refusal={refusal && describeLivingRefusal(refusal)} onOrder={() => act({ kind: "changeLaw", law })} />
    </details>
  );
}

function Rivals() {
  const { campaign, dynasty } = useDynasty();
  const rivals = rivalsOf(campaign);
  return (
    <section>
      <h3>{words.rivals}</h3>
      {rivals.length === 0 ? <p className="note"><Rich text={words.noRivals} /></p> : <ul className="heirs">{rivals.map((person) => <li key={person.id}><PersonButton person={person}><span><Rich text={t.dynasty.kinships[kinshipOf(dynasty, person)]} plain /></span></PersonButton></li>)}</ul>}
    </section>
  );
}
