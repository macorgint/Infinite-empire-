"use client";

import { Rich } from "@/components/text/Rich";
import { Icon } from "@/components/ui/Icon";
import type { Alert } from "@/core/economy";
import { t } from "@/i18n";
import { describeAlert, describeRemedy } from "@/i18n/describeEconomy";
import { useGameUi } from "@/state/GameUiProvider";

/** Problèmes de l'économie, chacun avec ses remèdes : un appui mène à l'écran où agir. */
export function AlertList({ alerts, withRemedies = true }: { alerts: readonly Alert[]; withRemedies?: boolean }) {
  const { followRemedy } = useGameUi();
  return (
    <ul className="alerts">
      {alerts.map((alert) => (
        <li key={`${alert.id}-${alert.resource}`} data-severity={alert.severity}>
          <Icon name={alert.resource ?? (alert.id === "crowded" ? "people" : "alert")} size={22} />
          <div>
            <p><Rich text={describeAlert(alert)} /></p>
            {withRemedies && alert.remedies.length > 0 && (
              <ul className="remedies" aria-label={t.economy.overview.remedies}>
                {alert.remedies.map((remedy) => {
                  const text = describeRemedy(remedy);
                  return (
                    <li key={text}>
                      <button type="button" onClick={() => followRemedy(remedy)}>
                        {text}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
