"use client";

import { Icon } from "@/components/ui/Icon";
import { CareerCard } from "@/components/realm/Commanders";
import { Why } from "@/components/realm/parts";
import { Meter } from "@/components/ui/Meter";
import {
  FAVOUR_COST, ageAt, canInherit, characterOf, checkDesignation, checkFavour, childrenOf, claimFactors, claimOf, courtiersOf, favourGain, healthStateOf, isAdult,
  isRelative, kinshipOf, loyaltyOf, opinionFactors, relationshipFor, roleOf, settledOpinion, successionOrder,
} from "@/core/dynasty";
import { backersOf, foreignClaims } from "@/core/families";
import { careerOf } from "@/core/realm";
import type { Character, CharacterId } from "@/core/types";
import { formatSigned, t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { describeEntry } from "@/i18n/describeAnnals";
import { describeOrigin, describeSeason, nameOf } from "@/i18n/describeDynasty";
import { kingdomName } from "@/i18n/describeRealm";
import { stageTexts } from "@/i18n/stageTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { AttributeList } from "./AttributeList";
import { CharacterPortrait } from "./CharacterPortrait";
import { GenderTag } from "./GenderTag";
import { Dialog } from "./Dialog";
import { Explain } from "./Explain";
import { TraitList } from "./TraitList";
import { Bonds, Matchmaking, PersonHouse, Relatives, Schooling } from "./PersonFamily";
import { useDynasty } from "./useDynasty";

const { person: text } = t.dynasty;
const { family } = t.living;

/** Fiche d'une personne : elle s'ouvre par-dessus n'importe quel écran. */
export function PersonDialog() {
  const { personId, openPerson } = useGameUi();
  const { dynasty } = useDynasty();
  const person = personId ? dynasty.characters[personId] : undefined;
  if (!person) return null;
  return (
    <Dialog className="person-dialog" labelledBy="person-title" onClose={() => openPerson(null)}>
      {/* La clé ramène en haut quand on passe d'un parent à l'autre. */}
      <Record key={person.id} person={person} onClose={() => openPerson(null)} />
    </Dialog>
  );
}

function Record({ person, onClose }: { person: Character; onClose: () => void }) {
  const { dynasty, week, ruler } = useDynasty();
  const { campaign } = useCampaign();
  const { id, traits, attributes, aptitudes, deathWeek } = person;
  const name = nameOf(dynasty, person);
  const age = ageAt(person, week);
  const isLiving = deathWeek === null;
  const adult = isAdult(person, week);
  const isStranger = !isRelative(dynasty, person) && !roleOf(dynasty, id);
  const role = roleOf(dynasty, id);
  const reign = dynasty.reigns.find(({ rulerId }) => rulerId === id);
  const children = childrenOf(dynasty, id);
  const spouse = person.spouse ?? Object.values(dynasty.characters).find((other) => other.spouse === id)?.id ?? null;
  // Une carrière se lit chez qui commande, a combattu ou a été formé à la guerre.
  const isOfficer = Object.values(campaign.realm.armies).some(({ commanderId }) => commanderId === id) || careerOf(person).battles > 0 || (!isStranger && attributes.military >= 5);
  const moments = dynasty.chronicle.filter(({ who, weight }) => who.includes(id) && weight >= 2);
  return (
    <div className="event-body">
      <header className="person-head">
        <span className="naos"><CharacterPortrait dynasty={dynasty} person={person} week={week} /></span>
        <div>
          <h2 id="person-title">{name}{reign?.epithet ? ` ${t.dynasty.epithets[reign.epithet].name}` : ""}</h2>
          <p>
            {t.dynasty.kinships[kinshipOf(dynasty, person)]}
            {role && `, ${t.dynasty.roles[role].name}`}
            {dynasty.regentId === id && `, ${t.dynasty.regent}`}
            {person.adopted && `, ${t.dynasty.adopted.toLowerCase()}`}
          </p>
          <p><GenderTag person={person} /></p>
          <p>{isLiving ? `${t.dynasty.age(age)}, ${t.dynasty.health[healthStateOf(person.health)].name.toLowerCase()}` : text.diedAt(t.dynasty.years(age))}</p>
        </div>
        <button type="button" className="round-button" aria-label={t.dynasty.close} onClick={onClose}><Icon name="close" size={20} /></button>
      </header>
      <PersonHouse person={person} />
      <p className="lore">{describeOrigin(dynasty, person)}</p>

      <dl className="kin">
        <Kin label={text.parents} ids={person.parents} />
        <Kin label={text.spouse} ids={spouse ? [spouse] : []} />
        <Kin label={text.childrenLabel} ids={children.map((child) => child.id)} />
      </dl>
      <Relatives person={person} />

      {isLiving && id !== ruler.id && !isStranger && <Bond person={person} />}
      {isLiving && id !== ruler.id && isRelative(dynasty, person) && <Claim person={person} />}
      {isLiving && adult && person.royal && <Matchmaking person={person} />}
      {isLiving && <Bonds person={person} />}

      <section>
        <h3>{t.dynasty.ruler.attributes} {!adult && isLiving && <Explain name={text.aptitude}>{text.aptitudeHelp}</Explain>}</h3>
        <AttributeList attributes={attributes} promise={adult ? undefined : aptitudes} />
      </section>
      {isLiving && !adult && person.royal && <Schooling person={person} />}
      <section>
        <h3>{t.dynasty.ruler.traits}</h3>
        {traits.length > 0 ? <TraitList traits={traits} /> : <p className="note">{text.childTraits}</p>}
      </section>
      {isLiving && adult && isOfficer && <section><h3>{stageTexts.commanders.title}</h3><CareerCard person={person} /></section>}
      {moments.length > 0 && (
        <section>
          <h3>{text.timeline}</h3>
          <ol className="moments">
            {moments.toReversed().slice(0, 12).map((entry) => (
              <li key={entry.id}>
                <small>{describeSeason(entry.week)}</small>
                <strong>{describeEntry(campaign, entry).title}</strong>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

function Kin({ label, ids }: { label: string; ids: readonly CharacterId[] }) {
  const { dynasty } = useDynasty();
  const { openPerson } = useGameUi();
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        {ids.length === 0 ? <span className="note">{text.none}</span> : ids.map((id) => (
          <button key={id} type="button" className="text-button" onClick={() => openPerson(id)}>{nameOf(dynasty, characterOf(dynasty, id))}</button>
        ))}
      </dd>
    </div>
  );
}

/** Ce que la personne pense du souverain, et pourquoi. */
function Bond({ person }: { person: Character }) {
  const { campaign, dynasty, command } = useDynasty();
  const refusal = checkFavour(campaign, person.id);
  const inCourt = courtiersOf(dynasty).includes(person);
  return (
    <section>
      <h3>{text.relationship}</h3>
      <p className="bond">
        <strong data-bond={relationshipFor(person.opinion)}>{t.dynasty.relationships[relationshipFor(person.opinion)]}</strong>
        <span>{text.opinion(formatSigned(person.opinion))}. {text.settles(formatSigned(settledOpinion(dynasty, person)))}</span>
      </p>
      {inCourt && <Meter label={text.loyalty} value={loyaltyOf(dynasty, person)} max={100} />}
      <ul className="reasons" aria-label={text.reasons}>
        {opinionFactors(dynasty, person).map(({ id, points }) => (
          <li key={id}>
            <span>{t.dynasty.opinionReasons[id]}</span>
            <b data-trend={points < 0 ? "down" : "up"}>{formatSigned(points)}</b>
          </li>
        ))}
      </ul>
      {refusal?.reason === "devoted" ? <p className="note">{text.devoted}</p> : (
        <div className="order">
          <button type="button" className="action" aria-disabled={refusal !== null} onClick={() => command({ kind: "favour", id: person.id })}>{text.favour}</button>
          <p className={refusal ? "order-refusal" : "note"}>
            {refusal?.reason === "resources" ? t.dynasty.family.needs(describeAmounts(refusal.missing)) : text.favourHelp(describeAmounts(FAVOUR_COST), favourGain(person.opinion))}
          </p>
        </div>
      )}
    </section>
  );
}

function Claim({ person }: { person: Character }) {
  const { campaign, dynasty, week, command } = useDynasty();
  if (!canInherit(dynasty, person)) return null;
  const rank = successionOrder(dynasty).findIndex(({ id }) => id === person.id) + 1;
  const refusal = checkDesignation(dynasty, person.id, week);
  const backers = backersOf(campaign, person.id);
  const abroad = foreignClaims(campaign, person);
  return (
    <section>
      <h3>{text.claim}</h3>
      <p>{text.claimValue(claimOf(dynasty, person, week), rank || null)}</p>
      <Why label={family.person.claimWhy} items={claimFactors(dynasty, person, week).map(({ id, points }) => ({ id, label: family.claims[id], points }))} />
      <p className="note">{backers.length > 0 ? `${family.person.supporters} ${backers.map(({ name }) => family.house(name)).join(", ")}.` : family.person.noSupporters}</p>
      {abroad.length > 0 && <p>{family.person.foreignClaim(abroad.map((id) => kingdomName(campaign.realm, id)).join(", "))}.</p>}
      <div className="order">
        <button type="button" className="action" aria-disabled={refusal !== null} disabled={refusal !== null} onClick={() => command({ kind: "designate", id: person.id })}>{text.designate}</button>
        {refusal && <p className="note">{t.dynasty.succession.refusals[refusal]}</p>}
      </div>
    </section>
  );
}
