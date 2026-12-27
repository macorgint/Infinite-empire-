"use client";

import { Icon } from "@/components/ui/Icon";
import { isWaiting } from "@/core/campaign";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

/** Rappel de la question mise de côté : le temps attend sa réponse. */
export function StageQuestion() {
  const { campaign } = useCampaign();
  const { postponeEvent } = useGameUi();
  if (!isWaiting(campaign)) return null;
  const { economy, dynasty } = campaign;
  const { week: text } = t.economy;
  // Une seule question à la fois : l'événement, la succession, la décision, l'affaire d'État, puis le récit.
  const question = economy.event ? text.answer : dynasty.succession ? text.succeed : dynasty.decision ? text.decide : campaign.realm.event ? text.counsel : text.story;
  return <button type="button" className="end-week stage-question" onClick={() => postponeEvent(null)}><Icon name="chronicle" size={20} />{question}</button>;
}
