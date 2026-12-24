"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { GuideStep } from "@/core/types";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

const STEPS: readonly GuideStep[] = ["resources", "buildings", "needs", "treasury", "market", "cycle"];

/** Conseils de début de partie : un seul à la fois, chacun mène à l'écran dont il parle. */
export function GuideTip() {
  const { campaign, markGuide, stopGuide } = useCampaign();
  const { openCapital, openEconomy, showForecast } = useGameUi();
  // Une fois l'écran ouvert, le conseil se replie pour le laisser voir.
  const [shown, setShown] = useState<GuideStep | null>(null);
  const { seen, hidden } = campaign.economy.guide;
  const step = STEPS.find((id) => !seen.includes(id));
  if (hidden || !step || campaign.economy.event) return null;

  const show: Record<GuideStep, () => void> = {
    resources: () => openEconomy("overview"),
    buildings: () => openCapital("build"),
    needs: () => openEconomy("population"),
    treasury: () => openEconomy("treasury"),
    market: () => openEconomy("market"),
    cycle: () => showForecast(true),
  };
  const { guide } = t.economy;
  const { title, text, show: label } = guide.steps[step];
  const position = STEPS.indexOf(step) + 1;
  return (
    <aside className="guide" data-shown={shown === step} aria-label={guide.label}>
      <header>
        <div>
          <span>{guide.step(position, STEPS.length)}</span>
          <h2>{title}</h2>
        </div>
        <button type="button" className="round-button" aria-label={guide.stop} onClick={stopGuide}>
          <Icon name="close" size={18} />
        </button>
      </header>
      <p>{text}</p>
      <footer>
        <button type="button" className="text-button" onClick={() => {
            setShown(step);
            show[step]();
          }}>
          {label}
        </button>
        <button type="button" className="action" onClick={() => markGuide(step)}>
          {position === STEPS.length ? guide.done : guide.next}
        </button>
      </footer>
    </aside>
  );
}
