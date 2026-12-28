"use client";

import { Rich } from "@/components/text/Rich";
import { Choices, Pick, Why } from "@/components/realm/parts";
import { Meter } from "@/components/ui/Meter";
import { ageAt } from "@/core/dynasty";
import { EDUCATION_PATHS, PATHS, SCHOOL_AGE, availableMentors, houseOfPerson, lessonFactors, lifeStageOf, relativesOf, strongestBonds } from "@/core/families";
import type { Character, EducationPath } from "@/core/types";
import { formatSigned, t } from "@/i18n";
import { nameOf } from "@/i18n/describeDynasty";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { Explain } from "./Explain";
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
      {house && <strong><Rich text={text.house(house.name)} plain /></strong>}
      <span><Rich text={text.stages[lifeStageOf(person, week)]} plain /></span>
      {education?.grade && <span><Rich text={text.education.outcome(text.paths[education.path].name, text.grades[education.grade])} plain /></span>}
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
      {bonds.length === 0 && <p className="note"><Rich text={text.person.noBonds} /></p>}
      <ul className="bonds">
        {bonds.map(({ person: other, bond }) => (
          <li key={other.id} data-tone={bond.value >= 10 ? "good" : bond.value <= -12 ? "bad" : "plain"}>
            <button type="button" className="text-button" onClick={() => openPerson(other.id)}><Rich text={other.name} plain /></button>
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
  if (ageAt(person, week) < SCHOOL_AGE) return <section><h3>{words.title}</h3><p className="note"><Rich text={words.tooYoung} /></p></section>;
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
          <p className="note"><Rich text={words.switchNote} /></p>
        </>
      )}
    </section>
  );
}
