"use client";

import { Rich } from "@/components/text/Rich";
import { PersonButton } from "@/components/dynasty/PersonButton";
import { useDynasty } from "@/components/dynasty/useDynasty";
import { Choices, Order, Price } from "@/components/realm/parts";
import { Facts, type Fact } from "@/components/ui/Facts";
import { Meter } from "@/components/ui/Meter";
import { ATTRIBUTES, ageAt, childrenOf, isAdult, isAlive } from "@/core/dynasty";
import { missingFor } from "@/core/economy";
import { bondBetween, greatHouses, houseOfPerson, isMarriageable } from "@/core/families";
import {
  BRANCH_COST, LEGITIMISE_COST, MEASURES_OF_CLAIM, PEACE_COST, TITLES, TITLE_IDS, checkBranch, checkPeace, checkTitle, hiddenParentage, holderOfTitle, lifeOf, measuresOf, tiesOf, willOf, type BranchRefusal, type TitleRefusal,
} from "@/core/lineage";
import type { Character, CharacterId, MarriageWill } from "@/core/types";
import { t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { describeSeason, nameOf } from "@/i18n/describeDynasty";
import { describeLineageRefusal } from "@/i18n/describeLineage";
import { kingdomName } from "@/i18n/describeRealm";
import { lineageTexts } from "@/i18n/lineageTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { PrivateMatter, SecretChildren } from "./PrivateMatter";

const say = (refusal: BranchRefusal | TitleRefusal | null) => refusal && describeLineageRefusal({ reason: "lineage", area: "house", refusal });

/** Nom de famille, réputation, naissance et but : ce que l'on demande d'abord à propos de quelqu'un. */
export function LifeFacts({ person }: { person: Character }) {
  const { profile: text, births, goals, titles } = lineageTexts;
  const { campaign } = useDynasty();
  const life = lifeOf(campaign, person);
  const ranked = [...ATTRIBUTES].toSorted((a, b) => person.attributes[b] - person.attributes[a]);
  const name = (id: (typeof ranked)[number]) => `${t.dynasty.attributes[id].name} ${person.attributes[id]}`;
  const items: Fact[] = [
    { label: text.familyName, value: life.family }, { label: text.title, value: life.title ? titles[life.title.id].name : text.noTitle }, { label: text.standing, value: `${Math.round(life.standing)} / 100` }, { label: text.renown, value: Math.round(life.renown) },
    { label: text.goal, value: life.goal ? goals[life.goal.id].name : text.noGoal }, { label: text.birth, value: person.adopted && life.birth === "lawful" ? t.dynasty.adopted : births[life.birth].name }, { label: text.talents, value: name(ranked[0]!) }, { label: text.weakness, value: name(ranked.at(-1)!) },
  ];
  return <Facts items={items} />;
}

/** Le but d'une vie et les moments qui l'ont marquée. */
export function Ambitions({ person }: { person: Character }) {
  const { profile: text, goals, marks } = lineageTexts;
  const { campaign } = useDynasty();
  const { goal, marks: lived } = lifeOf(campaign, person);
  return (
    <>
      <section>
        <h3>{text.goal}</h3>
        {goal ? <p><strong>{goals[goal.id].name}.</strong> {goals[goal.id].text} <span className={goal.met !== null ? "effect" : "note"}><Rich text={goal.met !== null ? `${text.goalMet}, ${describeSeason(goal.met)}` : `${text.goalOpen}, ${describeSeason(goal.since)}`} plain /></span></p> : <p className="note"><Rich text={text.noGoal} /></p>}
      </section>
      <section>
        <h3>{text.marks}</h3>
        {lived.length === 0 ? <p className="note"><Rich text={text.noMarks} /></p> : <ol className="moments">{lived.map(({ id, week }) => <li key={`${id}-${week}`}><small><Rich text={describeSeason(week)} plain /></small><strong><Rich text={marks[id]} plain /></strong></li>)}</ol>}
      </section>
    </>
  );
}

/** Amis, rivaux, maîtres et alliés, avec la raison de chaque lien. */
export function Ties({ person }: { person: Character }) {
  const { profile: text, ties: words } = lineageTexts;
  const { campaign, dynasty, ruler } = useDynasty();
  const { act } = useCampaign();
  // Un amour caché ne se lit que dans l'affaire privée : la fiche dit ce que la cour sait.
  const ties = tiesOf(campaign, person.id).filter(({ kind, a, b }) => dynasty.characters[a] && dynasty.characters[b] && (kind !== "love" || dynasty.characters[a]!.spouse === b));
  const feuds = person.royal && isAlive(person) && person.id !== ruler.id
    ? Object.values(dynasty.characters).filter((other) => other.royal && isAlive(other) && other.id !== person.id && other.id !== ruler.id && bondBetween(campaign, person.id, other.id).value <= -12).slice(0, 3) : [];
  return (
    <section>
      <h3>{text.tiesTitle}</h3>
      {ties.length === 0 && <p className="note"><Rich text={text.noTies} /></p>}
      <div className="affair-people">
        {ties.map(({ a, b, kind, since, reason }) => {
          const other = dynasty.characters[a === person.id ? b : a]!;
          return <PersonButton key={`${other.id}-${kind}`} person={other}><span>{kind === "mentor" && a === person.id ? text.pupil : words[kind]}, {describeSeason(since)}. {reason === "temper" ? text.temper : t.living.family.bondReasons[reason]}</span></PersonButton>;
        })}
      </div>
      {feuds.map((other) => (
        <div key={other.id} className="tablet-inset">
          <p className="note"><Rich text={text.reconcileHelp} /></p>
          <Price cost={PEACE_COST} />
          <Order label={text.reconcile(nameOf(dynasty, other))} refusal={say(checkPeace(campaign, person.id, other.id))} onOrder={() => act({ kind: "reconcile", a: person.id, b: other.id })} />
        </div>
      ))}
    </section>
  );
}

/** Poids à la cour : la maison, son influence et les cinq côtés d'un droit au trône. */
export function Influence({ person }: { person: Character }) {
  const { profile: text, claimMeasures } = lineageTexts;
  const { campaign } = useDynasty();
  const { showInTree } = useGameUi();
  const house = houseOfPerson(campaign, person.id);
  const total = greatHouses(campaign.families).reduce((sum, { influence }) => sum + influence, 0) || 1;
  const measures = measuresOf(campaign, person);
  return (
    <>
      {house && house.kind !== "royal" && <section><h3>{text.house}</h3><p>{text.influenceHouse(house.name, `${Math.round((house.influence / total) * 100)}${t.percent}`)}. <button type="button" className="text-button" onClick={() => showInTree(person.id)}>{t.living.family.openTree}</button></p></section>}
      {person.royal && <section>
        <h3>{text.measuresTitle}</h3>
        <div className="claim-measures">{MEASURES_OF_CLAIM.map((id) => <div key={id}><Meter label={claimMeasures[id].name} value={Math.max(0, Math.min(100, Math.round(measures[id])))} max={100} /><small><Rich text={claimMeasures[id].text} plain /></small></div>)}</div>
      </section>}
      {!person.royal && <section className="claim-measures"><Meter label={text.standing} value={lifeOf(campaign, person).standing} max={100} /><Meter label={text.renown} value={Math.min(100, Math.round(lifeOf(campaign, person).renown))} max={100} /></section>}
    </>
  );
}

/** Titre porté, et ceux que le trône peut accorder. */
export function TitleGrant({ person }: { person: Character }) {
  const { profile: text, titles } = lineageTexts;
  const { campaign, dynasty, ruler } = useDynasty();
  const { act } = useCampaign();
  const own = lifeOf(campaign, person).title;
  const canHold = person.id !== ruler.id && isAlive(person);
  return (
    <section>
      <h3>{text.title}</h3>
      <p>{own ? <><strong><Rich text={titles[own.id].name} plain /></strong>, {describeSeason(own.since)}. {titles[own.id].text}</> : text.noTitle}</p>
      {canHold && (
        <details className="disclosure">
          <summary>{text.grant}</summary>
          <ul className="customs">
            {TITLE_IDS.filter((id) => id !== own?.id).map((id) => {
              const holder = holderOfTitle(campaign, id);
              const isFit = person.attributes[TITLES[id].attribute] >= 5;
              return (
                <li key={id}>
                  <h4><Rich text={titles[id].name} plain /></h4><p><Rich text={titles[id].text} /></p>
                  <p className={isFit ? "effect" : "drawback"}><Rich text={isFit ? text.fit : text.unfit} /></p>
                  {holder && <p className="note"><Rich text={text.holder(nameOf(dynasty, holder))} /></p>}
                  <Price cost={TITLES[id].cost} />
                  <Order label={text.grant} fullLabel={`${text.grant}${t.colon}${titles[id].name}`} refusal={say(checkTitle(campaign, person.id, id))} onOrder={() => act({ kind: "grantTitle", id: person.id, title: id })} />
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </section>
  );
}

const WILLS: readonly MarriageWill[] = ["court", "free", "encouraged", "delayed"];

/** Unions passées et présentes, volonté du trône et accès au registre. */
export function Marriages({ person }: { person: Character }) {
  const { profile: text, wills, registry } = lineageTexts;
  const { campaign, dynasty, week, ruler } = useDynasty();
  const { act } = useCampaign();
  const { openRegistry } = useGameUi();
  const unions = campaign.families.unions.filter(({ a, b }) => a === person.id || b === person.id);
  const pending = campaign.families.proposals.find(({ personId }) => personId === person.id);
  const words = t.living.family.marriage;
  const isFree = person.royal && isAlive(person) && isMarriageable(campaign, person);
  return (
    <>
      <section>
        <h3>{text.formerMarriages}</h3>
        {unions.length === 0 && !person.spouse && <p className="note"><Rich text={text.neverMarried} /></p>}
        <div className="affair-people">
          {unions.map(({ a, b, start, end }) => {
            const other = dynasty.characters[a === person.id ? b : a];
            return other && <PersonButton key={`${a}-${b}-${start}`} person={other}><span>{start >= 0 ? describeSeason(start) : t.living.family.kin.spouse}{end !== null && `, ${describeSeason(end)}`}</span></PersonButton>;
          })}
        </div>
        {pending && <p>{words.asked(pending.partner.name)}, {words.days(Math.max(0, pending.answerDay - campaign.day))}.</p>}
        {isFree && !pending && <button type="button" className="action" onClick={() => openRegistry(person.id)}>{registry.title}</button>}
      </section>
      {person.royal && isAlive(person) && !person.spouse && person.id !== ruler.id && ageAt(person, week) >= 14 && (
        <section><h3>{text.will}</h3><Choices label={text.will} current={willOf(campaign, person.id)} options={WILLS.map((id) => ({ id, ...wills[id] }))} onChoose={(will) => act({ kind: "will", id: person.id, will })} /></section>
      )}
      {person.royal && isAlive(person) && isAdult(person, week) && (person.id === ruler.id ? <PrivateMatter person={person} /> : <SecretChildren person={person} />)}
    </>
  );
}

/** Naissance hors mariage : ce que l'on sait, et ce que le trône peut reconnaître. */
export function Parentage({ person }: { person: Character }) {
  const { profile: text, births } = lineageTexts;
  const { campaign, dynasty } = useDynasty();
  const { act } = useCampaign();
  const { birth } = lifeOf(campaign, person);
  const secret = hiddenParentage(campaign, person.id);
  if (birth === "lawful") return null;
  const name = (id: CharacterId) => { const other = dynasty.characters[id]; return other ? nameOf(dynasty, other) : ""; };
  const unpaid = missingFor(campaign.stocks, LEGITIMISE_COST);
  const isKnown = secret !== null && secret.known !== null;
  return (
    <section>
      <h3>{text.parentage}</h3>
      <p><strong>{births[birth].name}.</strong> {births[birth].text}</p>
      {isKnown ? <p><Rich text={[secret.parentId, secret.otherId].map(name).filter(Boolean).join(", ")} /></p> : birth === "natural" && person.parents.length < 2 && <p className="note"><Rich text={text.unknownParent} /></p>}
      {isKnown && birth === "natural" && isAlive(person) && <><p className="note"><Rich text={text.legitimiseHelp} /></p><Price cost={LEGITIMISE_COST} /><Order label={text.legitimise} refusal={unpaid && t.refusals.missing(describeAmounts(unpaid))} onOrder={() => act({ kind: "legitimise", id: person.id })} /></>}
    </section>
  );
}

/** Droits sur un trône étranger, et soutien public à une branche. */
export function ForeignClaims({ person }: { person: Character }) {
  const { profile: text } = lineageTexts;
  const { campaign, ruler } = useDynasty();
  const { act } = useCampaign();
  const { openDynasty } = useGameUi();
  const { blood } = lifeOf(campaign, person);
  const heirs = childrenOf(campaign.dynasty, person.id).length;
  return (
    <>
      <section>
        <h3>{text.foreign}</h3>
        {blood ? <><p><strong><Rich text={text.claim(kingdomName(campaign.realm, blood.kingdomId), text.degrees[blood.degree])} plain /></strong>{blood.renounced && `, ${text.renounced}`}</p>{!blood.renounced && <p className="note"><Rich text={text.why} /></p>}<button type="button" className="text-button" onClick={() => openDynasty("unions")}>{lineageTexts.unions.title}</button></> : <p className="note"><Rich text={text.noForeign} /></p>}
      </section>
      {person.royal && isAlive(person) && person.id !== ruler.id && (
        <section>
          <h3>{text.support}</h3>
          <p>{text.supportHelp}{heirs > 0 && ` ${t.dynasty.person.childrenLabel}${t.colon}${heirs}.`}</p>
          <Price cost={BRANCH_COST} />
          <Order label={text.support} refusal={say(checkBranch(campaign, person.id))} onOrder={() => act({ kind: "supportBranch", id: person.id })} />
        </section>
      )}
    </>
  );
}
