"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { CharacterPortrait } from "@/components/dynasty/CharacterPortrait";
import { GenderTag } from "@/components/dynasty/GenderTag";
import { useDynasty } from "@/components/dynasty/useDynasty";
import { KingdomLink, Pick } from "@/components/realm/parts";
import { everyone, isAlive, } from "@/core/dynasty";
import { isMarriageable, matchOdds } from "@/core/families";
import { registryFor, type RegistryEntry } from "@/core/lineage";
import type { AttributeId, Campaign, Character, TraitId } from "@/core/types";
import { t } from "@/i18n";
import { nameOf } from "@/i18n/describeDynasty";
import { matchHouse } from "@/i18n/describeFamily";
import { lineageTexts } from "@/i18n/lineageTexts";
import { useGameUi } from "@/state/GameUiProvider";
import { Negotiation } from "./Negotiation";

type Origin = keyof typeof lineageTexts.registry.origins;
type AgeRange = keyof typeof lineageTexts.registry.ages;
type Rank = keyof typeof lineageTexts.registry.ranks;
type Sort = keyof typeof lineageTexts.registry.sorts;

const fitsOrigin = ({ kingdomId, kind }: RegistryEntry, origin: Origin) => origin === "all" || (origin === "local" ? kingdomId === null : origin === "foreign" ? kingdomId !== null : origin === "royal" ? kind === "foreignRoyal" || kind === "imperialBlood" : kind === "greatHouse" || kind === "provincial" || kind === "military" || kind === "administrative" || kind === "foreignNoble");
const fitsAge = ({ age }: RegistryEntry, range: AgeRange) => range === "all" || (range === "young" ? age < 25 : range === "grown" ? age >= 25 && age < 35 : age >= 35);
const fitsRank = ({ rank }: RegistryEntry, wanted: Rank) => wanted === "all" || (wanted === "high") === rank >= 3;
const bestOf = ({ attributes }: Character): AttributeId => (Object.entries(attributes) as [AttributeId, number][]).toSorted(([, a], [, b]) => b - a)[0]![0];

/** Membres de la famille qui peuvent se marier, le souverain d'abord. */
const seekersOf = (campaign: Campaign, rulerId: string): readonly Character[] =>
  everyone(campaign.dynasty).filter((person) => person.royal && isAlive(person) && isMarriageable(campaign, person)).toSorted((a, b) => Number(b.id === rulerId) - Number(a.id === rulerId) || a.birthWeek - b.birthWeek);

/** Registre des mariages : les partis réels, d'ici et d'ailleurs, et ce que chacun changerait. */
export function RegistrySection() {
  const { registry: text, suitors: kinds } = lineageTexts;
  const { campaign, dynasty, week, ruler } = useDynasty();
  const { matchFor, openRegistry } = useGameUi();
  const [origin, setOrigin] = useState<Origin>("all");
  const [ages, setAges] = useState<AgeRange>("all");
  const [rank, setRank] = useState<Rank>("all");
  const [temper, setTemper] = useState("");
  const [sort, setSort] = useState<Sort>("value");
  const [chosen, setChosen] = useState<string | null>(null);
  const seekers = seekersOf(campaign, ruler.id);
  const person = seekers.find(({ id }) => id === matchFor) ?? seekers[0];
  const entries = person ? registryFor(campaign, person.id) : [];
  const pending = campaign.families.proposals.filter(({ partner }) => partner);
  const waiting = pending.length > 0 && <ul className="plain-list registry-waiting">{pending.map(({ id, personId: who, partner, answerDay }) => <li key={id}>{nameOf(dynasty, dynasty.characters[who]!)}{t.colon}{t.living.family.marriage.asked(partner.name)}, {t.living.family.marriage.days(Math.max(0, answerDay - campaign.day))}.</li>)}</ul>;
  if (!person) return <><p className="lead"><Rich text={text.intro} /></p>{waiting}<p><Rich text={text.noOne} /></p></>;

  const tempers = [...new Set(entries.flatMap(({ partner }) => partner.traits))].toSorted((a, b) => t.dynasty.traits[a].name.localeCompare(t.dynasty.traits[b].name));
  const order: Readonly<Record<Sort, (entry: RegistryEntry) => number>> = { value: ({ value }) => -value, compatibility: ({ compatibility }) => -compatibility, age: ({ age }) => age, prestige: ({ prestige }) => -prestige };
  const shown = entries.filter((entry) => fitsOrigin(entry, origin) && fitsAge(entry, ages) && fitsRank(entry, rank) && (temper === "" || entry.partner.traits.includes(temper as TraitId))).toSorted((a, b) => order[sort](a) - order[sort](b));
  const picked = entries.find(({ partner }) => partner.id === chosen);
  const options = <Id extends string>(words: Readonly<Record<Id, string>>) => Object.entries(words) as [Id, string][];
  return (
    <>
      <p className="lead"><Rich text={text.intro} /></p>
      {waiting}
      <div className="registry-head">
        <Pick label={text.for} value={person.id} options={seekers.map((one) => [one.id, nameOf(dynasty, one)] as const)} onPick={openRegistry} />
        <strong aria-live="polite"><Rich text={text.count(shown.length)} plain /></strong>
      </div>
      <div className="registry-filters">
        <Pick label={text.filters.origin} value={origin} options={options(text.origins)} onPick={(id) => setOrigin(id as Origin)} />
        <Pick label={text.filters.age} value={ages} options={options(text.ages)} onPick={(id) => setAges(id as AgeRange)} />
        <Pick label={text.filters.rank} value={rank} options={options(text.ranks)} onPick={(id) => setRank(id as Rank)} />
        <Pick label={text.filters.temper} value={temper} options={[["", text.anyTemper], ...tempers.map((id) => [id, t.dynasty.traits[id].name] as const)]} onPick={setTemper} />
        <Pick label={text.filters.sort} value={sort} options={options(text.sorts)} onPick={(id) => setSort(id as Sort)} />
      </div>
      {shown.length === 0 ? <p><Rich text={entries.length === 0 ? t.living.family.marriage.none : text.none} /></p> : (
        <ul className="suitor-cards">
          {shown.map((entry) => {
            const { partner, kingdomId, kind, age, compatibility, value, score, benefits, complications } = entry;
            const best = bestOf(partner);
            const odds = matchOdds(score);
            return (
              <li key={partner.id} data-origin={kind === "foreignRoyal" ? "royal" : kingdomId ? "foreign" : "local"}>
                <header>
                  <span className="person-portrait"><CharacterPortrait dynasty={dynasty} person={partner} week={week} /></span>
                  <div>
                    <h4><Rich text={partner.name} plain /></h4>
                    <p><GenderTag person={partner} />, {t.dynasty.years(age)}</p>
                    <p><Rich text={matchHouse(campaign, entry)} /></p>
                    <p className="suitor-kind"><Rich text={kinds[kind].name} /></p>
                  </div>
                </header>
                <dl className="registry-facts">
                  <div><dt>{text.kingdom}</dt><dd>{kingdomId ? <KingdomLink id={kingdomId} /> : text.origins.local}</dd></div>
                  <div><dt>{text.rank}</dt><dd><Rich text={text.rankOf(entry.rank)} /></dd></div>
                  <div><dt>{text.prestige}</dt><dd><Rich text={entry.prestige} /></dd></div>
                  <div><dt>{text.value}</dt><dd>{value}</dd></div>
                  <div><dt>{text.compatibility}</dt><dd>{compatibility}{t.percent}</dd></div>
                  <div><dt>{t.dynasty.attributes[best].name}</dt><dd><Rich text={partner.attributes[best]} /></dd></div>
                </dl>
                <p><Rich text={partner.traits.map((id) => t.dynasty.traits[id].name).join(", ")} /></p>
                {benefits[0] && <p className="effect"><Rich text={lineageTexts.benefits[benefits[0]]} /></p>}
                {complications[0] && <p className="drawback"><Rich text={lineageTexts.complications[complications[0]]} /></p>}
                <div className="registry-foot">
                  <span data-odds={odds}>{t.living.family.odds[odds]}</span>
                  <button type="button" className="action" aria-label={`${text.open}${t.colon}${partner.name}`} onClick={() => setChosen(partner.id)}>{text.open}</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {picked && <Negotiation key={picked.partner.id} person={person} entry={picked} onClose={() => setChosen(null)} />}
    </>
  );
}
