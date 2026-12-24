"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { ADULT_AGE, ageAt, checkDesignation, claimOf, heirOf, isAdult, kinshipOf, successionOrder } from "@/core/dynasty";
import { t } from "@/i18n";
import { nameOf } from "@/i18n/describeDynasty";
import { Explain } from "./Explain";
import { PersonButton } from "./PersonButton";
import { useDynasty } from "./useDynasty";

const { succession: text } = t.dynasty;
const SHOWN = 6;

/** Qui régnerait aujourd'hui, dans quel ordre, et avec quel droit. */
export function SuccessionSection() {
  const { dynasty, week, command } = useDynasty();
  const [all, setAll] = useState(false);
  const order = successionOrder(dynasty);
  const heir = heirOf(dynasty);
  return (
    <>
      <section className="heir-banner" data-tone={!heir ? "warning" : isAdult(heir, week) ? "good" : "plain"}>
        <Icon name={heir ? "dynasty" : "alert"} size={30} />
        <div>
          <h3>{heir ? text.heir(nameOf(dynasty, heir)) : text.noHeir}</h3>
          {!heir && <p>{text.noHeirText}</p>}
          {heir && !isAdult(heir, week) && <p>{text.minor(nameOf(dynasty, heir), t.dynasty.years(ADULT_AGE - ageAt(heir, week)))}</p>}
        </div>
      </section>

      <section>
        <h3>{text.title} <Explain name={text.claim}>{text.claimHelp}</Explain></h3>
        {order.length === 0 ? <p className="note">{text.empty}</p> : (
          <ol className="heirs">
            {order.slice(0, all ? undefined : SHOWN).map((person, index) => {
              const refusal = checkDesignation(dynasty, person.id, week);
              return (
                <li key={person.id} data-designated={dynasty.heirId === person.id}>
                  <span className="heir-rank">{index + 1}</span>
                  <PersonButton person={person}>
                    <span>{t.dynasty.kinships[kinshipOf(dynasty, person)]}, {t.dynasty.years(ageAt(person, week))}</span>
                  </PersonButton>
                  <span className="heir-claim"><small>{text.claim}</small> <b>{claimOf(dynasty, person, week)}</b></span>
                  {refusal === null ? (
                    <button type="button" className="action" aria-label={`${text.designate}: ${person.name}`} onClick={() => command({ kind: "designate", id: person.id })}>{text.designate}</button>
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
        <p className="note">{text.price}</p>
      </section>

      <section className="tablet-inset">
        <h3>{text.law}: {t.dynasty.laws[dynasty.law].name}</h3>
        <p>{t.dynasty.laws[dynasty.law].text}</p>
      </section>
    </>
  );
}
