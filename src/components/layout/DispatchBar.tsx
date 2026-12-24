"use client";

import { Icon } from "@/components/ui/Icon";
import { WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import { listMatters } from "@/core/dynasty";
import { listAdvice, type AdviceTopic } from "@/core/realm";
import type { DispatchCategory } from "@/core/types";
import { t } from "@/i18n";
import { describeMatter } from "@/i18n/describeDynasty";
import { describeAdvice } from "@/i18n/describeRealm";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

/** Au plus deux affaires de la maison à la fois, devant les affaires de l'État. */
const ROYAL_DISPATCHES = 2;
const STATE_DISPATCHES = 5;
const CATEGORIES: Readonly<Record<AdviceTopic, DispatchCategory>> = { economy: "works", politics: "court", diplomacy: "court", military: "war", opportunity: "trade" };

export function DispatchBar() {
  const { dismissedDispatches, dismissDispatch, follow, openDynasty } = useGameUi();
  const { campaign } = useCampaign();
  const { dynasty } = campaign;
  // La décision et la succession ont déjà leur fenêtre et leur bouton.
  const royal = listMatters(campaign)
    .filter(({ kind, key }) => kind !== "decision" && kind !== "succession" && !dismissedDispatches.includes(key))
    .slice(0, ROYAL_DISPATCHES)
    .map((matter) => ({ id: matter.key, category: "court" as const, urgent: matter.urgent, ...describeMatter(dynasty, matter), open: () => openDynasty(matter.tab) }));
  // Une affaire écartée revient à la saison suivante si elle n'est toujours pas réglée.
  const season = Math.floor(weekOf(campaign.day) / WEEKS_PER_SEASON);
  const state = listAdvice(campaign)
    .map((advice) => ({ advice, id: [advice.id, advice.kingdomId, advice.landId, advice.factionId, advice.armyId, season].join("-") }))
    .filter(({ id }) => !dismissedDispatches.includes(id))
    .slice(0, STATE_DISPATCHES)
    .map(({ advice, id }) => ({ id, category: CATEGORIES[advice.topic], urgent: advice.urgency === 3, ...describeAdvice(campaign, advice), open: () => follow(advice.target) }));
  const waiting = [...royal, ...state];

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
