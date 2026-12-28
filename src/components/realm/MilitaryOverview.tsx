"use client";

import { Rich } from "@/components/text/Rich";
import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import {
  armiesOf, armyCosts, careerOf, commanderOf, dangerOf, openWars, readinessOf, sideOf, standingKingdoms, strengthOf, sum, techsOf, unitDefinition, unitsOf, menIn, UNIT_CATEGORIES,
} from "@/core/realm";
import { TECHNOLOGIES } from "@/core/research";
import { WEEKS_PER_SEASON } from "@/core/calendar";
import { formatNumber, t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { armyName, landName } from "@/i18n/describeRealm";
import { nameOf } from "@/i18n/describeDynasty";
import { grandTexts } from "@/i18n/grandTexts";
import { stageTexts } from "@/i18n/stageTexts";
import { useGameUi } from "@/state/GameUiProvider";
import { ArmyStanding } from "./ArmyCard";
import { ForcesSummary } from "./RecruitSection";
import { KingdomLinks } from "./parts";
import { useRealm } from "./useRealm";

const text = stageTexts.overview;
const ARTS = new Set(["military", "arms", "armoured"]);
const WAR_TECHS = TECHNOLOGIES.filter(({ branch }) => ARTS.has(branch));

/** L'état militaire de l'empire d'un coup d'œil : puissance, dépenses, chefs, techniques, guerres et pertes. */
export function MilitaryOverview() {
  const { campaign, realm, playerId, week } = useRealm();
  const { showOnMap, openMilitary, navigate } = useGameUi();
  const armies = armiesOf(realm, playerId);
  const ranks = standingKingdoms(realm).map(({ id }) => ({ id, strength: strengthOf(campaign, id) })).toSorted((a, b) => b.strength - a.strength);
  const costs = armyCosts(campaign, playerId);
  const commanders = armies.flatMap((army) => commanderOf(campaign, army) ?? []);
  const risky = commanders.filter((person) => dangerOf(campaign, person).level !== "none");
  const wars = openWars(realm, playerId);
  const known = new Set(techsOf(campaign, playerId));
  const battles = realm.battles.filter(({ attacker, defender }) => [attacker, defender].some(({ kingdomId, allies }) => kingdomId === playerId || allies.includes(playerId)));
  const recent = battles.filter((battle) => week - battle.week <= WEEKS_PER_SEASON);
  const lossesIn = (list: typeof battles) => sum(list.map(({ attacker, defender }) => { const side = attacker.kingdomId === playerId || attacker.allies.includes(playerId) ? attacker : defender; return side.before - side.after; }));
  const tired = armies.filter((army) => readinessOf(army, week) !== "ready");
  const categories = UNIT_CATEGORIES.map((category) => ({ category, men: sum(armies.flatMap(({ troops }) => unitsOf(troops).filter(([unit]) => unitDefinition(unit).category === category).map(([, men]) => men))) }));
  return (
    <>
      <ForcesSummary />
      <div className="split">
        <section className="tablet-inset">
          <h3>{text.power}</h3>
          <Facts
            items={[
              { label: text.rank, value: <>{text.rankOf(ranks.findIndex(({ id }) => id === playerId) + 1, ranks.length)}<small>{text.strength(formatNumber(strengthOf(campaign, playerId)))}</small></> },
              { label: text.armies, value: formatNumber(armies.length) },
              { label: text.readiness, value: armies.length === 0 ? t.realm.none : tired.length === 0 ? text.allReady : text.tired(tired.length) },
              { label: text.pay, value: describeAmounts({ gold: costs.pay }) },
              { label: text.food, value: describeAmounts({ food: costs.food }) },
              { label: text.science, value: text.scienceOf(WAR_TECHS.filter(({ id }) => known.has(id)).length, WAR_TECHS.length) },
            ]}
          />
          <button type="button" className="text-button" onClick={() => navigate("technology")}>{text.openTree}</button>
        </section>
        <section className="tablet-inset">
          <h3>{text.campaigns}</h3>
          <Facts
            items={[
              { label: text.wars, value: wars.length === 0 ? text.peace : <KingdomLinks ids={wars.map((war) => (sideOf(war, playerId) === "attacker" ? war.defenderId : war.attackerId))} /> },
              { label: text.losses, value: <>{formatNumber(lossesIn(recent))}<small>{text.lossesAll(formatNumber(lossesIn(battles)))}</small></> },
              { label: text.commanders, value: commanders.length === 0 ? t.realm.none : <>{commanders.toSorted((a, b) => careerOf(b).renown - careerOf(a).renown).map((person) => nameOf(campaign.dynasty, person)).join(", ")}</> },
            ]}
          />
          {risky.length > 0 && <p className="warning"><Icon name="alert" size={18} />{text.risky(risky.map((person) => nameOf(campaign.dynasty, person)).join(", "))}</p>}
          <div className="army-orders">
            <button type="button" className="action" onClick={() => openMilitary("recruit")}><Icon name="military" size={20} />{t.realm.military.order}</button>
            <button type="button" className="text-button" onClick={() => openMilitary("commanders")}>{text.seeCommanders}</button>
          </div>
        </section>
      </div>
      <section>
        <h3>{text.composition}</h3>
        <Facts items={categories.map(({ category, men }) => ({ label: grandTexts.army.categories[category], value: men === 0 ? t.realm.none : t.realm.men(formatNumber(men)) }))} />
      </section>
      <section>
        <h3>{text.where}</h3>
        {armies.length === 0 ? <p className="note"><Rich text={t.realm.military.noArmies} /></p> : (
          <ul className="ledger">
            {armies.map((army) => (
              <li key={army.id}>
                <div><strong><Rich text={armyName(realm, army)} plain /></strong><span>{landName(realm, army.landId)}. {t.realm.men(formatNumber(menIn(army.troops)))}</span><ArmyStanding army={army} /></div>
                <button type="button" className="action" onClick={() => showOnMap({ kind: "army", id: army.id })}><Icon name="locate" size={20} />{text.command}</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
