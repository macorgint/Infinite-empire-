"use client";

import { Icon } from "@/components/ui/Icon";
import { listMatters } from "@/core/dynasty";
import { t } from "@/i18n";
import { describeMatter } from "@/i18n/describeDynasty";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";

/** Au plus deux affaires de la maison à la fois, devant les dépêches des provinces. */
const ROYAL_DISPATCHES = 2;

export function DispatchBar() {
  const { dismissedDispatches, dismissDispatch, follow, openDynasty } = useGameUi();
  const { realm } = useWorld();
  const { campaign } = useCampaign();
  const { dynasty } = campaign;
  // La décision et la succession ont déjà leur fenêtre et leur bouton.
  const royal = listMatters(campaign)
    .filter(({ kind, key }) => kind !== "decision" && kind !== "succession" && !dismissedDispatches.includes(key))
    .slice(0, ROYAL_DISPATCHES)
    .map((matter) => ({ id: matter.key, category: "court" as const, urgent: matter.urgent, ...describeMatter(dynasty, matter), open: () => openDynasty(matter.tab) }));
  const waiting = [
    ...royal,
    ...realm.dispatches
      .filter(({ id }) => !dismissedDispatches.includes(id))
      .map(({ id, category, title, body, urgent, target }) => ({ id, category, title, text: body, urgent, open: () => follow(target) })),
  ];

  return (
    <section className="dispatches" aria-labelledby="dispatches-title">
      <h2 id="dispatches-title">
        {t.dispatches.label}
        <span className="count" aria-live="polite">
          {waiting.length}
        </span>
      </h2>
      {waiting.length === 0 ? (
        <p className="dispatches-empty">{t.dispatches.empty}</p>
      ) : (
        <ul>
          {waiting.map((dispatch) => (
            <li key={dispatch.id} className="dispatch" data-category={dispatch.category}>
              <button type="button" className="dispatch-open" onClick={dispatch.open}>
                <span className="seal">
                  <Icon name={dispatch.category} size={20} />
                </span>
                <span className="dispatch-text">
                  <strong>
                    {dispatch.title}
                    {dispatch.urgent && <em>{t.dispatches.urgent}</em>}
                  </strong>
                  <span>{dispatch.text}</span>
                </span>
              </button>
              <button
                type="button"
                className="dispatch-dismiss"
                aria-label={t.dispatches.dismiss(dispatch.title)}
                onClick={() => dismissDispatch(dispatch.id)}
              >
                <Icon name="close" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
