import { useEffect, useRef, useState, type Dispatch } from "react";
import { isWaiting } from "@/core/campaign";
import type { Campaign } from "@/core/types";
import { createGameClock, type GameClock } from "@/services/gameClock";
import type { CampaignAction } from "./campaignReducer";

const isPageHidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";

/** Relie l'unique horloge à la partie. Un onglet caché ou une question sans réponse arrête le temps. */
export function useGameClock(campaign: Campaign, dispatch: Dispatch<CampaignAction>): void {
  const day = useRef(campaign.day);
  const engine = useRef<GameClock | null>(null);
  const [hidden, setHidden] = useState(isPageHidden);

  useEffect(() => {
    day.current = campaign.day;
  }, [campaign.day]);

  useEffect(() => {
    const clock = createGameClock((count) => {
      for (let passed = 0; passed < count; passed++) dispatch({ type: "day", day: day.current + passed });
    });
    engine.current = clock;
    const watch = () => setHidden(isPageHidden());
    document.addEventListener("visibilitychange", watch);
    return () => {
      clock.stop();
      engine.current = null;
      document.removeEventListener("visibilitychange", watch);
    };
  }, [dispatch]);

  const { clock } = campaign;
  const halted = hidden || isWaiting(campaign);
  useEffect(() => engine.current?.set(halted ? null : clock), [clock, halted]);
}
