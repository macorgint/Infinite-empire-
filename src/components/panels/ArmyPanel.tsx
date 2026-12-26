"use client";

import { PersonButton } from "@/components/dynasty/PersonButton";
import { ArmyCard, ArmyStanding } from "@/components/realm/ArmyCard";
import { RelationTag } from "@/components/realm/LandAffairs";
import { KingdomLink } from "@/components/realm/parts";
import { useRealm } from "@/components/realm/useRealm";
import { Facts } from "@/components/ui/Facts";
import { areAtWar, armiesOf, commanderOf, menIn, relationStatus, reportsOn, scoreBetween, siegeAt } from "@/core/realm";
import type { Army } from "@/core/types";
import { t } from "@/i18n";
import { armyName, describeMen, describeTroops, kingdomName, landName } from "@/i18n/describeRealm";
import { stageTexts } from "@/i18n/stageTexts";
import { useGameUi } from "@/state/GameUiProvider";
import { Actions, type PanelAction } from "./Actions";
import { PanelHeading } from "./PanelHeading";

const text = stageTexts.army;

/** Une armée choisie sur la carte : la sienne se commande, celle des autres s'observe. */
export function ArmyPanel({ army }: { army: Army }) {
  const { realm, playerId } = useRealm();
  return (
    <>
      <PanelHeading title={armyName(realm, army)} subtitle={kingdomName(realm, army.kingdomId)} />
      {army.kingdomId === playerId ? <ArmyCard key={army.id} army={army} isAlone /> : <ForeignArmy army={army} />}
    </>
  );
}

function ForeignArmy({ army }: { army: Army }) {
  const { campaign, realm, playerId } = useRealm();
  const { select, openKingdom, planBattle } = useGameUi();
  const { kingdomId, landId, troops, route } = army;
  const isKnown = reportsOn(campaign, kingdomId);
  const isEnemy = areAtWar(realm, playerId, kingdomId);
  const commander = isKnown ? commanderOf(campaign, army) : null;
  const siege = siegeAt(realm, landId);
  const actions: PanelAction[] = [
    ...(isEnemy ? armiesOf(realm, playerId).map((own): PanelAction => ({ label: text.studyWith(armyName(realm, own)), icon: "war", onSelect: () => planBattle({ armyId: own.id, landId }) })) : []),
    { label: text.land, icon: "provinces", onSelect: () => select({ kind: "province", id: landId }) },
    { label: t.realm.land.kingdom, icon: "diplomacy", onSelect: () => openKingdom(kingdomId) },
  ];
  return (
    <>
      <RelationTag status={relationStatus(campaign, playerId, kingdomId)} score={scoreBetween(campaign, playerId, kingdomId)} />
      <ArmyStanding army={army} showsState={isKnown} />
      <Facts
        items={[
          { label: t.realm.land.kingdom, value: <KingdomLink id={kingdomId} /> },
          { label: text.estimate, value: <>{t.realm.men(describeMen(campaign, kingdomId, menIn(troops)))}<small>{isKnown ? text.known : text.guessed}</small></> },
          ...(isKnown ? [{ label: text.composition, value: describeTroops(troops) }] : []),
          { label: text.land, value: landName(realm, landId) },
          { label: text.orders, value: siege?.attackerId === kingdomId ? t.realm.military.besieging : !isKnown && !isEnemy ? text.unknownPlan : route.length > 0 ? text.heading(landName(realm, route.at(-1)!)) : text.resting },
        ]}
      />
      {commander && <PersonButton person={commander}><span>{text.commander}</span></PersonButton>}
      <Actions actions={actions} />
    </>
  );
}
