"use client";

import { Rich } from "@/components/text/Rich";
import { Facts, type Fact } from "@/components/ui/Facts";
import { Meter } from "@/components/ui/Meter";
import { isKnownDeposit, surveyedLands } from "@/core/exploration";
import type { NaturalBarrier, Province } from "@/core/types";
import type { WorldIndex } from "@/core/world";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { useWorld } from "@/state/WorldProvider";

/** Terres, minerais et position stratégique : communs au panneau et à la fiche complète. */
export function ProvinceRatings({ province }: { province: Province }) {
  const { index } = useWorld();
  const { campaign } = useCampaign();
  const surveyed = surveyedLands(campaign);
  const known = province.minerals.filter(({ id }) => isKnownDeposit(campaign, surveyed, { kind: id, provinceId: province.id }));
  return (
    <>
      <section className="panel-section ratings">
        <h3>{t.info.land}</h3>
        <Meter label={t.info.fertility} value={province.fertility} max={100} tone="gold" />
        <Meter label={t.info.water} value={province.water.availability} max={100} />
        <Facts items={[{ label: t.info.waterSource, value: t.waterSources[province.water.source].name }]} />
      </section>

      <section className="panel-section ratings">
        <h3>{t.info.minerals}</h3>
        {known.length === 0 && <p className="note"><Rich text={t.info.noMinerals} /></p>}
        {known.map(({ id, richness }) => (
          <Meter key={id} label={t.minerals[id]} value={richness} max={100} tone="gold" />
        ))}
        {!surveyed.has(province.id) && <p className="note"><Rich text={t.atlas.hiddenMinerals} /></p>}
      </section>

      <section className="panel-section ratings">
        <h3>{t.info.strategy}</h3>
        {province.strategicTraits.length > 0 && (
          <ul className="tags">
            {province.strategicTraits.map((trait) => (
              <li key={trait}><Rich text={t.strategicTraits[trait]} /></li>
            ))}
          </ul>
        )}
        <Meter label={t.info.strategicValue} value={province.strategicValue} max={100} tone="carnelian" />
        <Meter label={t.info.potential} value={province.developmentPotential} max={100} />
        <Facts items={barrierFacts(province, index)} />
      </section>
    </>
  );
}

function barrierFacts(province: Province, index: WorldIndex): Fact[] {
  const kinds: readonly NaturalBarrier[] = ["mountains", "canyon"];
  const lines = kinds.flatMap((kind) => {
    const names = province.neighbors
      .filter(({ barrier }) => barrier === kind)
      .flatMap(({ id }) => index.province(id)?.name ?? []);
    return names.length > 0 ? [t.info.towards(t.barriers[kind], names.join(", "))] : [];
  });
  return [{ label: t.info.barriers, value: lines.length > 0 ? lines.join(". ") : t.info.noBarriers }];
}
