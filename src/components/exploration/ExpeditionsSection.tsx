"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { ConfirmButton } from "@/components/dynasty/ConfirmButton";
import { PersonButton } from "@/components/dynasty/PersonButton";
import { Choices, Order, Pick, Price } from "@/components/realm/parts";
import { Facts } from "@/components/ui/Facts";
import { Meter } from "@/components/ui/Meter";
import {
  ESCORTS, EXPLORER_ROLES, FIELD_KIT, GOALS, SUPPLIES, activeExpeditions, availableExplorers, bestRole, checkExpedition, directionTo, explorerSkills, fitnessFor, listTargets, maxExpeditions, planExpedition, riskLevel,
  type ExpeditionOrder, type Target,
} from "@/core/exploration";
import type { EscortId, Expedition, ExpeditionGoal, ExpeditionReport, ExplorerRole, MysteryId, MysteryStage, SupplyId, TroubleId } from "@/core/types";
import { hexDistance, tileId } from "@/core/world/hex";
import { formatTenth, t } from "@/i18n";
import { describeLivingRefusal, siteName, siteNameOf } from "@/i18n/describeLiving";
import { landName } from "@/i18n/describeRealm";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

const text = t.living.exploration;

export function ExpeditionsSection() {
  const { campaign } = useCampaign();
  const active = activeExpeditions(campaign);
  const past = campaign.exploration.expeditions.filter(({ stage }) => stage === "back").toReversed();
  return (
    <div className="stack">
      <section className="tablet-inset">
        <div className="inset-title"><h3>{text.active}</h3><span className="note"><Rich text={text.slots(active.length, maxExpeditions(campaign))} plain /></span></div>
        {active.length === 0 && <p className="note"><Rich text={text.noneActive} /></p>}
        <ul className="voyages">{active.map((expedition) => <li key={expedition.id}><Voyage expedition={expedition} /></li>)}</ul>
      </section>
      <Preparation />
      <section className="tablet-inset">
        <h3>{text.past}</h3>
        {past.length === 0 && <p className="note"><Rich text={text.noPast} /></p>}
        <ul className="voyages">
          {past.map((expedition) => (
            <li key={expedition.id} className="voyage">
              <strong>{campaign.dynasty.characters[expedition.leaderId]?.name ?? text.expedition}. {text.goals[expedition.goal].name}</strong>
              <p><Rich text={text.summary(expedition.charted, expedition.found.length, expedition.prestige, expedition.insight)} /></p>
              <Report expedition={expedition} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Voyage({ expedition }: { expedition: Expedition }) {
  const { campaign, act } = useCampaign();
  const { showOnMap } = useGameUi();
  const { day, dynasty } = campaign;
  const { stage, start, returnDay, arrivals, goal, role, path, step, risk } = expedition;
  const leader = dynasty.characters[expedition.leaderId];
  const canRecall = stage === "outbound" || stage === "working";
  return (
    <article className="voyage">
      <div className="voyage-head">
        {leader && <PersonButton person={leader}><small>{text.roles[role].name}</small></PersonButton>}
        <div>
          <strong>{text.goals[goal].name}</strong>
          <span>{text.stages[stage]}. {stage === "outbound" ? text.arriveIn(arrivals.at(-1)! - day) : text.homeIn(returnDay - day)}</span>
        </div>
      </div>
      <Meter label={text.stages[stage]} value={day - start} max={returnDay - start} display={null} />
      <Report expedition={expedition} />
      <div className="army-orders">
        <button type="button" className="action" onClick={() => showOnMap({ kind: "tile", id: tileId(path[step]!) })}>{t.info.showOnMap}</button>
        <span className="note">{text.risk}{t.colon}{text.risks[riskLevel(risk)]}</span>
        {canRecall && <ConfirmButton label={text.recall} warning={text.recallWarning} confirm={text.recallConfirm} keep={text.recallKeep} onConfirm={() => act({ kind: "recall", id: expedition.id })} />}
      </div>
    </article>
  );
}

function Report({ expedition }: { expedition: Expedition }) {
  const { campaign } = useCampaign();
  const tell = ({ kind, detail }: ExpeditionReport): string => {
    const { reports } = text;
    switch (kind) {
      case "left": case "back": case "turned": return reports[kind];
      case "arrived": return reports.arrived(detail ? landName(campaign.realm, detail) : text.nowhere);
      case "province": return reports.province(landName(campaign.realm, detail!));
      case "site": case "studied": return reports[kind](siteNameOf(campaign, detail!));
      case "trouble": return reports.trouble(text.troubles[detail as TroubleId]);
      case "mystery": {
        const [id, stage] = detail!.split("/") as [MysteryId, MysteryStage];
        return reports.mystery(text.mysteries[id].name, text.mysteryStages[stage]);
      }
    }
  };
  return (
    <details className="disclosure">
      <summary>{text.journal}</summary>
      <ol className="voyage-log">{expedition.reports.toReversed().map((report, rank) => <li key={rank}><b><Rich text={t.living.journal.day(report.day + 1)} plain /></b> {tell(report)}</li>)}</ol>
    </details>
  );
}

const ESCORT_IDS = Object.keys(ESCORTS) as EscortId[];
const SUPPLY_IDS = Object.keys(SUPPLIES) as SupplyId[];

function Preparation() {
  const { campaign, act } = useCampaign();
  const { expeditionTile, planExpedition: forgetTile } = useGameUi();
  const [goal, setGoal] = useState<ExpeditionGoal>("chart");
  const [wantedTile, setTile] = useState<number | null>(null);
  const [wantedLeader, setLeader] = useState<string | null>(null);
  const [wantedRole, setRole] = useState<ExplorerRole | null>(null);
  const [escort, setEscort] = useState<EscortId>("guides");
  const [supplies, setSupplies] = useState<SupplyId>("standard");

  const { atlas } = campaign;
  const chosen: Target | null = expeditionTile === null ? null : { tile: expeditionTile, distance: hexDistance(atlas.capitalTile, expeditionTile), compass: directionTo(campaign, expeditionTile), site: null, regionRank: 0 };
  const targets = [...(chosen ? [chosen] : []), ...listTargets(campaign, goal)];
  const target = targets.find(({ tile }) => tile === (wantedTile ?? expeditionTile)) ?? targets[0];
  const people = availableExplorers(campaign);
  const fitness = (role: ExplorerRole | null) => (id: string) => {
    const skills = explorerSkills(campaign, campaign.dynasty.characters[id]!);
    return fitnessFor(skills, role ?? bestRole(skills));
  };
  const leader = people.find(({ id }) => id === wantedLeader) ?? people.toSorted((a, b) => fitness(wantedRole)(b.id) - fitness(wantedRole)(a.id))[0];
  const nameTarget = ({ site, distance, compass, tile }: Target) => {
    const land = atlas.provinces[tile];
    const name = site ? siteName(site) : tile === expeditionTile ? text.chosenTile : goal === "prospect" && land ? landName(campaign.realm, land) : text.unknownLand(text.compass[compass]);
    return `${name} (${text.away(distance, text.compass[compass])})`;
  };

  const skills = leader ? explorerSkills(campaign, leader) : null;
  const role = wantedRole ?? (skills ? bestRole(skills) : "royalExplorer");
  const order: ExpeditionOrder | null = leader && target ? { leaderId: leader.id, role, goal, tile: target.tile, escort, supplies } : null;
  const plan = order && planExpedition(campaign, order);
  const refusal = order ? checkExpedition(campaign, order, plan) : null;
  return (
    <section className="tablet-inset">
      <h3>{text.prepare}</h3>
      <div className="stack">
        <Choices label={text.goal} options={GOALS.map((id) => ({ id, ...text.goals[id] }))} current={goal} onChoose={(id) => { setGoal(id); setTile(null); }} />
        {people.length === 0 && <p className="warning"><Rich text={text.noLeader} /></p>}
        {!target && <p className="note"><Rich text={text.noTarget[goal]} /></p>}
        {leader && skills && target && (
          <div className="split">
            <div className="stack">
              <Pick label={text.destination} value={String(target.tile)} options={targets.map((option) => [String(option.tile), nameTarget(option)] as const)} onPick={(id) => { setTile(Number(id)); if (Number(id) !== expeditionTile && expeditionTile !== null) forgetTile(null); }} />
              <Pick label={text.leader} value={leader.id} options={people.map(({ id, name }) => [id, `${name}, ${fitness(wantedRole)(id)}/10`] as const)} onPick={setLeader} />
              <Pick label={text.role} value={role} options={EXPLORER_ROLES.map((id) => [id, `${text.roles[id].name}, ${fitnessFor(skills, id)}/10`] as const)} onPick={(id) => setRole(id as ExplorerRole)} />
              <p className="note"><Rich text={text.roles[role].text} /></p>
              <Pick label={text.escort} value={escort} options={ESCORT_IDS.map((id) => [id, text.escorts[id]] as const)} onPick={(id) => setEscort(id as EscortId)} />
              <Pick label={text.supply} value={supplies} options={SUPPLY_IDS.map((id) => [id, text.supplies[id]] as const)} onPick={(id) => setSupplies(id as SupplyId)} />
              {supplies === "equipped" && <p className="note"><Rich text={text.kitNote(FIELD_KIT, formatTenth(campaign.trade.goods.equipment ?? 0))} /></p>}
            </div>
            <div className="stack">
              <PersonButton person={leader}><small>{text.roles[role].name}</small></PersonButton>
              <dl className="skills">{(Object.keys(skills) as (keyof typeof skills)[]).map((id) => <div key={id}><dt>{text.skills[id]}</dt><dd><Rich text={skills[id]} /></dd></div>)}</dl>
              {plan && (
                <>
                  <h4>{text.estimate}</h4>
                  <Facts items={[
                    { label: text.duration, value: <>{text.days(plan.outbound + plan.work + plan.back)}<small><Rich text={text.durationParts(plan.outbound, plan.work, plan.back)} plain /></small></> },
                    { label: text.risk, value: <span className="risk-badge" data-risk={riskLevel(plan.risk)}>{text.risks[riskLevel(plan.risk)]} ({plan.risk})</span> },
                    { label: text.rewards, value: text.rewardsFor[goal] },
                  ]} />
                  {plan.unknown > 0 && <p className="note"><Rich text={text.unknownShare(Math.round(plan.unknown * 100))} /></p>}
                  <p className="note"><Rich text={text.riskHelp} /></p>
                  <Price cost={plan.cost} />
                </>
              )}
              <Order label={text.launch} refusal={refusal && describeLivingRefusal(refusal)} onOrder={() => { if (order) act({ kind: "launch", order }); setTile(null); setLeader(null); if (expeditionTile !== null) forgetTile(null); }} />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
