import type { DevelopmentLevel } from "@/core/types";
import { t } from "@/i18n";

const LEVELS = [1, 2, 3, 4, 5] as const;

/** Niveau de développement, en pyramides de 1 à 5. */
export function Development({ level }: { level: DevelopmentLevel }) {
  return (
    <span className="development" role="img" aria-label={t.info.level(level)}>
      {LEVELS.map((step) => (
        <svg key={step} viewBox="0 0 14 12" data-filled={step <= level} aria-hidden="true">
          <path d="M7 1 13 11H1Z" />
        </svg>
      ))}
    </span>
  );
}
