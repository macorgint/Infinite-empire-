"use client";

import { Icon } from "@/components/ui/Icon";
import { t } from "@/i18n";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";

export function DispatchBar() {
  const { dismissedDispatches, dismissDispatch, follow } = useGameUi();
  const { realm } = useWorld();
  const waiting = realm.dispatches.filter(({ id }) => !dismissedDispatches.includes(id));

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
              <button type="button" className="dispatch-open" onClick={() => follow(dispatch.target)}>
                <span className="seal">
                  <Icon name={dispatch.category} size={20} />
                </span>
                <span className="dispatch-text">
                  <strong>
                    {dispatch.title}
                    {dispatch.urgent && <em>{t.dispatches.urgent}</em>}
                  </strong>
                  <span>{dispatch.body}</span>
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
