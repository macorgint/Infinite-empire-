"use client";

import { Facts } from "@/components/ui/Facts";
import { summarizeRealm } from "@/core/selectors";
import { RULER } from "@/data/mock/dynasty";
import { PROVINCES, SETTLEMENTS } from "@/data/mock/world";
import { formatNumber, t } from "@/i18n";
import { useGameUi } from "@/state/GameUiProvider";
import { PanelHeading } from "./PanelHeading";
import { RulerDetails } from "./RulerDetails";

const REALM = summarizeRealm(PROVINCES, SETTLEMENTS);

/** Informations générales de l'empire, affichées quand rien n'est sélectionné. */
export function ThronePanel() {
  // La vue Dynastie montre déjà la fiche du souverain.
  const showRuler = useGameUi().view !== "dynasty";
  return (
    <>
      <PanelHeading title={t.info.throne} subtitle={showRuler ? t.ruler.current : RULER.dynasty} />
      {showRuler && <RulerDetails ruler={RULER} />}
      <section className="panel-section">
        <h3>{t.info.realm}</h3>
        <Facts
          items={[
            { label: t.info.totalPopulation, value: formatNumber(REALM.population) },
            { label: t.info.imperialProvinces, value: REALM.imperialProvinces },
            { label: t.info.vassalProvinces, value: REALM.vassalProvinces },
            { label: t.info.totalSettlements, value: REALM.settlements },
          ]}
        />
      </section>
      <p className="note">{t.info.hint}</p>
    </>
  );
}
