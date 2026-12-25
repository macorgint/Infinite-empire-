"use client";

import { isWaiting } from "@/core/campaign";
import type { DynastyGuideStep, GuideStep, ViewId } from "@/core/types";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { GRAND_STEPS, GrandGuide } from "./GrandGuide";
import { Tip } from "./Tip";

const STEPS: readonly GuideStep[] = ["resources", "buildings", "needs", "treasury", "market", "cycle"];
const DYNASTY_STEPS: readonly DynastyGuideStep[] = ["ruler", "attributes", "traits", "heirs", "succession", "court", "decisions"];

/** Écran où chaque conseil d'État a sa place. */
const REALM_STEPS: readonly (readonly [keyof typeof t.realm.guide, ViewId])[] = [["lands", "provinces"], ["war", "war"], ["government", "government"]];

/** Conseils de début de partie : l'économie, puis la grande stratégie. La dynastie et l'État s'expliquent sur leurs écrans. */
export function GuideTip() {
  const { campaign, markGuide, stopGuide, markDynastyGuide, stopDynastyGuide, markRealmGuide, stopRealmGuide } = useCampaign();
  const { view, openCapital, openEconomy, openDynasty, navigate, showForecast } = useGameUi();
  const { economy, dynasty, realm } = campaign;
  if (isWaiting(campaign)) return null;

  const step = economy.guide.hidden ? undefined : STEPS.find((id) => !economy.guide.seen.includes(id));
  const royalStep = dynasty.guide.hidden ? undefined : DYNASTY_STEPS.find((id) => !dynasty.guide.seen.includes(id));
  const { guide } = t.economy;

  // Un conseil d'État n'apparaît que sur son écran.
  const stateSteps = realm.guide.hidden ? [] : REALM_STEPS.filter(([id]) => !realm.guide.seen.includes(id));
  const stateStep = stateSteps.find(([, screen]) => screen === view);
  if (stateStep) {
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

  if (royalStep && view === "dynasty") {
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
  if (!step) {
    // La grande stratégie vient après l'économie, une leçon à la fois.
    const lesson = realm.guide.hidden ? undefined : GRAND_STEPS.find((id) => !realm.guide.seen.includes(id));
    return lesson ? <GrandGuide key={lesson} step={lesson} /> : null;
  }
  if (view === "dynasty") return null;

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
