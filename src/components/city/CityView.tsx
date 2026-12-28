"use client";

import { Rich } from "@/components/text/Rich";
import { ViewSheet } from "@/components/ui/ViewSheet";
import { Icon } from "@/components/ui/Icon";
import { Tabs } from "@/components/ui/Tabs";
import { citiesOf, cityById, developmentOf, isSettled, memsesId, peopleOf } from "@/core/cities";
import type { Campaign, CityId } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { cityViewTexts as text } from "@/i18n/cityViewTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { CAPITAL_TABS, useGameUi } from "@/state/GameUiProvider";
import { CityWorks } from "./CityWorks";
import { ConstructionTab } from "./ConstructionTab";
import { ModelTab } from "./ModelTab";
import { OverviewTab } from "./OverviewTab";
import { PeopleTab } from "./PeopleTab";
import { WorkforceTab } from "./WorkforceTab";

/** Une ville de l'empire, Memses comprise, réduite à ce que son choix demande. */
interface CityEntry { id: CityId; name: string; people: number }
export const cityEntries = (campaign: Campaign): readonly CityEntry[] => [
  { id: memsesId(campaign), name: campaign.atlas.sites[memsesId(campaign)]!.name, people: Math.round(campaign.capital.population) },
  ...citiesOf(campaign, campaign.realm.playerId).map((city) => ({ id: city.id, name: city.name, people: peopleOf(city) })).sort((a, b) => b.people - a.people),
];

/**
 * Toutes les villes se gèrent ici, de la même façon. Memses n'y a rien de particulier, sauf ce que son rang
 * de capitale lui donne : ses bâtiments royaux et son agrandissement.
 */
export function CityView() {
  const { campaign } = useCampaign();
  const { showOnMap, capitalTab, cityId: wanted, wantedBuilding, openCity } = useGameUi();
  const cities = cityEntries(campaign);
  const current = cities.find(({ id }) => id === wanted) ?? cities[0]!;
  const { stage, status } = developmentOf(campaign, current.id);
  const city = cityById(campaign, current.id);
  const settled = !city || isSettled(city, campaign.day);
  return (
    <ViewSheet
      view="capital" heading={text.view}
      action={<button type="button" className="action" onClick={() => showOnMap({ kind: "settlement", id: current.id })}><Icon name="locate" size={20} />{t.info.showOnMap}</button>}
    >
      <div className="city-bar">
        <div className="city-bar-name">
          <h3><Rich text={current.name} plain /></h3>
          <p><span className="status-badge" data-status={status}>{text.statuses[status]}</span> {text.stages[stage].name}</p>
        </div>
        <CityPicker cities={cities} current={current.id} onPick={(id) => openCity(id, capitalTab)} />
        <CityWorks cityId={current.id} />
      </div>
      <Tabs name="capital" label={text.view.sections} tabs={CAPITAL_TABS} labels={text.view.tabs} current={capitalTab} onChange={(tab) => openCity(current.id, tab)}>
        {!settled && capitalTab !== "overview" && capitalTab !== "model" ? <p className="note"><Rich text={t.living.cities.city.rising(city!.ready - campaign.day)} /></p> : (
          <>
            {capitalTab === "overview" && <OverviewTab key={current.id} cityId={current.id} />}
            {capitalTab === "build" && <ConstructionTab key={`${current.id}-${wantedBuilding}`} cityId={current.id} wanted={wantedBuilding} />}
            {capitalTab === "people" && <PeopleTab key={current.id} cityId={current.id} />}
            {capitalTab === "work" && <WorkforceTab key={current.id} cityId={current.id} />}
            {capitalTab === "model" && <ModelTab key={current.id} cityId={current.id} />}
          </>
        )}
      </Tabs>
    </ViewSheet>
  );
}

const MOST_BUTTONS = 5;
/** Quelques villes : des boutons. Beaucoup de villes : une liste, pour ne pas noyer l'écran. */
function CityPicker({ cities, current, onPick }: { cities: readonly CityEntry[]; current: CityId; onPick: (id: CityId) => void }) {
  if (cities.length === 1) return null;
  if (cities.length > MOST_BUTTONS) return (
    <label className="pick city-pick"><span>{text.view.choose} ({cities.length})</span>
      <select value={current} onChange={(event) => onPick(event.target.value)}>{cities.map(({ id, name, people }) => <option key={id} value={id}>{name}, {formatNumber(people)}</option>)}</select>
    </label>
  );
  return (
    <div className="city-tabs" role="group" aria-label={text.view.choose}>
      {cities.map(({ id, name, people }) => <button key={id} type="button" aria-pressed={id === current} onClick={() => onPick(id)}><strong><Rich text={name} plain /></strong><span>{formatNumber(people)}</span></button>)}
    </div>
  );
}
