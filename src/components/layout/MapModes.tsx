"use client";

import { useRealm } from "@/components/realm/useRealm";
import { Icon } from "@/components/ui/Icon";
import { foreignKingdoms } from "@/core/realm";
import type { RelationStatus, ResourceId } from "@/core/types";
import { OWNERSHIP_COLORS } from "@/game/config/allegiance";
import { MAP_MODES, MILITARY_COLORS, RELATION_COLORS, RESOURCE_COLORS, STABILITY_COLORS, type MapMode } from "@/game/map/mapPlan";
import { t } from "@/i18n";
import { kingdomName } from "@/i18n/describeRealm";
import { useGameUi } from "@/state/GameUiProvider";

const text = t.realm.modes;
interface Sample { color: string; label: string }

function samplesOf(mode: Exclude<MapMode, "political">): readonly Sample[] {
  const { scale } = text;
  switch (mode) {
    case "economic":
      return (Object.entries(RESOURCE_COLORS) as [ResourceId, string][]).map(([id, color]) => ({ color, label: t.resources[id].name }));
    case "military":
      return [{ color: MILITARY_COLORS.own, label: scale.yours }, { color: MILITARY_COLORS.ally, label: t.realm.kingdom.allies }, { color: MILITARY_COLORS.enemy, label: scale.enemy }];
    case "diplomatic":
      return (Object.entries(RELATION_COLORS) as [RelationStatus, string][]).map(([id, color]) => ({ color, label: t.realm.relations[id] }));
    case "stability":
      return (["calm", "uneasy", "restless", "revolt"] as const).map((id) => ({ color: STABILITY_COLORS[id], label: scale[id] }));
  }
}

/** Sur téléphone, la légende attend qu'on l'ouvre : elle cacherait la moitié de la carte. */
const foldOnPhone = (legend: HTMLDetailsElement | null) => {
  if (legend && window.matchMedia("(max-width: 640px)").matches) legend.open = false;
};

/** Plans de la carte, et la légende de celui qui est ouvert. */
export function MapModes() {
  const { realm, colorOf } = useRealm();
  const { mapMode, setMapMode } = useGameUi();
  // Les empires ont chacun leur couleur ; les cités indépendantes la partagent.
  const samples = mapMode === "political" ? [
    { color: OWNERSHIP_COLORS.imperial, label: kingdomName(realm, realm.playerId) },
    { color: OWNERSHIP_COLORS.independent, label: t.realm.statuses.independent },
    ...foreignKingdoms(realm).filter(({ kind }) => kind !== "local").map(({ id }) => ({ color: colorOf(id), label: kingdomName(realm, id) })),
  ] : samplesOf(mapMode);
  return (
    <div className="map-modes">
      <div className="mode-buttons" role="group" aria-label={text.label}>
        {MAP_MODES.map((mode) => (
          <button key={mode} type="button" aria-pressed={mode === mapMode} title={text.help[mode]} onClick={() => setMapMode(mode)}>{text.names[mode]}</button>
        ))}
      </div>
      <details className="map-legend" open ref={foldOnPhone}>
        <summary><Icon name="map" size={16} />{text.help[mapMode]}</summary>
        <ul>{samples.map(({ color, label }) => <li key={label}><i style={{ background: color }} />{label}</li>)}</ul>
      </details>
    </div>
  );
}
