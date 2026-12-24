"use client";

import { Facts } from "@/components/ui/Facts";
import { Meter } from "@/components/ui/Meter";
import { RulerPortrait } from "@/components/ui/RulerPortrait";
import type { Ruler, RulerStatId } from "@/core/types";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";

const STATS: readonly RulerStatId[] = ["statecraft", "stewardship", "warfare", "devotion", "intrigue"];
const MAX_STAT = 20;

/** Fiche du souverain, partagée par le panneau du trône et la vue Dynastie. */
export function RulerDetails({ ruler }: { ruler: Ruler }) {
  const { year } = useCampaign().date;
  return (
    <div className="ruler">
      <div className="ruler-identity">
        <span className="naos">
          <RulerPortrait name={ruler.name} />
        </span>
        <div>
          <h3 className="cartouche">{ruler.name}</h3>
          <p>{ruler.epithet}</p>
        </div>
      </div>
      <div className="ruler-facts">
        <Facts
          items={[
            { label: t.ruler.dynasty, value: ruler.dynasty },
            { label: t.ruler.age, value: t.years(year - ruler.birthYear) },
            { label: t.ruler.reign, value: t.years(year - ruler.accessionYear) },
          ]}
        />
        <Meter label={t.ruler.legitimacy} value={ruler.legitimacy} max={100} display={`${ruler.legitimacy}%`} tone="gold" />
      </div>
      <section>
        <h4>{t.ruler.traits}</h4>
        <ul className="traits">
          {ruler.traits.map(({ name, effect }) => (
            <li key={name}>
              <strong>{name}</strong>
              <span>{effect}</span>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h4>{t.ruler.abilities}</h4>
        <div className="stats">
          {STATS.map((stat) => (
            <Meter key={stat} label={t.stats[stat]} value={ruler.stats[stat]} max={MAX_STAT} />
          ))}
        </div>
      </section>
    </div>
  );
}
