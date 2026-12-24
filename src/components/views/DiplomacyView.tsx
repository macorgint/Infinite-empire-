"use client";

import type { CSSProperties } from "react";
import { ViewSheet } from "@/components/ui/ViewSheet";
import { powerColor } from "@/game/config/allegiance";
import { formatSigned, t } from "@/i18n";
import { useWorld } from "@/state/WorldProvider";

export function DiplomacyView() {
  const { realm, index } = useWorld();
  const { foreignPowers } = realm;
  const colorOf = (id: string) => {
    const power = index.power(id);
    return powerColor(power, power?.rivalIndex == null ? "independent" : "foreign");
  };
  return (
    <ViewSheet view="diplomacy">
      <ul className="courts">
        {foreignPowers.map((power) => (
          <li key={power.id} data-stance={power.stance}>
            <div className="court-title">
              <h3>
                <i className="banner" style={{ background: colorOf(power.id) }} aria-hidden="true" />
                {power.name}
              </h3>
              <span className="stance">{t.stances[power.stance]}</span>
            </div>
            <p className="court-ruler">{power.ruler}</p>
            <p>
              <strong>{t.cultures[power.culture].name}.</strong> {t.cultures[power.culture].description}
            </p>
            <p>{power.note}</p>
            <div className="opinion">
              <span className="meter-legend">
                <span>{t.diplomacy.opinion}</span>
                <strong>{formatSigned(power.opinion)}</strong>
              </span>
              <span
                className="opinion-scale"
                style={{ "--position": `${(power.opinion + 100) / 2}%` } as CSSProperties}
                aria-hidden="true"
              />
            </div>
            <p className="treaties">
              <span>{t.diplomacy.treaties}</span>
              {power.treaties.length > 0 ? power.treaties.join(", ") : t.diplomacy.noTreaties}
            </p>
          </li>
        ))}
      </ul>
    </ViewSheet>
  );
}
