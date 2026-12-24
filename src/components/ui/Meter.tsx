import type { CSSProperties } from "react";

interface MeterProps {
  label: string;
  value: number;
  max: number;
  /** Texte affiché à droite ; `null` pour une jauge sans légende visible. */
  display?: string | null;
  tone?: "gold" | "turquoise" | "carnelian";
}

export function Meter({ label, value, max, display, tone = "turquoise" }: MeterProps) {
  const ratio = Math.min(1, Math.max(0, value / max));
  return (
    <div className="meter" data-tone={tone}>
      {display !== null && (
        <span className="meter-legend">
          <span>{label}</span>
          <strong>{display ?? value}</strong>
        </span>
      )}
      <span
        className="meter-track"
        role="meter"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        style={{ "--fill": `${ratio * 100}%` } as CSSProperties}
      />
    </div>
  );
}
