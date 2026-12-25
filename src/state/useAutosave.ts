import { useEffect, useRef } from "react";
import { DAYS_PER_WEEK } from "@/core/calendar";
import type { Campaign } from "@/core/types";
import { saveCampaign } from "@/services/campaignStorage";

/** Une sauvegarde suffit après ce délai quand seuls des jours passent. */
const SAVE_EVERY = 5_000;

/**
 * Sauvegarde la partie : aussitôt après un ordre, une pause ou la fin d'une semaine, sinon toutes les
 * quelques secondes, et toujours avant que la page ne se ferme.
 */
export function useAutosave(campaign: Campaign, onFailure: () => void): void {
  const latest = useRef(campaign);
  const saved = useRef<Campaign | null>(null);
  const savedAt = useRef(0);
  const failed = useRef(false);

  useEffect(() => {
    const previous = latest.current;
    latest.current = campaign;
    const isQuietDay = saved.current !== null && campaign.day !== previous.day && campaign.day % DAYS_PER_WEEK !== 0;
    if (isQuietDay && Date.now() - savedAt.current < SAVE_EVERY) return;
    saved.current = campaign;
    savedAt.current = Date.now();
    if (saveCampaign(campaign) || failed.current) return;
    failed.current = true;
    onFailure();
  }, [campaign, onFailure]);

  useEffect(() => {
    const flush = () => {
      if (saved.current === latest.current) return;
      saved.current = latest.current;
      saveCampaign(latest.current);
    };
    const flushWhenHidden = () => document.visibilityState === "hidden" && flush();
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flushWhenHidden);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flushWhenHidden);
    };
  }, []);
}
