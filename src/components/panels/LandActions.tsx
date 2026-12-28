"use client";

import { Rich } from "@/components/text/Rich";
import { Icon, type IconName } from "@/components/ui/Icon";
import { useRealm } from "@/components/realm/useRealm";
import { bestSites, citiesOf } from "@/core/cities";
import { checkComplaint } from "@/core/council";
import { surveyedLands } from "@/core/exploration";
import { DIPLOMATIC_ACTIONS, armiesOf, canMuster, chanceFrom, checkAction, landOf, orderMarch, verdictFor } from "@/core/realm";
import { homeTowns, knownMarkets, siteAtCapital } from "@/core/trade";
import type { DiplomaticActionId, ProvinceId } from "@/core/types";
import { tileIndex } from "@/core/world/hex";
import { t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { describeCouncilRefusal } from "@/i18n/describeGrand";
import { armyName, describeDiplomaticRefusal } from "@/i18n/describeRealm";
import { describeMarchRefusal } from "@/i18n/describeStateActs";
import { stageTexts } from "@/i18n/stageTexts";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";

const { land: text } = stageTexts;
const { found } = t.living.cities;

interface Possibility {
  id: string;
  label: string;
  icon: IconName;
  /** Prix, chance ou durée, sous le nom. */
  detail?: string;
  /** Pourquoi c'est impossible aujourd'hui ; nul quand rien ne s'y oppose. */
  refusal: string | null;
  tone?: "danger";
  onSelect: () => void;
}

const talks = (): readonly { action: DiplomaticActionId; label: string }[] => [
  { action: "establishRelations", label: text.relations }, { action: "trade", label: text.agreement }, { action: "alliance", label: text.alliance }, { action: "militaryAccess", label: text.access },
];

/** Tout ce que l'on peut faire d'une province depuis la carte : d'abord le possible, puis le reste avec sa raison. */
export function LandActions({ landId }: { landId: ProvinceId }) {
  const { campaign, realm, playerId, order } = useRealm();
  const { index } = useWorld();
  const { openKingdom, prepareWar, draftRoute, march, planExpedition, openProvince, openMilitary, openDiplomacy, site, openCity } = useGameUi();
  const { ownerId, occupierId } = landOf(realm, landId);
  const isHeld = occupierId === null;
  const isOwn = ownerId === playerId;
  const isForeign = ownerId !== null && !isOwn;
  const armies = armiesOf(realm, playerId).filter((army) => army.landId !== landId);
  const home = siteAtCapital(campaign);
  const towns = (isOwn ? [...homeTowns(campaign), { id: home }] : knownMarkets(campaign)).filter(({ id }) => campaign.atlas.sites[id]!.provinceId === landId);
  const town = towns[0]?.id;
  const land = index.province(landId);
  const heart = land && index.tileAt(land.label.x, land.label.y)?.id;

  const possibilities: Possibility[] = [
    // Une province conquise se développe : fonder une ville y vient en premier.
    ...(isOwn ? [{ id: "found", label: found.action, icon: "capital" as const, detail: found.actionNote, refusal: isHeld ? (bestSites(campaign, landId, 1).length > 0 ? null : found.refusals.crowded) : found.refusals.foreign, onSelect: () => site({ purpose: "city", landId, tile: null }) }] : []),
    ...(isOwn ? citiesOf(campaign, playerId).filter((city) => city.landId === landId).map((city) => ({ id: city.id, label: `${t.living.cities.city.open}: ${city.name}`, icon: "works" as const, refusal: null, onSelect: () => openCity(city.id) })) : []),
    { id: "inspect", label: isForeign ? text.inspect : t.info.openProvince, icon: "provinces", refusal: null, onSelect: () => openProvince(landId) },
    ...(isForeign ? talks().flatMap(({ action, label }): Possibility[] => {
      const refusal = checkAction(campaign, playerId, ownerId, action);
      // Un accord déjà signé ne se propose plus.
      if (refusal?.reason === "already") return [];
      const verdict = verdictFor(campaign, playerId, ownerId, action);
      // Une demande perdue d'avance se présente avec ce qui l'empêche, plutôt que comme un choix.
      const hopeless = verdict && chanceFrom(verdict) === 0 ? verdict.factors.toSorted((a, b) => a.points - b.points)[0] : undefined;
      const price = describeAmounts(DIPLOMATIC_ACTIONS[action].cost);
      return [{
        id: action, label, icon: "diplomacy", refusal: refusal ? describeDiplomaticRefusal(refusal) : hopeless ? text.hopeless(t.realm.verdicts[hopeless.id]) : null, detail: [verdict ? t.realm.kingdom.chance(chanceFrom(verdict)) : null, price].filter(Boolean).join(", "),
        onSelect: () => order({ kind: "negotiate", to: ownerId, action, landId: null, treatyId: null }),
      }];
    }) : []),
    {
      id: "route", label: text.draft, icon: "trade", refusal: town ? null : text.noTown,
      onSelect: () => draftRoute(isOwn ? { originId: town!, siteId: null, picking: "destination" } : { originId: home, siteId: town!, picking: null }),
    },
    ...(armies.length === 0 ? [{ id: "army", label: text.sendArmy, icon: "military" as const, refusal: armiesOf(realm, playerId).length === 0 ? text.noArmy : t.realm.marchRefusals.here, onSelect: () => undefined }] : armies.slice(0, 3).map((army): Possibility => {
      const result = orderMarch(campaign, army.id, landId);
      return { id: army.id, label: `${text.sendArmy}${t.colon}${armyName(realm, army)}`, icon: "military", refusal: result.ok ? null : describeMarchRefusal(campaign, result.refusal), onSelect: () => march(army.id, landId) };
    })),
    ...(isOwn ? [{ id: "recruit", label: t.realm.land.recruits, icon: "military" as const, refusal: canMuster(campaign, playerId, landId) ? null : t.realm.military.refusals.land, onSelect: () => openMilitary("recruit", { landId }) }] : []),
    { id: "expedition", label: text.expedition, icon: "exploration", refusal: surveyedLands(campaign).has(landId) ? text.surveyed : heart ? null : text.noTown, onSelect: () => heart && planExpedition(tileIndex(heart)) },
    ...(isForeign ? [
      { id: "court", label: text.openCourt, icon: "court" as const, refusal: null, onSelect: () => openKingdom(ownerId) },
      ((): Possibility => { const refusal = checkComplaint(campaign, playerId, ownerId); return { id: "complaint", label: text.complaint, icon: "government", refusal: refusal && describeCouncilRefusal(refusal), onSelect: () => openDiplomacy("council") }; })(),
      { id: "war", label: text.war, icon: "war" as const, tone: "danger" as const, refusal: checkAction(campaign, playerId, ownerId, "threaten")?.reason === "atWar" ? t.realm.diplomaticRefusals.atWar : null, onSelect: () => prepareWar(ownerId) },
    ] : []),
  ];
  const possible = possibilities.filter(({ refusal }) => refusal === null);
  const closed = possibilities.filter(({ refusal }) => refusal !== null);
  return (
    <section className="panel-section">
      <h3>{text.options}</h3>
      <div className="actions">
        {possible.map(({ id, label, icon, detail, tone, onSelect }) => (
          <button key={id} type="button" className="action" data-tone={tone} onClick={onSelect}><Icon name={icon} size={20} /><span>{label}{detail && <small><Rich text={detail} plain /></small>}</span></button>
        ))}
      </div>
      {closed.length > 0 && (
        <details className="disclosure">
          <summary>{text.unavailable}</summary>
          <dl className="closed-actions">{closed.map(({ id, label, refusal }) => <div key={id}><dt>{label}</dt><dd><Rich text={refusal} /></dd></div>)}</dl>
        </details>
      )}
    </section>
  );
}
