"use client";

import { Rich } from "@/components/text/Rich";
import { ArmyCard } from "@/components/realm/ArmyCard";
import { CommandersSection } from "@/components/realm/Commanders";
import { MilitaryOverview } from "@/components/realm/MilitaryOverview";
import { BattleList } from "@/components/realm/Battles";
import { ForcesSummary, RecruitSection } from "@/components/realm/RecruitSection";
import { useRealm } from "@/components/realm/useRealm";
import { Tabs } from "@/components/ui/Tabs";
import { ViewSheet } from "@/components/ui/ViewSheet";
import { armiesOf } from "@/core/realm";
import { t } from "@/i18n";
import { MILITARY_TABS, useGameUi } from "@/state/GameUiProvider";

const text = t.realm.military;

/** Vue d'ensemble, armées, chefs, recrutement et rapports de bataille. */
export function MilitaryView() {
  const { militaryTab, openMilitary } = useGameUi();
  const Section = { overview: MilitaryOverview, commanders: CommandersSection, armies: Armies, recruit: RecruitSection, reports: Reports }[militaryTab];
  return (
    <ViewSheet view="military">
      <Tabs name="military" label={text.sections} tabs={MILITARY_TABS} labels={text.tabs} current={militaryTab} onChange={(tab) => openMilitary(tab)}>
        <Section key={militaryTab} />
      </Tabs>
    </ViewSheet>
  );
}

function Armies() {
  const { realm, playerId } = useRealm();
  const { openMilitary } = useGameUi();
  const armies = armiesOf(realm, playerId);
  return (
    <>
      <ForcesSummary />
      {armies.length === 0 ? (
        <section className="tablet-inset">
          <p><Rich text={text.noArmies} /></p>
          <button type="button" className="action" onClick={() => openMilitary("recruit")}>{text.order}</button>
        </section>
      ) : <ul className="hosts">{armies.map((army) => <li key={army.id}><ArmyCard army={army} /></li>)}</ul>}
    </>
  );
}

function Reports() {
  const { realm, playerId } = useRealm();
  const isOurs = ({ attacker, defender }: (typeof realm.battles)[number]) => [attacker, defender].some(({ kingdomId, allies }) => kingdomId === playerId || allies.includes(playerId));
  const battles = realm.battles.toReversed().toSorted((a, b) => Number(isOurs(b)) - Number(isOurs(a)));
  return <BattleList battles={battles} />;
}
