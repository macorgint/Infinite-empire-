"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { Meter } from "@/components/ui/Meter";
import {
  APPOINTMENT_COST, COURT_ROLES, ROLE_ATTRIBUTE, SALARY, ageAt, characterOf, checkAppointment, eligibleCourtiers, kinshipOf, loyaltyOf, relationshipFor, roleBonus,
} from "@/core/dynasty";
import { houseServants } from "@/core/empire/duties";
import type { Character, CourtRole } from "@/core/types";
import { t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { describeBonus } from "@/i18n/describeDynasty";
import { ConfirmButton } from "./ConfirmButton";
import { Explain } from "./Explain";
import { PersonButton } from "./PersonButton";
import { useDynasty } from "./useDynasty";

const { court: text, roles } = t.dynasty;

/** Les six charges de la cour, ce qu'elles donnent et ceux qui pourraient les tenir. */
export function CourtSection() {
  const { dynasty } = useDynasty();
  const [choosing, setChoosing] = useState<CourtRole | null>(null);
  // La charge vient d'être pourvue : le choix n'a plus lieu d'être.
  const open = choosing && !dynasty.court[choosing] ? choosing : null;
  return (
    <section>
      <h3>{text.title} <Explain name={text.loyalty}>{`${text.expect} ${text.salary(SALARY)}`}</Explain></h3>
      <ul className="offices">
        {COURT_ROLES.map((role) => {
          const id = dynasty.court[role];
          return (
            <li key={role} data-vacant={!id} data-open={open === role}>
              <header>
                <h4><Rich text={roles[role].name} plain /></h4>
                <p><Rich text={roles[role].duty} /></p>
              </header>
              {id ? <Holder role={role} person={characterOf(dynasty, id)} /> : open === role ? (
                <Candidates role={role} />
              ) : (
                <button type="button" className="action" onClick={() => setChoosing(role)}>{text.choose(roles[role].name)}</button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const Loyalty = ({ value }: { value: number }) => <Meter label={text.loyalty} value={value} max={100} tone={value < 35 ? "carnelian" : "turquoise"} />;

function Skill({ role, person }: { role: CourtRole; person: Character }) {
  const attribute = ROLE_ATTRIBUTE[role];
  return <Meter label={t.dynasty.attributes[attribute].name} value={person.attributes[attribute]} max={10} tone="gold" />;
}

function Holder({ role, person }: { role: CourtRole; person: Character }) {
  const { dynasty, command } = useDynasty();
  const effects = describeBonus(roleBonus(dynasty, role, person));
  return (
    <>
      <PersonButton person={person}>
        <span><Rich text={t.dynasty.relationships[relationshipFor(person.opinion)]} plain /></span>
        <span className="person-traits"><Rich text={person.traits.map((id) => t.dynasty.traits[id].name).join(", ")} plain /></span>
      </PersonButton>
      <div className="office-meters">
        <Skill role={role} person={person} />
        <Loyalty value={loyaltyOf(dynasty, person)} />
      </div>
      <p className="office-effect"><small>{text.effect}</small> {effects.join(", ") || text.noEffect}</p>
      <ConfirmButton key={person.id} label={text.dismiss} warning={text.dismissHelp} confirm={text.dismissConfirm} keep={text.keep} onConfirm={() => command({ kind: "dismiss", role })} />
    </>
  );
}

function Candidates({ role }: { role: CourtRole }) {
  const { campaign, dynasty, week, command } = useDynasty();
  const attribute = ROLE_ATTRIBUTE[role];
  const people = [...eligibleCourtiers(dynasty, week, houseServants(campaign))].sort((a, b) => b.attributes[attribute] - a.attributes[attribute]);
  if (people.length === 0) return <p className="note"><Rich text={text.noCandidates} /></p>;
  return (
    <div className="candidates">
      <p className="note">{text.appointCost(describeAmounts(APPOINTMENT_COST))} {text.salary(SALARY)}</p>
      <ul>
        {people.map((person) => {
          const refusal = checkAppointment(campaign, role, person.id);
          return (
            <li key={person.id}>
              <PersonButton person={person}>
                <span><Rich text={person.royal || kinshipOf(dynasty, person) !== "stranger" ? t.dynasty.kinships[kinshipOf(dynasty, person)] : t.dynasty.years(ageAt(person, week))} plain /></span>
                <span className="person-traits"><Rich text={person.traits.map((id) => t.dynasty.traits[id].name).join(", ")} plain /></span>
              </PersonButton>
              <div className="office-meters">
                <Skill role={role} person={person} />
                <Loyalty value={loyaltyOf(dynasty, person)} />
              </div>
              <p className="office-effect"><small>{text.would}</small> {describeBonus(roleBonus(dynasty, role, person)).join(", ") || text.noEffect}</p>
              <div className="order">
                <button type="button" className="action" aria-label={`${text.appoint}${t.colon}${person.name}`} aria-disabled={refusal !== null} onClick={() => command({ kind: "appoint", role, id: person.id })}>{text.appoint}</button>
                {refusal && <p className="order-refusal"><Rich text={refusal.reason === "resources" ? t.dynasty.family.needs(describeAmounts(refusal.missing)) : text.refusals[refusal.reason]} /></p>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
