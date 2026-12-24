"use client";

import { Meter } from "@/components/ui/Meter";
import { formatNumber, t } from "@/i18n";
import { Explain } from "./Explain";
import { useDynasty } from "./useDynasty";

const { ruler: text } = t.dynasty;

/** Légitimité, réputation et prestige : trois mesures, chacune avec son explication. */
export function StandingMeters({ explained = false }: { explained?: boolean }) {
  const { reign } = useDynasty();
  const rows = [
    { id: "legitimacy", name: text.legitimacy, help: text.legitimacyHelp, value: reign.legitimacy, tone: "gold" },
    { id: "reputation", name: text.reputation, help: text.reputationHelp, value: reign.reputation, tone: "turquoise" },
  ] as const;
  return (
    <div className="standing">
      {rows.map(({ id, name, help, value, tone }) => (
        <div key={id} className="standing-row">
          <Meter label={name} value={Math.round(value)} max={100} tone={value < 30 ? "carnelian" : tone} />
          {explained && <Explain name={name}>{help}</Explain>}
        </div>
      ))}
      <div className="standing-row">
        <p className="prestige">
          <span>{text.prestige}</span>
          <strong>{formatNumber(reign.prestige)}</strong>
        </p>
        {explained && <Explain name={text.prestige}>{text.prestigeHelp}</Explain>}
      </div>
    </div>
  );
}
