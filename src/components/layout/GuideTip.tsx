"use client";

import { HintCard, hintFor } from "@/components/mentor/HintCard";
import { LessonGuide } from "@/components/mentor/LessonGuide";
import { isWaiting } from "@/core/campaign";
import { LESSON_IDS, nextLesson } from "@/core/mentor/state";
import type { DynastyGuideStep, ViewId } from "@/core/types";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useSettings } from "@/state/settings";
import { GRAND_STEPS, GrandGuide } from "./GrandGuide";
import { Tip } from "./Tip";

const DYNASTY_STEPS: readonly DynastyGuideStep[] = ["ruler", "attributes", "traits", "heirs", "succession", "court", "decisions"];

/** Écran où chaque conseil d'État a sa place. */
const REALM_STEPS: readonly (readonly [keyof typeof t.realm.guide, ViewId])[] = [["lands", "provinces"], ["war", "war"], ["government", "government"]];

/**
 * Une seule aide à la fois, du plus proche au plus lointain : ce que l'écran ouvert demande de savoir, la leçon
 * en cours, puis la grande stratégie. Le joueur peut toujours passer, fermer ou couper les rappels.
 */
export function GuideTip() {
  const { campaign } = useCampaign();
  const ui = useGameUi();
  const { hints } = useSettings();
  const { mentor, realm } = campaign;
  if (!mentor.welcomed || isWaiting(campaign)) return null;

  const wanted = hints ? hintFor(campaign, ui) : null;
  const hint = wanted && !mentor.hints.includes(wanted) ? <HintCard key={wanted} id={wanted} /> : null;
  const lesson = mentor.active ? nextLesson(campaign) : null;
  if (lesson) return <LessonGuide key={lesson} id={lesson} instead={hint} />;
  if (hint) return hint;
  const isScreenGuided = hints && (ui.view === "dynasty" || REALM_STEPS.some(([, screen]) => screen === ui.view));
  if (isScreenGuided) return <ScreenGuide />;
  // La suite s'adresse à qui a fini les bases, ou l'avait déjà commencée.
  const hasBegun = mentor.done.length >= LESSON_IDS.length || GRAND_STEPS.some((id) => realm.guide.seen.includes(id));
  const step = realm.guide.hidden || !hasBegun ? undefined : GRAND_STEPS.find((id) => !realm.guide.seen.includes(id));
  return step ? <GrandGuide key={step} step={step} /> : null;
}

/** Conseils propres à la dynastie, aux provinces, à la guerre et au gouvernement. */
function ScreenGuide() {
  const { campaign, markDynastyGuide, stopDynastyGuide, markRealmGuide, stopRealmGuide } = useCampaign();
  const { view, openDynasty, navigate } = useGameUi();
  const { dynasty, realm } = campaign;
  const { guide } = t.economy;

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

  const royalStep = dynasty.guide.hidden ? undefined : DYNASTY_STEPS.find((id) => !dynasty.guide.seen.includes(id));
  if (!royalStep || view !== "dynasty") return null;
  const position = DYNASTY_STEPS.indexOf(royalStep) + 1;
  const { guide: royal } = t.dynasty;
  const tabs = { ruler: "ruler", attributes: "ruler", traits: "ruler", heirs: "family", succession: "succession", court: "court", decisions: "chronicle" } as const;
  return (
    <Tip
      key={royalStep} {...royal.steps[royalStep]} label={royal.label} progress={royal.step(position, DYNASTY_STEPS.length)} isLast={position === DYNASTY_STEPS.length}
      onShow={() => openDynasty(tabs[royalStep])} onNext={() => markDynastyGuide(royalStep)} onStop={stopDynastyGuide}
    />
  );
}
