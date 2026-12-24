"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { isWaiting } from "@/core/campaign";
import type { DynastyGuideStep, GuideStep, RealmGuideStep, ViewId } from "@/core/types";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

const STEPS: readonly GuideStep[] = ["resources", "buildings", "needs", "treasury", "market", "cycle"];
const DYNASTY_STEPS: readonly DynastyGuideStep[] = ["ruler", "attributes", "traits", "heirs", "succession", "court", "decisions"];

/** Écran où chaque conseil d'État a sa place. */
const REALM_STEPS: readonly (readonly [RealmGuideStep, ViewId])[] = [["lands", "provinces"], ["diplomacy", "diplomacy"], ["armies", "military"], ["war", "war"], ["government", "government"]];

/** Conseils de début de partie : l'économie d'abord, puis la dynastie et l'État dès que le joueur les ouvre ou que quelques semaines ont passé. */
export function GuideTip() {
  const { campaign, markGuide, stopGuide, markDynastyGuide, stopDynastyGuide, markRealmGuide, stopRealmGuide } = useCampaign();
  const { view, openCapital, openEconomy, openDynasty, navigate, showForecast } = useGameUi();
  const { economy, dynasty, realm, day } = campaign;
  if (isWaiting(campaign)) return null;

  const step = economy.guide.hidden ? undefined : STEPS.find((id) => !economy.guide.seen.includes(id));
  const royalStep = dynasty.guide.hidden ? undefined : DYNASTY_STEPS.find((id) => !dynasty.guide.seen.includes(id));
  const { guide } = t.economy;

  // Un conseil d'État apparaît sur son écran, ou à son tour une fois les autres lus.
  const stateSteps = realm.guide.hidden ? [] : REALM_STEPS.filter(([id]) => !realm.guide.seen.includes(id));
  const stateStep = stateSteps.find(([, screen]) => screen === view) ?? (!step && !royalStep && day > 0 ? stateSteps[0] : undefined);
  if (stateStep && view !== "dynasty") {
    const [id, screen] = stateStep;
    const { title, text, show } = t.realm.guide[id];
    const position = REALM_STEPS.findIndex(([other]) => other === id) + 1;
    return (
      <Tip
        key={id} title={title} text={text} show={show} label={guide.label} progress={guide.step(position, REALM_STEPS.length)} isLast={stateSteps.length === 1}
        onShow={() => navigate(screen)} onNext={() => markRealmGuide(id)} onStop={stopRealmGuide}
      />
    );
  }

  if (royalStep && (view === "dynasty" || (!step && day > 0))) {
    const position = DYNASTY_STEPS.indexOf(royalStep) + 1;
    const { guide: royal } = t.dynasty;
    const show: Record<DynastyGuideStep, () => void> = {
      ruler: () => openDynasty("ruler"),
      attributes: () => openDynasty("ruler"),
      traits: () => openDynasty("ruler"),
      heirs: () => openDynasty("family"),
      succession: () => openDynasty("succession"),
      court: () => openDynasty("court"),
      decisions: () => openDynasty("chronicle"),
    };
    return (
      <Tip
        key={royalStep} {...royal.steps[royalStep]} label={royal.label} progress={royal.step(position, DYNASTY_STEPS.length)} isLast={position === DYNASTY_STEPS.length}
        onShow={show[royalStep]} onNext={() => markDynastyGuide(royalStep)} onStop={stopDynastyGuide}
      />
    );
  }
  if (!step || view === "dynasty") return null;

  const show: Record<GuideStep, () => void> = {
    resources: () => openEconomy("overview"),
    buildings: () => openCapital("build"),
    needs: () => openEconomy("population"),
    treasury: () => openEconomy("treasury"),
    market: () => openEconomy("market"),
    cycle: () => showForecast(true),
  };
  const position = STEPS.indexOf(step) + 1;
  return (
    <Tip
      key={step} {...guide.steps[step]} label={guide.label} progress={guide.step(position, STEPS.length)} isLast={position === STEPS.length}
      onShow={show[step]} onNext={() => markGuide(step)} onStop={stopGuide}
    />
  );
}

interface TipProps {
  label: string;
  progress: string;
  title: string;
  text: string;
  show: string;
  isLast: boolean;
  onShow: () => void;
  onNext: () => void;
  onStop: () => void;
}

/** Un conseil à la fois. Une fois l'écran ouvert, il se replie pour le laisser voir. */
function Tip({ label, progress, title, text, show, isLast, onShow, onNext, onStop }: TipProps) {
  const [shown, setShown] = useState(false);
  const { guide } = t.economy;
  return (
    <aside className="guide" data-shown={shown} aria-label={label}>
      <header>
        <div>
          <span>{progress}</span>
          <h2>{title}</h2>
        </div>
        <button type="button" className="round-button" aria-label={guide.stop} onClick={onStop}>
          <Icon name="close" size={18} />
        </button>
      </header>
      <p>{text}</p>
      <footer>
        <button type="button" className="text-button" onClick={() => {
            setShown(true);
            onShow();
          }}>
          {show}
        </button>
        <button type="button" className="action" onClick={onNext}>
          {isLast ? guide.done : guide.next}
        </button>
      </footer>
    </aside>
  );
}
