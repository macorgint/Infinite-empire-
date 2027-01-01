"use client";

import { Rich } from "@/components/text/Rich";
import { PersonButton } from "@/components/dynasty/PersonButton";
import { useDynasty } from "@/components/dynasty/useDynasty";
import { Order, Price, Why } from "@/components/realm/parts";
import { birthChance, childrenOf, everyone, isAlive } from "@/core/dynasty";
import {
  INHERITANCES, INHERITANCE_IDS, MEASURES, MEASURE_IDS, TRADITIONS, TRADITION_IDS, birthFactors, birthOdds, checkInheritance, checkMeasure, checkTradition, hasMeasure, type HouseholdRefusal,
} from "@/core/lineage";
import type { Campaign, Character } from "@/core/types";
import { formatSigned, t } from "@/i18n";
import { nameOf } from "@/i18n/describeDynasty";
import { describeLineageRefusal } from "@/i18n/describeLineage";
import { weeksText } from "@/i18n/describeRealm";
import { lineageTexts } from "@/i18n/lineageTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { PrivateMatter } from "./PrivateMatter";

const say = (refusal: HouseholdRefusal | null) => refusal && describeLineageRefusal({ reason: "lineage", area: "house", refusal });
const oddsFor = (campaign: Campaign, person: Character, rulerId: string) => birthOdds(campaign, person, birthChance(person.id === rulerId, childrenOf(campaign.dynasty, person.id).length === 0));

/** Le foyer : chances de naissance, mesures, traditions et partage des biens. */
export function HouseholdSection() {
  const { household: text, measures, traditions, inheritances } = lineageTexts;
  const { campaign, dynasty, week, ruler } = useDynasty();
  const { act } = useCampaign();
  const { household } = campaign.lineage;
  const couples = everyone(dynasty).filter((person) => person.royal && isAlive(person) && person.spouse && dynasty.characters[person.spouse] && isAlive(dynasty.characters[person.spouse]!) && person.id !== ruler.spouse && !(dynasty.characters[person.spouse]!.royal && person.spouse < person.id));
  const reigning = couples.find(({ id }) => id === ruler.id);
  const others = couples.filter(({ id }) => id !== ruler.id);
  return (
    <>
      <p className="lead"><Rich text={text.intro} /></p>
      {reigning && <Couple person={reigning} />}
      <section>
        <h3>{text.measures}</h3>
        <ul className="customs">
          {MEASURE_IDS.map((id) => {
            const until = household.measures[id];
            const isOn = hasMeasure(campaign, id);
            const { cost, weeks, birth } = MEASURES[id];
            return (
              <li key={id} data-active={isOn}>
                <h4><Rich text={measures[id].name} plain /></h4><p><Rich text={measures[id].text} /></p><p className="effect"><Rich text={text.birthEffect(formatSigned(birth))} /></p>
                {isOn ? <p><strong>{text.active}</strong>{until ? `, ${text.until(weeksText(until - week))}` : ""}</p> : <><Price cost={cost} weeks={weeks ?? undefined} /><Order label={text.start} fullLabel={`${text.start}${t.colon}${measures[id].name}`} refusal={say(checkMeasure(campaign, id))} onOrder={() => act({ kind: "measure", id })} /></>}
              </li>
            );
          })}
        </ul>
      </section>
      <section>
        <h3>{text.traditions}</h3>
        <ul className="customs">
          {TRADITION_IDS.map((id) => (
            <li key={id} data-active={household.tradition?.id === id}>
              <h4><Rich text={traditions[id].name} plain /></h4><p><Rich text={traditions[id].text} /></p><p className="effect"><Rich text={text.birthEffect(formatSigned(TRADITIONS[id].birth))} /></p>
              {household.tradition?.id === id ? <strong>{text.current}</strong> : <><Price cost={TRADITIONS[id].cost} /><Order label={text.adopt} fullLabel={`${text.adopt}${t.colon}${traditions[id].name}`} refusal={say(checkTradition(campaign, id))} onOrder={() => act({ kind: "tradition", id })} /></>}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3>{text.inheritances}</h3>
        <ul className="customs">
          {INHERITANCE_IDS.map((id) => (
            <li key={id} data-active={household.inheritance.id === id}>
              <h4><Rich text={inheritances[id].name} plain /></h4><p><Rich text={inheritances[id].text} /></p><p className="effect"><Rich text={text.birthEffect(formatSigned(INHERITANCES[id].birth))} /></p>
              {household.inheritance.id === id ? <strong>{text.current}</strong> : <><Price cost={INHERITANCES[id].cost} /><Order label={text.adopt} fullLabel={`${text.adopt}${t.colon}${inheritances[id].name}`} refusal={say(checkInheritance(campaign, id))} onOrder={() => act({ kind: "inheritance", id })} /></>}
            </li>
          ))}
        </ul>
      </section>
      {others.length > 0 && <section><h3>{text.others}</h3>{others.map((person) => <Couple key={person.id} person={person} />)}</section>}
      <PrivateMatter person={ruler} />
    </>
  );
}

/** Un couple et ses chances d'accueillir un enfant dans la saison. */
function Couple({ person }: { person: Character }) {
  const { household: text, birthFactors: reasons } = lineageTexts;
  const { campaign, dynasty, ruler } = useDynasty();
  const partner = dynasty.characters[person.spouse!]!;
  const odds = oddsFor(campaign, person, ruler.id);
  return (
    <div className="couple">
      <h4><Rich text={text.couple(nameOf(dynasty, person), nameOf(dynasty, partner))} plain /></h4>
      <div className="affair-people"><PersonButton person={person} /><PersonButton person={partner} /></div>
      <p><strong><Rich text={odds > 0 ? text.odds(`${odds}${t.percent}`) : text.noOdds} plain /></strong></p>
      {odds > 0 && <Why label={text.why} unit={t.percent} items={birthFactors(campaign, person).map(({ id, points }) => ({ id, label: reasons[id], points }))} />}
    </div>
  );
}
