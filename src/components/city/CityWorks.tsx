"use client";

import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { memsesId, structuresOf } from "@/core/cities";
import type { CityId } from "@/core/types";
import { t } from "@/i18n";
import { cityViewTexts as text } from "@/i18n/cityViewTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { optionName, plotsOf } from "./options";

/** Chantiers en cours, visibles depuis toutes les rubriques de la ville. */
export function CityWorks({ cityId }: { cityId: CityId }) {
  const { campaign } = useCampaign();
  const { crews } = plotsOf(campaign, cityId);
  const ends = new Map([...campaign.cities.works.filter((work) => work.cityId === cityId), ...(cityId === memsesId(campaign) ? campaign.capital.buildings : [])].flatMap(({ id, project }) => (project ? [[id, project] as const] : [])));
  const rising = structuresOf(campaign, cityId).filter(({ id }) => ends.has(id));
  const { expansion } = campaign.capital;
  const enlarging = cityId === memsesId(campaign) ? expansion : null;
  return (
    <div className="city-works" data-busy={rising.length > 0 || enlarging !== null}>
      <p><Icon name="works" size={18} />{text.overview.crews(crews.free, crews.total)}</p>
      {rising.length === 0 && !enlarging ? null : (
        <ul>
          {rising.map(({ id, type }) => { const project = ends.get(id)!; return <li key={id}><Meter label={`${optionName(type)} ${project.targetLevel}`} value={campaign.day - project.startDay} max={Math.max(1, project.endDay - project.startDay)} display={text.build.time(Math.max(0, project.endDay - campaign.day))} tone="gold" /></li>; })}
          {enlarging && <li><Meter label={t.capital.growth} value={campaign.day - enlarging.startDay} max={Math.max(1, enlarging.endDay - enlarging.startDay)} display={text.build.time(Math.max(0, enlarging.endDay - campaign.day))} tone="gold" /></li>}
        </ul>
      )}
    </div>
  );
}
