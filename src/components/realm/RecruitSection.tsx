"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { COMPANY, UNITS, UNIT_CATEGORIES, canMuster, checkRecruit, kingdomOf, landsOf, manpowerCap, menOf, armyCosts, recruitCost, recruitSlots, recruitWeeks, type UnitDefinition } from "@/core/realm";
import type { ProvinceId, UnitId } from "@/core/types";
import { formatNumber, formatTenth, t } from "@/i18n";
import { describeRecruitRefusal, landName, unitRequirements, weeksText } from "@/i18n/describeRealm";
import { grandTexts } from "@/i18n/grandTexts";
import { statecraftTexts } from "@/i18n/statecraftTexts";
import { useGameUi } from "@/state/GameUiProvider";
import { Explain } from "@/components/dynasty/Explain";
import { Order, Pick, Price } from "./parts";
import { useRealm } from "./useRealm";

const text = t.realm.military;
const MOST = 10;

/** Effectifs, solde et recrues disponibles. */
export function ForcesSummary() {
  const { campaign, realm, playerId } = useRealm();
  const cap = manpowerCap(campaign, playerId);
  return (
    <div className="forces">
      <p className="headline"><strong>{formatNumber(menOf(realm, playerId))}</strong> {text.total}</p>
      <p className="headline"><strong>{formatNumber(armyCosts(campaign, playerId).pay)}</strong> {text.upkeep} ({t.resources.gold.name})</p>
      <div>
        <Meter label={text.manpower} value={Math.round(kingdomOf(realm, playerId).manpower)} max={Math.round(cap)} display={`${formatNumber(kingdomOf(realm, playerId).manpower)} ${t.resourceBar.of} ${formatNumber(cap)}`} tone="gold" />
        <Explain name={text.manpower}>{text.manpowerHelp}</Explain>
      </div>
    </div>
  );
}

/** Instruction en cours, puis les quatorze armes, par famille, et ce que chacune fait bien. */
export function RecruitSection() {
  const { campaign, realm, playerId, week, order } = useRealm();
  const { recruiting } = useGameUi();
  const places = landsOf(realm, playerId).filter(({ id }) => canMuster(campaign, playerId, id));
  const [place, setPlace] = useState<ProvinceId>(recruiting.landId ?? campaign.capital.provinceId);
  const landId = places.some(({ id }) => id === place) ? place : (places[0]?.id ?? campaign.capital.provinceId);
  const queue = realm.recruits.filter(({ kingdomId }) => kingdomId === playerId);
  return (
    <>
      <ForcesSummary />
      <section>
        <h3>{text.training}</h3>
        <p className="note"><Rich text={text.slots(queue.length, recruitSlots(campaign, playerId))} /></p>
        {queue.length === 0 ? <p className="note"><Rich text={text.noTraining} /></p> : (
          <ul className="ledger">
            {queue.map(({ id, unit, men, landId: where, start, until }) => (
              <li key={id}>
                <Meter label={`${formatNumber(men)} ${t.realm.units[unit].name}, ${landName(realm, where)}`} value={week - start} max={until - start} display={text.ready(weeksText(until - week))} />
                <button type="button" className="text-button" onClick={() => order({ kind: "cancelRecruit", id })}>{t.realm.cancel}</button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h3>{text.order}</h3>
        {places.length > 1 && <Pick label={text.where} value={landId} options={places.map(({ id, name }) => [id, name])} onPick={setPlace} />}
        {UNIT_CATEGORIES.map((category) => (
          <section key={category} className="unit-category">
            <h4>{grandTexts.army.categories[category]}</h4>
            <ul className="units">{UNITS.filter((unit) => unit.category === category).map((unit) => <li key={unit.id}><UnitCard unit={unit} landId={landId} /></li>)}</ul>
          </section>
        ))}
      </section>
    </>
  );
}

const describeEdge = ({ beats, terrain }: UnitDefinition): readonly string[] => [
  ...(beats ? [text.beats(t.realm.units[beats.unit as UnitId].name)] : []),
  ...Object.entries(terrain ?? {}).map(([id, percent]) => text.ground(t.terrains[id as keyof typeof t.terrains], `${percent > 0 ? "+" : ""}${percent}${t.percent}`)),
];

function UnitCard({ unit, landId }: { unit: UnitDefinition; landId: ProvinceId }) {
  const { campaign, playerId, order } = useRealm();
  const [companies, setCompanies] = useState(1);
  const { id, role, attack, defence, speed, siege, capacity, upkeep, requires, range, discipline, hunger } = unit;
  const weeks = recruitWeeks(campaign, playerId, id);
  const men = companies * COMPANY;
  const refusal = checkRecruit(campaign, playerId, landId, id, men);
  const { openTech, openCapital, openEconomy } = useGameUi();
  const { ways } = statecraftTexts;
  const help = refusal?.reason === "technology" ? { label: ways.technology, go: () => openTech(refusal.id) } : refusal?.reason === "requirement" ? { label: ways.building, go: () => openCapital("build", refusal.type) } : refusal?.reason === "resources" ? { label: ways.resources, go: () => openEconomy("overview") } : null;
  const { name, role: about } = t.realm.units[id];
  return (
    <article className="unit" data-locked={refusal?.reason === "requirement"}>
      <header><h4><Rich text={name} plain /></h4><span>{t.realm.roles[role]}</span></header>
      <p><Rich text={about} /></p>
      <dl className="unit-stats">
        {[[text.attack, attack], [text.defence, defence], [text.speed, formatTenth(speed)], [text.siege, formatTenth(siege)], [text.range, range], [text.discipline, discipline], [text.hunger, `${formatTenth(hunger)}×`]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      {describeEdge(unit).length > 0 && <p className="effect"><Rich text={describeEdge(unit).join(". ")} /></p>}
      <p className="note">{text.capacity}{t.colon}{formatNumber(capacity)}{(requires.length > 0 || unitRequirements(id) !== "") && `. ${text.requirement}${t.colon}${unitRequirements(id)}`}</p>
      <div className="quantity">
        <button type="button" className="round-button" aria-label={`− ${name}`} disabled={companies <= 1} onClick={() => setCompanies(companies - 1)}><Icon name="minus" size={18} /></button>
        <output>{t.realm.men(formatNumber(men))}</output>
        <button type="button" className="round-button" aria-label={`+ ${name}`} disabled={companies >= MOST} onClick={() => setCompanies(companies + 1)}><Icon name="plus" size={18} /></button>
      </div>
      <Price cost={recruitCost(campaign, playerId, id, men)} weeks={weeks} />
      <p className="note">{text.upkeep}{t.colon}{formatTenth(upkeep * companies)}</p>
      <Order label={text.order} fullLabel={`${text.order}${t.colon}${name}`} refusal={refusal && describeRecruitRefusal(refusal)} help={help} onOrder={() => order({ kind: "recruit", landId, unit: id, men })} />
    </article>
  );
}
