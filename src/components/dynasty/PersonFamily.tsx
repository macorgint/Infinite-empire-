"use client";

import { useState } from "react";
import { Choices, Order, Pick, Why } from "@/components/realm/parts";
import { Meter } from "@/components/ui/Meter";
import { ageAt } from "@/core/dynasty";
import {
  EDUCATION_PATHS, OFFERS, PATHS, SCHOOL_AGE, availableMentors, dowryOf, houseOfPerson, isMarriageable, lessonFactors, lifeStageOf, matchFactors, matchOdds, matchPromises, matchScore, matchesFor, relativesOf, strongestBonds,
} from "@/core/families";
import { missingFor } from "@/core/economy";
import type { Character, EducationPath, OfferId } from "@/core/types";
import { formatSigned, t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { describeDowry, matchHouse } from "@/i18n/describeFamily";
import { kingdomName } from "@/i18n/describeRealm";
import { nameOf } from "@/i18n/describeDynasty";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { AttributeList } from "./AttributeList";
import { CharacterPortrait } from "./CharacterPortrait";
import { GenderTag } from "./GenderTag";
import { Explain } from "./Explain";
import { TraitList } from "./TraitList";
import { useDynasty } from "./useDynasty";

const text = t.living.family;

/** Maison, âge de la vie et accès à l'arbre. */
export function PersonHouse({ person }: { person: Character }) {
  const { campaign, week } = useDynasty();
  const { showInTree } = useGameUi();
  const house = houseOfPerson(campaign, person.id);
  const education = campaign.families.education[person.id];
  return (
    <p className="person-house">
      {house && <strong>{text.house(house.name)}</strong>}
      <span>{text.stages[lifeStageOf(person, week)]}</span>
      {education?.grade && <span>{text.education.outcome(text.paths[education.path].name, text.grades[education.grade])}</span>}
      {house && <button type="button" className="text-button" onClick={() => showInTree(person.id)}>{text.openTree}</button>}
    </p>
  );
}

/** Toute la parenté, rangée par lien. */
export function Relatives({ person }: { person: Character }) {
  const { dynasty, campaign } = useDynasty();
  const { openPerson } = useGameUi();
  const groups = relativesOf(dynasty, campaign.families.unions, person).filter(({ kin }) => !["spouse", "parent", "child"].includes(kin));
  if (groups.length === 0) return null;
  return (
    <details className="disclosure">
      <summary>{text.person.kinTitle} ({groups.reduce((sum, { people }) => sum + people.length, 0)})</summary>
      <dl className="kin">
        {groups.map(({ kin, people }) => (
          <div key={kin}>
            <dt>{text.kin[kin]}</dt>
            <dd>{people.map((other) => <button key={other.id} type="button" className="text-button" data-deceased={other.deathWeek !== null} onClick={() => openPerson(other.id)}>{nameOf(dynasty, other)}{other.deathWeek !== null ? " †" : ""}</button>)}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

const BONDS_SHOWN = 6;

/** Liens les plus marquants avec les vivants, et leurs raisons. */
export function Bonds({ person }: { person: Character }) {
  const { dynasty, campaign } = useDynasty();
  const { openPerson } = useGameUi();
  const house = houseOfPerson(campaign, person.id);
  const near = new Set([...relativesOf(dynasty, campaign.families.unions, person).flatMap(({ people }) => people.map(({ id }) => id)), ...(house?.members ?? []), ...Object.keys(campaign.families.bonds).filter((key) => key.split("|").includes(person.id)).flatMap((key) => key.split("|"))]);
  const bonds = strongestBonds(campaign, person.id, [...near].flatMap((id) => dynasty.characters[id] ?? [])).slice(0, BONDS_SHOWN);
  return (
    <section>
      <h3>{text.person.bondsTitle}</h3>
      {bonds.length === 0 && <p className="note">{text.person.noBonds}</p>}
      <ul className="bonds">
        {bonds.map(({ person: other, bond }) => (
          <li key={other.id} data-tone={bond.value >= 10 ? "good" : bond.value <= -12 ? "bad" : "plain"}>
            <button type="button" className="text-button" onClick={() => openPerson(other.id)}>{other.name}</button>
            <span>{bond.kin && `${text.kin[bond.kin]}. `}<strong>{text.person.bondOf(text.bonds[bond.kind], formatSigned(bond.value))}</strong></span>
            <Why label={text.person.more} items={bond.factors.map(({ id, points }, index) => ({ id: `${id}-${index}`, label: text.bondReasons[id], points }))} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Voie, maître et progrès d'un enfant de la maison. */
export function Schooling({ person }: { person: Character }) {
  const { campaign, dynasty, week } = useDynasty();
  const { act } = useCampaign();
  const current = campaign.families.education[person.id] ?? null;
  const words = text.education;
  if (ageAt(person, week) < SCHOOL_AGE) return <section><h3>{words.title}</h3><p className="note">{words.tooYoung}</p></section>;
  const order = (path: EducationPath, mentorId: string | null) => act({ kind: "educate", id: person.id, path, mentorId });
  const main = current ? PATHS[current.path].main : null;
  const mentors = main ? availableMentors(campaign, person.id).toSorted((a, b) => b.attributes[main] - a.attributes[main]).slice(0, 10) : [];
  const known = current?.mentorId ? dynasty.characters[current.mentorId] : undefined;
  const teachers = known && !mentors.includes(known) ? [known, ...mentors] : mentors;
  return (
    <section>
      <h3>{words.title} <Explain name={words.title}>{words.help}</Explain></h3>
      {!current && <p>{words.none}.</p>}
      <Choices label={words.title} current={current?.path ?? ("" as EducationPath)} options={EDUCATION_PATHS.map((id) => ({ id, name: text.paths[id].name, text: text.paths[id].text }))} onChoose={(path) => order(path, null)} />
      {current && main && (
        <>
          <Meter label={words.quality} value={Math.round(current.quality)} max={100} display={`${Math.round(current.quality)} / 100`} />
          <Why label={words.yearly} items={[...lessonFactors(campaign, person, current)].map(({ id, points }) => ({ id, label: words.factors[id], points }))} />
          <Pick
            label={words.teacher} value={current.mentorId ?? ""} onPick={(id) => order(current.path, id || null)}
            options={[["", words.noTeacher], ...teachers.map((teacher) => [teacher.id, `${teacher.name}, ${t.dynasty.attributes[main].name.toLowerCase()} ${teacher.attributes[main]}`] as const)]}
          />
          <p className="note">{words.switchNote}</p>
        </>
      )}
    </section>
  );
}

/** Choix d'un parti et d'une dot pour un célibataire de la maison. */
export function Matchmaking({ person }: { person: Character }) {
  const { campaign, dynasty, week } = useDynasty();
  const { act } = useCampaign();
  const [chosen, setChosen] = useState<string | null>(null);
  const [offer, setOffer] = useState<OfferId>("fair");
  const words = text.marriage;
  const pending = campaign.families.proposals.find(({ personId }) => personId === person.id);
  if (pending) return <section><h3>{words.title}</h3><p>{words.asked(pending.partner.name)}, {words.days(Math.max(0, pending.answerDay - campaign.day))}.</p></section>;
  if (!isMarriageable(campaign, person)) return null;
  const ranked = matchesFor(campaign, person.id).map((match) => ({ match, score: matchScore(campaign, person, match, offer) })).toSorted((a, b) => b.score - a.score);
  const picked = ranked.find(({ match }) => match.partner.id === chosen) ?? ranked[0];
  const missing = picked ? missingFor(campaign.stocks, dowryOf(offer, picked.match.kingdomId !== null)) : null;
  const promises = picked && matchPromises(campaign, person, picked.match);
  return (
    <details className="disclosure matchmaking">
      <summary>{words.title}</summary>
      <p className="note">{words.help}</p>
      {!picked || !promises ? <p>{words.none}</p> : (
        <>
          <ul className="matches" role="group" aria-label={words.title}>
            {ranked.map(({ match, score }) => (
              <li key={match.partner.id}>
                <button type="button" aria-pressed={match.partner.id === picked.match.partner.id} onClick={() => setChosen(match.partner.id)}>
                  <span className="person-portrait"><CharacterPortrait dynasty={dynasty} person={match.partner} week={week} /></span>
                  <span className="person-text"><strong>{match.partner.name}, {ageAt(match.partner, week)}</strong><GenderTag person={match.partner} /><span>{matchHouse(campaign, match)}</span><small data-odds={matchOdds(score)}>{text.odds[matchOdds(score)]}</small></span>
                </button>
              </li>
            ))}
          </ul>
          <div className="filters" role="group" aria-label={words.offer}>
            {OFFERS.map((id) => <button key={id} type="button" aria-pressed={id === offer} onClick={() => setOffer(id)}>{text.offers[id]}{t.colon}{describeDowry(id, picked.match.kingdomId !== null)}</button>)}
          </div>
          <Why label={words.why} items={matchFactors(campaign, person, picked.match, offer).map(({ id, points }) => ({ id, label: text.matchReasons[id], points }))} />
          <p><strong>{words.promises}{t.colon}</strong>{[
            promises.heirs ? words.heirs : words.noHeirs,
            ...(promises.claim ? [words.claim(kingdomName(campaign.realm, promises.claim)), words.relation(kingdomName(campaign.realm, promises.claim), formatSigned(promises.relation))] : []),
            ...(picked.match.houseId ? [words.stance(campaign.families.houses[picked.match.houseId]!.name, formatSigned(promises.stance))] : []),
            ...(promises.rivals.length > 0 ? [words.rivals(promises.rivals.map((id) => text.house(campaign.families.houses[id]!.name)).join(", "))] : []),
          ].join(" ")}</p>
          <TraitList traits={picked.match.partner.traits} />
          <AttributeList attributes={picked.match.partner.attributes} />
          <Order label={words.propose} refusal={missing && t.refusals.missing(describeAmounts(missing))} onOrder={() => act({ kind: "propose", personId: person.id, partnerId: picked.match.partner.id, offer })} />
        </>
      )}
    </details>
  );
}
