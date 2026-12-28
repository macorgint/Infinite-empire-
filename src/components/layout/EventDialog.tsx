"use client";

import { Rich } from "@/components/text/Rich";
import { useEffect, useRef } from "react";
import { EventScene } from "@/components/economy/EventScene";
import { Icon } from "@/components/ui/Icon";
import { weekOf } from "@/core/calendar";
import { eventDefinition, missingFor } from "@/core/economy";
import type { EconomicEventId } from "@/core/types";
import { t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { describeChoice } from "@/i18n/describeEconomy";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

/** Événement qui attend une réponse. Le joueur peut le mettre de côté pour consulter ses comptes. */
export function EventDialog() {
  const { event } = useCampaign().campaign.economy;
  const week = weekOf(useCampaign().campaign.day);
  const { postponedEvent, personId, briefingOpen } = useGameUi();
  return event && postponedEvent !== week && !personId && !briefingOpen ? <EventCard key={`${event}-${week}`} event={event} week={week} /> : null;
}

function EventCard({ event, week }: { event: EconomicEventId; week: number }) {
  const { campaign, answer } = useCampaign();
  const { postponeEvent } = useGameUi();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { category, tone, choices } = eventDefinition(event);
  const { title, text, choices: names } = t.economy.events[event];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="event"
      aria-labelledby="event-title"
      onCancel={(cancel) => {
        cancel.preventDefault();
        postponeEvent(week);
      }}
      // Chrome peut fermer la fenêtre sans passer par `cancel` si le joueur n'a encore rien touché.
      onClose={() => postponeEvent(week)}
    >
      <EventScene event={event} />
      <div className="event-body">
        <header data-category={category}>
          <span className="seal">
            <Icon name={category} size={22} />
          </span>
          <h2 id="event-title" data-tone={tone}><Rich text={title} plain /></h2>
        </header>
        <p><Rich text={text} /></p>
        <ul className="event-choices" aria-label={t.economy.event.choices}>
          {choices.map((choice) => {
            const missing = missingFor(campaign.stocks, choice.cost ?? {});
            return (
              <li key={choice.id}>
                <button type="button" aria-disabled={missing !== null} onClick={() => answer(event, choice.id)}>
                  <strong><Rich text={names[choice.id]} plain /></strong>
                  {describeChoice(choice).map((line) => (
                    <span key={line}><Rich text={line} plain /></span>
                  ))}
                  {missing && <em><Rich text={t.economy.event.unaffordable(describeAmounts(missing))} plain /></em>}
                </button>
              </li>
            );
          })}
        </ul>
        <button type="button" className="event-later" onClick={() => postponeEvent(week)}>
          {t.economy.event.later}
        </button>
      </div>
    </dialog>
  );
}
