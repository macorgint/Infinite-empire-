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
  // Une seule question à la fois : l'événement, puis la succession, puis la décision, puis l'affaire d'État.
  const question = economy.event ? text.answer : dynasty.succession ? text.succeed : dynasty.decision ? text.decide : text.counsel;
  return <button type="button" className="end-week stage-question" onClick={() => postponeEvent(null)}><Icon name="chronicle" size={20} />{question}</button>;
}
