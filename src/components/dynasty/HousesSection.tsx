"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Balance, Order, Pick, Price, Why } from "@/components/realm/parts";
import { Facts } from "@/components/ui/Facts";
import { missingFor } from "@/core/economy";
import {
  FAVOUR_STANCE, HONOUR_COST, HONOUR_LIMIT, INVESTIGATION_COST, allHouses, greatHouses, livingMembers, searchChance, settledStance, stanceFactors, supportWhenLoyal, whisperingHouses,
} from "@/core/families";
import { HOLDING_COST, checkHolding, grantableLands, rankOfHouse } from "@/core/lineage";
import type { House } from "@/core/types";
import { formatNumber, formatSigned, t } from "@/i18n";
import { describeAmounts, describeBoons } from "@/i18n/capitalTexts";
import { describeSeason } from "@/i18n/describeDynasty";
import { describeRecord } from "@/i18n/describeFamily";
import { describeLineageRefusal } from "@/i18n/describeLineage";
import { landName, weeksText } from "@/i18n/describeRealm";
import { lineageTexts } from "@/i18n/lineageTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { ConfirmButton } from "./ConfirmButton";
import { FamilyAffairs } from "./FamilyAffairs";
import { PersonButton } from "./PersonButton";
import { useDynasty } from "./useDynasty";

const text = t.living.family;
const { houses: words } = text;
const noble = lineageTexts.houses;

/** Les grandes maisons de Memses, et ce qu'elles attendent du trône. */
export function HousesSection() {
  const { families } = useDynasty().campaign;
  return (
    <>
      <p className="lead"><Rich text={words.intro} /></p>
      <FamilyAffairs />
      <div className="houses">{greatHouses(families).map((house) => <HouseCard key={house.id} house={house} />)}</div>
      <Fallen />
    </>
  );
}

/** Maisons qui ont perdu leur rang : leur histoire reste. */
function Fallen() {
  const { families } = useDynasty().campaign;
  const { showInTree } = useGameUi();
  const fallen = allHouses(families).filter(({ ended }) => ended !== undefined && ended !== null);
  if (fallen.length === 0) return null;
  return (
    <section>
      <h3><Rich text={noble.fallen} plain /></h3>
      <ul className="plain-list">
        {fallen.map(({ id, name, ended, headId, records }) => <li key={id}><button type="button" className="text-button" onClick={() => showInTree(headId)}>{text.house(name)}</button>, {describeSeason(ended!)}. {records.toReversed().slice(0, 2).map(describeRecord).join(". ")}</li>)}
      </ul>
    </section>
  );
}

/** Provinces confiées à une maison, promesses en cours, et ce que le trône peut donner ou reprendre. */
function Lands({ house }: { house: House }) {
  const { campaign, dynasty, week } = useDynasty();
  const { act } = useCampaign();
  const { openProvince } = useGameUi();
  const [wanted, setWanted] = useState("");
  const { id, name } = house;
  const lands = grantableLands(campaign, id);
  const landId = lands.some((land) => land.id === wanted) ? wanted : lands[0]?.id;
  const refusal = landId ? checkHolding(campaign, id, landId) : null;
  const vows = campaign.lineage.vows.filter(({ houseId }) => houseId === id);
  return (
    <>
      <h5><Rich text={noble.holdings} plain /></h5>
      {(house.holdings?.length ?? 0) === 0 ? <p className="note"><Rich text={noble.noHoldings} /></p> : (
        <ul className="holdings">
          {house.holdings!.map((holding) => (
            <li key={holding.landId}>
              <button type="button" className="text-button" onClick={() => openProvince(holding.landId)}>{landName(campaign.realm, holding.landId)}</button><small><Rich text={describeSeason(holding.since)} plain /></small>
              <ConfirmButton label={noble.revoke} warning={noble.revokeHelp} confirm={noble.revoke} keep={t.dynasty.close} onConfirm={() => act({ kind: "revokeHolding", houseId: id, landId: holding.landId })} />
            </li>
          ))}
        </ul>
      )}
      {vows.length > 0 && <><h5><Rich text={noble.vows} plain /></h5><ul className="plain-list">{vows.map(({ id: vow, term, characterId, until }) => <li key={vow}>{noble.vow(lineageTexts.terms[term].name, weeksText(until - week))}{dynasty.characters[characterId] && ` (${dynasty.characters[characterId]!.name})`}</li>)}</ul></>}
      {landId && (
        <details className="disclosure">
          <summary>{noble.grant}</summary>
          <p className="note"><Rich text={noble.grantHelp} /></p>
          <Pick label={t.info.viewProvince} value={landId} options={lands.map((land) => [land.id, land.name] as const)} onPick={setWanted} />
          <Price cost={HOLDING_COST} />
          <Order label={noble.grant} fullLabel={`${noble.grant}${t.colon}${name}`} refusal={refusal && describeLineageRefusal({ reason: "lineage", area: "house", refusal })} onOrder={() => act({ kind: "grantHolding", houseId: id, landId })} />
        </details>
      )}
    </>
  );
}

function HouseCard({ house }: { house: House }) {
  const { campaign, dynasty, week } = useDynasty();
  const { act } = useCampaign();
  const { showInTree } = useGameUi();
  const { id, kind, name, headId, founderId, prestige, influence, wealth, stance, wish, relations, records } = house;
  const head = dynasty.characters[headId];
  const members = livingMembers(campaign, house);
  const missing = missingFor(campaign.stocks, HONOUR_COST);
  const unpaid = missingFor(campaign.stocks, INVESTIGATION_COST);
  const isLoyal = stance >= FAVOUR_STANCE;
  const settled = settledStance(campaign, house);
  return (
    <article className="house" data-kind={kind} data-loyal={isLoyal}>
      <header>
        <HouseCrest kind={kind} />
        <div><h4><Rich text={text.house(name)} plain /></h4><p>{text.houseKinds[kind].name}. {text.houseKinds[kind].text}</p></div>
      </header>
      {head && <PersonButton person={head}><span>{words.head}, {words.living(members.length)}</span></PersonButton>}
      {whisperingHouses(campaign).includes(id) && <p className="whisper"><Icon name="covert" size={18} /> {words.whispers}</p>}
      <Balance label={words.attitude} value={stance} />
      {settled !== stance && <p className="note">{words.settles(formatSigned(settled))}.</p>}
      <Why label={words.why} items={stanceFactors(campaign, house).map(({ id: reason, points }) => ({ id: reason, label: text.stanceReasons[reason], points }))} />
      <Facts items={[{ label: noble.rank, value: lineageTexts.ranks[rankOfHouse(house)] }, { label: words.prestige, value: formatNumber(prestige) }, { label: words.influence, value: formatNumber(influence) }, { label: words.wealth, value: formatNumber(wealth) }]} />
      <p className={isLoyal ? "effect" : "note"}>{isLoyal ? words.active : words.support}{t.colon}{describeBoons(supportWhenLoyal(house)).join(", ")}</p>
      {wish ? <p className="house-wish"><strong>{words.wish} {text.wishes[wish.id].ask}</strong>, {words.until(weeksText(wish.until - week))}. {text.wishes[wish.id].how}</p> : <p className="note"><Rich text={words.noWish} /></p>}
      <div className="house-orders">
        <div><Price cost={HONOUR_COST} /><Order label={words.honour} fullLabel={`${words.honour}${t.colon}${name}`} refusal={stance >= HONOUR_LIMIT ? text.refusals.devotedHouse : missing && t.refusals.missing(describeAmounts(missing))} onOrder={() => act({ kind: "honour", id })} /></div>
        <div><Price cost={INVESTIGATION_COST} /><Order label={words.investigate} fullLabel={`${words.investigate}${t.colon}${name}`} refusal={unpaid && t.refusals.missing(describeAmounts(unpaid))} onOrder={() => act({ kind: "investigate", id })} /></div>
      </div>
      <Lands house={house} />
      <details className="disclosure">
        <summary>{words.details}</summary>
        <p className="note"><Rich text={words.investigateHelp(searchChance(campaign))} /></p>
        <button type="button" className="text-button" onClick={() => showInTree(headId)}>{text.openTree}</button>
        <h5>{words.members}</h5>
        <div className="affair-people">{members.map((person) => <PersonButton key={person.id} person={person} />)}</div>
        <h5>{words.allies}</h5>
        <dl className="lines">
          {Object.entries(relations).map(([other, value]) => <div key={other}><dt>{text.house(campaign.families.houses[other]!.name)}</dt><dd data-trend={value < 0 ? "down" : value > 0 ? "up" : undefined}>{formatSigned(value)}</dd></div>)}
        </dl>
        <h5>{words.records}</h5>
        <ol className="moments">
          {records.toReversed().map((entry, index) => <li key={`${entry.week}-${entry.kind}-${index}`}>{entry.week >= 0 && <small><Rich text={describeSeason(entry.week)} plain /></small>}<span><Rich text={describeRecord(entry)} plain /></span></li>)}
          {dynasty.characters[founderId] === undefined && records.length === 0 && <li><Rich text={text.houseKinds[kind].name} /></li>}
        </ol>
      </details>
    </article>
  );
}

const CRESTS = {
  provincial: "M7 30c6-8 20-8 26 0M20 24V9M20 13c-5 0-7-2-7-6 5 0 7 2 7 6Zm0 5c5 0 7-2 7-6-5 0-7 2-7 6Z", scholarly: "M20 11c-4-3-9-3-13-1v19c4-2 9-2 13 1 4-3 9-3 13-1V10c-4-2-9-2-13 1Zm0 0v19", rising: "M7 30h26M11 30a9 9 0 0 1 18 0M20 8v7M10 13l4 5M30 13l-4 5",
  royal: "M20 6 30 14 26 32H14L10 14Z", noble: "M8 32V16l12-9 12 9v16Zm7 0V20h10v12", political: "M10 8h20v24H10Zm4 6h12M14 19h12M14 24h8", merchant: "M7 27c5-12 21-12 26 0ZM14 27v5m12-5v5M20 9v8",
  military: "M20 6v22M13 28h14M20 6l5 7M20 6l-5 7M12 33h16", religious: "M20 7a7 7 0 1 1 0 14 7 7 0 0 1 0-14ZM20 21v12M12 33h16",
} as const;

/** Emblème dessiné : un signe par sorte de maison. */
export function HouseCrest({ kind }: { kind: House["kind"] }) {
  return <svg className="crest" viewBox="0 0 40 40" width="46" height="46" aria-hidden="true"><path d="M4 3h32v22c0 7-8 11-16 13C12 36 4 32 4 25Z" className="crest-shield" /><path d={CRESTS[kind]} transform="translate(5 4) scale(0.75)" className="crest-sign" /></svg>;
}
