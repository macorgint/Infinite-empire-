"use client";

import { Rich } from "@/components/text/Rich";
import { Icon } from "@/components/ui/Icon";
import { memsesId, staffPlan } from "@/core/cities";
import type { Campaign, HintId } from "@/core/types";
import { mentorTexts } from "@/i18n/mentorTexts";
import { useCampaign } from "@/state/CampaignProvider";
import type { useGameUi } from "@/state/GameUiProvider";
import { changeSettings } from "@/state/settings";

type Ui = ReturnType<typeof useGameUi>;

/** Ce que l'écran ouvert montre, s'il mérite un mot la première fois. */
export function hintFor(campaign: Campaign, { view, capitalTab, cityId, diplomacyTab, tradeTab, routeDraft, openKingdomId }: Ui): HintId | null {
  if (view === "technology") return "techTree";
  if (view === "capital") {
    if (capitalTab === "model") return "cityModel";
    if (capitalTab === "overview") return null;
    return Object.values(staffPlan(campaign, cityId ?? memsesId(campaign)).short).some((count) => count >= 1) ? "workers" : null;
  }
  if (view === "map") return routeDraft ? "tradeRoute" : null;
  if (view === "trade") return tradeTab === "routes" ? "tradeRoute" : tradeTab === "summat" ? "summat" : null;
  if (view === "diplomacy") return openKingdomId ? null : diplomacyTab === "courts" ? "diplomacy" : diplomacyTab === "blocs" ? "blocs" : diplomacyTab === "summat" ? "summat" : diplomacyTab === "spies" ? "espionage" : null;
  return null;
}

export function HintCard({ id }: { id: HintId }) {
  const { act } = useCampaign();
  const { hint, hints } = mentorTexts;
  const read = () => act({ kind: "hintSeen", id });
  return (
    <aside className="guide" aria-label={hint.label}>
      <header>
        <div><span><Rich text={hint.label} plain /></span><h2><Rich text={hints[id].title} plain /></h2></div>
        <button type="button" className="round-button" aria-label={hint.ok} onClick={read}><Icon name="close" size={18} /></button>
      </header>
      <p><Rich text={hints[id].text} /></p>
      <footer>
        <button type="button" className="text-button" onClick={() => changeSettings({ hints: false })}>{hint.never}</button>
        <button type="button" className="action" onClick={read}>{hint.ok}</button>
      </footer>
    </aside>
  );
}
