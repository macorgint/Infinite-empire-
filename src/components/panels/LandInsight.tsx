"use client";

import { Rich } from "@/components/text/Rich";
import { Banner, KingdomLink } from "@/components/realm/parts";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { coverageIn } from "@/core/intelligence";
import { landOf } from "@/core/realm";
import { influenceMap } from "@/core/statecraft";
import type { ProvinceId } from "@/core/types";
import { kingdomName } from "@/i18n/describeRealm";
import { intelligenceTexts } from "@/i18n/intelligenceTexts";
import { statecraftTexts } from "@/i18n/statecraftTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

const { influence: text } = statecraftTexts;

/** Ce que le plan ouvert dit de cette province : qui y pèse, ou ce que l'on en sait. */
export function LandInsight({ landId }: { landId: ProvinceId }) {
  const { campaign } = useCampaign();
  const { mapMode, openDiplomacy } = useGameUi();
  const { realm, intelligence } = campaign;
  if (mapMode === "influence") {
    const view = influenceMap(campaign).get(landId);
    return (
      <section className="panel-section insight">
        <h3>{text.title}</h3>
        {!view || view.shares.length === 0 ? <p className="note"><Rich text={text.none} /></p> : <ul>{view.shares.map(({ id, share }) => <li key={id}><Banner id={id} /><Meter label={kingdomName(realm, id)} value={share} max={100} display={text.share(share)} tone={id === realm.playerId ? "gold" : "turquoise"} /></li>)}</ul>}
        {view?.contested && <p className="warning"><Icon name="alert" size={17} />{text.contested}. {text.contestedNote}</p>}
        {view?.vulnerable && <p><strong>{text.vulnerable}.</strong> {text.vulnerableNote}</p>}
        <p className="note"><Rich text={text.note} /></p>
      </section>
    );
  }
  if (mapMode !== "intelligence") return null;
  const { ownerId } = landOf(realm, landId);
  const plots = intelligence.plots.filter((plot) => plot.known && plot.landId === landId);
  const isForeign = ownerId !== null && ownerId !== realm.playerId;
  return (
    <section className="panel-section insight">
      <h3>{intelligenceTexts.title}</h3>
      {isForeign && <Meter label={intelligenceTexts.coverage} value={coverageIn(campaign, ownerId)} max={100} />}
      {plots.map(({ id, by, kind, end }) => <p key={id} className="warning"><Icon name="covert" size={17} /><span><KingdomLink id={by} /> {intelligenceTexts.missions[kind].name}. {intelligenceTexts.plotEnds(Math.max(0, end - campaign.day))}</span></p>)}
      {!isForeign && plots.length === 0 && <p className="note"><Rich text={intelligenceTexts.noPlots} /></p>}
      <button type="button" className="text-button" onClick={() => openDiplomacy("spies")}>{intelligenceTexts.plan}</button>
    </section>
  );
}
