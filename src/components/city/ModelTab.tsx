"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { DISTRICTS, developmentOf, networksOf, structuresOf, type NetworkId } from "@/core/cities";
import type { CityId, DistrictId, WorkCategory } from "@/core/types";
import { cityTexts } from "@/i18n/cityTexts";
import { cityViewTexts } from "@/i18n/cityViewTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { WorkSign } from "@/components/civic/workParts";
import { OptionSheet } from "./ConstructionTab";
import { BuildingThumb } from "./BuildingThumb";
import { CityModel } from "./CityModel";
import { optionName, optionsOf, viewOption, viewOrder, type OptionType } from "./options";

const text = cityViewTexts.model;
const SIGNS: Readonly<Record<DistrictId, WorkCategory>> = { residential: "residential", commercial: "commercial", industrial: "industrial", agricultural: "agricultural", military: "military", research: "scientific", royal: "administrative", religious: "religious" };
const FIRST: Readonly<Record<DistrictId, OptionType>> = { residential: "workerHousing", commercial: "merchantGuild", industrial: "artisanQuarter", agricultural: "agriculturalEstate", military: "barracks", research: "university", royal: "governmentAcademy", religious: "ceremonialPlaza" };

/** La maquette vivante de la ville, avec ses quartiers, ses réseaux et la fiche de ce que l'on désigne. */
export function ModelTab({ cityId }: { cityId: CityId }) {
  const { campaign } = useCampaign();
  const { openCity } = useGameUi();
  const [selected, setSelected] = useState<string | null>(null);
  const [district, setDistrict] = useState<DistrictId | null>(null);
  const structures = structuresOf(campaign, cityId);
  const networks = networksOf(campaign, cityId);
  const { stage, score, next } = developmentOf(campaign, cityId);
  const names = new Map(structures.map(({ id, type, level }) => [id, `${optionName(type)}, ${cityTexts.city.level(level)}`]));
  const chosen = structures.find(({ id }) => id === selected);
  const option = chosen && optionsOf(campaign, cityId).find(({ type }) => type === chosen.type);
  const shown = structures.filter((one) => district === null || one.district === district);
  return (
    <div className="model-layout">
      <div className="model-stage">
        <CityModel cityId={cityId} selected={selected} district={district} onSelect={(id) => { setSelected(id); if (id) setDistrict(null); }} nameOf={(id) => names.get(id) ?? ""} />
        <div className="model-caption"><p><strong>{cityViewTexts.stages[stage].name}.</strong> {cityViewTexts.stages[stage].text}</p><Meter label={cityViewTexts.overview.development} value={score} max={next ?? 100} display={`${score} / ${next ?? 100}`} tone="gold" /></div>
        <p className="note"><Rich text={text.hint} /></p>
      </div>
      <div className="model-side">
        {chosen && option ? (
          <>
            <button type="button" className="text-button" onClick={() => setSelected(null)}><Icon name="back" size={16} /> {text.all}</button>
            <OptionSheet key={chosen.id} cityId={cityId} view={viewOption(campaign, cityId, option)} order={viewOrder(campaign, cityId, option)} onPick={(type) => openCity(cityId, "build", type)} />
          </>
        ) : (
          <>
            <section>
              <h3>{text.districts}</h3>
              <ul className="district-list">
                {DISTRICTS.map((id) => { const own = structures.filter((one) => one.district === id); const levels = own.reduce((sum, { level }) => sum + level, 0); return (
                  <li key={id}><button type="button" aria-pressed={district === id} data-empty={own.length === 0} onClick={() => setDistrict(district === id ? null : id)}><WorkSign category={SIGNS[id]} size={18} /><span>{cityViewTexts.districts[id]}</span><small><Rich text={own.length === 0 ? text.empty : text.levels(levels)} plain /></small></button></li>
                ); })}
              </ul>
              {district && <button type="button" className="action" onClick={() => openCity(cityId, "build", FIRST[district])}><Icon name="plus" size={18} />{text.add}</button>}
            </section>
            <section>
              <h3>{text.buildings}</h3>
              {shown.length === 0 ? <p className="note"><Rich text={text.empty} /></p> : <ul className="structure-list">{shown.map(({ id, type, level, rising }) => <li key={id}><button type="button" onClick={() => setSelected(id)}><BuildingThumb type={type} size={40} level={level} /><span><Rich text={optionName(type)} plain /></span><small>{level > 0 ? cityTexts.city.level(level) : text.progress}{rising !== null && level > 0 && " ↑"}</small></button></li>)}</ul>}
            </section>
            <section>
              <h3>{text.networks}</h3>
              <dl className="lines">{(Object.keys(networks) as NetworkId[]).map((id) => <div key={id}><dt>{cityViewTexts.networks[id]}</dt><dd><Rich text={networks[id] > 0 ? text.networkLevel(networks[id]) : text.networkNone} /></dd></div>)}</dl>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
