"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { AttributeList } from "@/components/dynasty/AttributeList";
import { CharacterPortrait } from "@/components/dynasty/CharacterPortrait";
import { Dialog } from "@/components/dynasty/Dialog";
import { GenderTag } from "@/components/dynasty/GenderTag";
import { HouseCrest } from "@/components/dynasty/HousesSection";
import { TraitList } from "@/components/dynasty/TraitList";
import { useDynasty } from "@/components/dynasty/useDynasty";
import { Banner, Order, Price, Reasons } from "@/components/realm/parts";
import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import { missingFor } from "@/core/economy";
import { OFFERS, dowryOf, matchFactors, matchOdds, matchPromises, matchScore } from "@/core/families";
import { MAX_TERMS, addCosts, areSoundTerms, costOfTerms, termsFor, type RegistryEntry } from "@/core/lineage";
import type { Character, OfferId, TermId } from "@/core/types";
import { formatNumber, formatSigned, t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { describeOrigin, nameOf } from "@/i18n/describeDynasty";
import { describeDowry, matchHouse } from "@/i18n/describeFamily";
import { kingdomName } from "@/i18n/describeRealm";
import { lineageTexts } from "@/i18n/lineageTexts";
import { useCampaign } from "@/state/CampaignProvider";

/** Table de négociation : qui est cette personne, ce que l'on promet, et la réponse probable. */
export function Negotiation({ person, entry, onClose }: { person: Character; entry: RegistryEntry; onClose: () => void }) {
  const { registry: text, terms: words, suitors, benefits, complications, profile } = lineageTexts;
  const { campaign, dynasty, week } = useDynasty();
  const { act } = useCampaign();
  const [offer, setOffer] = useState<OfferId>("fair");
  const [terms, setTerms] = useState<readonly TermId[]>([]);
  const family = t.living.family;
  const { partner, houseId, kingdomId, kind } = entry;
  const isForeign = kingdomId !== null;
  const house = houseId ? campaign.families.houses[houseId]! : null;
  const parents = partner.parents.flatMap((id) => dynasty.characters[id]?.name ?? []);
  const blood = partner.life?.blood;
  const education = campaign.families.education[partner.id];
  const cost = addCosts(dowryOf(offer, isForeign), costOfTerms(terms));
  const missing = missingFor(campaign.stocks, cost);
  const odds = matchOdds(matchScore(campaign, person, entry, offer, terms));
  const promises = matchPromises(campaign, person, entry);
  const toggle = (id: TermId) => setTerms((before) => {
    const next = before.includes(id) ? before.filter((other) => other !== id) : [...before, id];
    return areSoundTerms(next, isForeign) ? next : before;
  });
  const lines = [
    ...(promises.claim && !terms.includes("renounceClaims") ? [family.marriage.claim(kingdomName(campaign.realm, promises.claim))] : []),
    ...(kingdomId ? [family.marriage.relation(kingdomName(campaign.realm, kingdomId), formatSigned(promises.relation))] : []),
    ...(house ? [family.marriage.stance(house.name, formatSigned(promises.stance))] : []),
    ...(promises.rivals.length > 0 ? [family.marriage.rivals(promises.rivals.map((id) => family.house(campaign.families.houses[id]!.name)).join(", "))] : []),
  ];
  return (
    <Dialog className="negotiation" labelledBy="negotiation-title" onClose={onClose}>
      <div className="event-body">
        <header className="person-head">
          <span className="naos"><CharacterPortrait dynasty={dynasty} person={partner} week={week} /></span>
          <div>
            <h2 id="negotiation-title"><Rich text={partner.name} plain /></h2>
            <p className="house-line">{house ? <HouseCrest kind={house.kind} /> : <Banner id={kingdomId} />}{matchHouse(campaign, entry)}</p>
            <p><GenderTag person={partner} />, {t.dynasty.years(entry.age)}</p>
            <p>{suitors[kind].name}. {suitors[kind].text}</p>
          </div>
          <button type="button" className="round-button" aria-label={t.dynasty.close} onClick={onClose}><Icon name="close" size={20} /></button>
        </header>
        <p>{profile.sections.marriages}{t.colon}<strong><Rich text={lineageTexts.household.couple(nameOf(dynasty, person), partner.name)} plain /></strong></p>
        <p className="lore"><Rich text={isForeign ? (blood ? profile.claim(kingdomName(campaign.realm, blood.kingdomId), profile.degrees[blood.degree]) : suitors.foreignNoble.text) : parents.length > 0 ? text.child(parents.join(", ")) : describeOrigin(dynasty, partner)} /></p>
        <Facts items={[
          { label: text.value, value: `${entry.value} / 100` }, { label: text.compatibility, value: `${entry.compatibility}${t.percent}` }, { label: text.rank, value: text.rankOf(entry.rank) },
          { label: text.prestige, value: formatNumber(entry.prestige) }, ...(house ? [{ label: text.influence, value: formatNumber(house.influence) }] : []),
          ...(education?.grade ? [{ label: text.education, value: family.education.outcome(family.paths[education.path].name, family.grades[education.grade]) }] : []),
        ]} />
        <TraitList traits={partner.traits} />
        <AttributeList attributes={partner.attributes} />
        <div className="weigh">
          <section><h3>{text.benefits}</h3><ul className="plain-list effect">{entry.benefits.map((id) => <li key={id}><Rich text={benefits[id]} /></li>)}</ul></section>
          <section><h3>{text.complications}</h3><ul className="plain-list drawback">{entry.complications.map((id) => <li key={id}><Rich text={complications[id]} /></li>)}</ul></section>
        </div>
        {lines.length > 0 && <p><strong>{family.marriage.promises}{t.colon}</strong>{lines.join(" ")}</p>}

        <h3><Rich text={family.marriage.offer} plain /></h3>
        <div className="filters" role="group" aria-label={family.marriage.offer}>
          {OFFERS.map((id) => <button key={id} type="button" aria-pressed={id === offer} onClick={() => setOffer(id)}>{family.offers[id]}{t.colon}{describeDowry(id, isForeign)}</button>)}
        </div>
        <h3>{text.terms}</h3>
        <p className="note"><Rich text={text.termsHelp} /></p>
        <div className="choices" role="group" aria-label={text.terms}>
          {termsFor(isForeign).map((id) => {
            const isOn = terms.includes(id);
            const price = costOfTerms([id]);
            return (
              <button key={id} type="button" aria-pressed={isOn} disabled={!isOn && (terms.length >= MAX_TERMS || !areSoundTerms([...terms, id], isForeign))} onClick={() => toggle(id)}>
                <strong>{words[id].name}</strong><span>{words[id].text}</span>{Object.keys(price).length > 0 && <small><Rich text={describeAmounts(price)} plain /></small>}
              </button>
            );
          })}
        </div>
        <section className="likely" data-odds={odds} aria-live="polite">
          <h3>{text.answer}{t.colon}{family.odds[odds]}</h3>
          <Reasons items={matchFactors(campaign, person, entry, offer, terms).map(({ id, points }) => ({ id, label: family.matchReasons[id], points }))} />
        </section>
        <Price cost={cost} />
        <Order label={family.marriage.propose} refusal={missing && t.refusals.missing(describeAmounts(missing))} onOrder={() => { act({ kind: "propose", personId: person.id, partnerId: partner.id, offer, terms }); if (!missing) onClose(); }} />
      </div>
    </Dialog>
  );
}
