"use client";

import { Rich } from "@/components/text/Rich";
import { CurrentAims } from "@/components/aims/AimsSection";
import { Facts } from "@/components/ui/Facts";
import { summarizeRealm } from "@/core/selectors";
import { formatNumber, t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";
import { PanelHeading } from "./PanelHeading";
import { RulerDetails } from "./RulerDetails";

/** Informations générales de l'empire, affichées quand rien n'est sélectionné. */
export function ThronePanel() {
  // La vue Dynastie montre déjà la fiche du souverain.
  const showRuler = useGameUi().view !== "dynasty";
  const { world } = useWorld();
  const { campaign } = useCampaign();
  const summary = summarizeRealm(world.settlements, campaign);
  return (
    <>
      <PanelHeading title={t.info.throne} subtitle={showRuler ? t.dynasty.ruler.current : t.dynasty.house(campaign.dynasty.house)} />
      {showRuler && <RulerDetails />}
      <CurrentAims />
      <section className="panel-section">
        <h3>{t.info.realm}</h3>
        <Facts
          items={[
            { label: t.info.totalPopulation, value: formatNumber(summary.population) },
            { label: t.info.imperialProvinces, value: summary.provinces },
            { label: t.info.totalSettlements, value: summary.settlements },
          ]}
        />
      </section>
      <p className="note"><Rich text={t.info.hint} /></p>
    </>
  );
}
