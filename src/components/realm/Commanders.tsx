"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { PersonButton } from "@/components/dynasty/PersonButton";
import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { ageAt, loyaltyOf } from "@/core/dynasty";
import { missingFor } from "@/core/economy";
import { POST_COST, armiesOf, careerOf, commandBonus, commanderOf, dangerOf, eligibleOfficers, fameOf } from "@/core/realm";
import type { Character } from "@/core/types";
import { formatSigned, t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { armyName } from "@/i18n/describeRealm";
import { grandTexts } from "@/i18n/grandTexts";
import { stageTexts } from "@/i18n/stageTexts";
import { useGameUi } from "@/state/GameUiProvider";
import { Order, Pick } from "./parts";
import { useRealm } from "./useRealm";

const words = grandTexts.army;
const text = stageTexts.commanders;
/** Candidats montrés d'abord. */
const SHOWN = 6;

/** Ce qu'un chef de guerre vaut, ce qu'il a vécu et ce qu'il pourrait devenir. */
export function CareerCard({ person }: { person: Character }) {
  const { campaign } = useRealm();
  const { traits, experience, renown, battles, won } = careerOf(person);
  const { level, reasons } = dangerOf(campaign, person);
  const loyalty = loyaltyOf(campaign.dynasty, person);
  return (
    <div className="career">
      <Facts
        items={[
          { label: text.skill, value: <>{person.attributes.military} {t.resourceBar.of} 10<small>{text.bonus(formatSigned(Math.round(commandBonus(person))))}</small></> },
          { label: text.record, value: battles === 0 ? text.noBattle : text.battles(battles, won) },
          { label: text.fame, value: words.fames[fameOf(person)] },
        ]}
      />
      <div className="host-meters">
        <Meter label={text.loyalty} value={Math.round(loyalty)} max={100} tone={loyalty < 38 ? "carnelian" : loyalty < 60 ? "gold" : "turquoise"} />
        <Meter label={text.experience} value={Math.round(experience)} max={100} tone="gold" />
        <Meter label={text.renown} value={Math.round(renown)} max={100} tone="turquoise" />
      </div>
      <ul className="military-traits">
        {traits.map((id) => <li key={id}><strong>{words.traits[id].name}</strong><span data-trend="up">{words.traits[id].good}</span><span data-trend="down">{words.traits[id].bad}</span></li>)}
      </ul>
      <p className={level === "none" ? "note" : "warning"}>{level !== "none" && <Icon name="alert" size={18} />}<span>{words.dangers[level]}{level !== "none" && `. ${reasons.map((id) => text.reasons[id]).join(", ")}.`}</span></p>
    </div>
  );
}

/** Tous les chefs de guerre : ceux qui commandent, puis ceux qui attendent un commandement. */
export function CommandersSection() {
  const { campaign, realm, playerId, week } = useRealm();
  const { showOnMap } = useGameUi();
  const [all, setAll] = useState(false);
  const leading = armiesOf(realm, playerId).flatMap((army) => { const person = commanderOf(campaign, army); return person ? [{ army, person }] : []; });
  const waiting = eligibleOfficers(campaign, "commander").toSorted((a, b) => b.attributes.military - a.attributes.military);
  return (
    <>
      <p className="note"><Rich text={text.intro} /></p>
      <section>
        <h3>{text.leading}</h3>
        {leading.length === 0 ? <p className="note"><Rich text={text.nobody} /></p> : (
          <ul className="commander-list">
            {leading.map(({ army, person }) => (
              <li key={army.id} className="stack">
                <PersonButton person={person}><span>{t.dynasty.age(ageAt(person, week))}. {armyName(realm, army)}</span></PersonButton>
                <CareerCard person={person} />
                <button type="button" className="action" onClick={() => showOnMap({ kind: "army", id: army.id })}><Icon name="locate" size={20} />{t.realm.showOnMap}</button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h3>{text.waiting}</h3>
        {waiting.length === 0 && <p className="note"><Rich text={t.realm.land.noCandidate} /></p>}
        <ul className="commander-list">
          {waiting.slice(0, all ? undefined : SHOWN).map((person) => (
            <li key={person.id} className="stack">
              <PersonButton person={person}><span><Rich text={t.dynasty.age(ageAt(person, week))} plain /></span></PersonButton>
              <CareerCard person={person} />
              <Assign person={person} />
            </li>
          ))}
        </ul>
        {!all && waiting.length > SHOWN && <button type="button" className="text-button" onClick={() => setAll(true)}>{text.more(waiting.length - SHOWN)}</button>}
      </section>
    </>
  );
}

function Assign({ person }: { person: Character }) {
  const { campaign, realm, playerId, order } = useRealm();
  const armies = armiesOf(realm, playerId).filter(({ commanderId }) => commanderId === null);
  const [chosen, setChosen] = useState("");
  const army = armies.find(({ id }) => id === chosen) ?? armies[0];
  if (!army) return <p className="note"><Rich text={text.noArmy} /></p>;
  const missing = missingFor(campaign.stocks, POST_COST);
  return (
    <div className="assign">
      {armies.length > 1 && <Pick label={t.realm.land.armies} value={army.id} options={armies.map((other) => [other.id, armyName(realm, other)])} onPick={setChosen} />}
      <Order label={text.assign(armyName(realm, army))} refusal={missing && t.realm.missing(describeAmounts(missing))} onOrder={() => order({ kind: "commander", armyId: army.id, id: person.id })} />
    </div>
  );
}
