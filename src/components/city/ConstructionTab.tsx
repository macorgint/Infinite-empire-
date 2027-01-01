"use client";

import { Rich } from "@/components/text/Rich";
import { useEffect, useMemo, useRef, useState } from "react";
import { LevelPreview } from "@/components/capital/LevelPreview";
import { WorkSign } from "@/components/civic/workParts";
import { ConfirmButton } from "@/components/dynasty/ConfirmButton";
import { Order, Price } from "@/components/realm/parts";
import { DiagnosisList } from "@/components/help/DiagnosisCard";
import { diagnoseWork } from "@/core/advisor";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { COMFORT, HOMES_OF, WORK_CATEGORIES, lodgingOf, workDefinition } from "@/core/cities";
import type { BuildingType, CityId, WorkCategory, WorkId } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { cityTexts } from "@/i18n/cityTexts";
import { cityViewTexts } from "@/i18n/cityViewTexts";
import { peopleTexts } from "@/i18n/peopleTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { BuildingThumb } from "./BuildingThumb";
import { MissingPeople } from "./MissingPeople";
import { optionsOf, plotsOf, postsText, staffOf, viewOption, viewOrder, viewUpgrade, type Need, type OptionType, type OptionView, type OrderView } from "./options";

const text = cityViewTexts.build;
type Filter = "all" | "ready" | "built";
const FILTERS: readonly Filter[] = ["all", "ready", "built"];

/** Le menu de construction, le même dans chaque ville : catégories, liste, puis la fiche du bâtiment choisi. */
export function ConstructionTab({ cityId, wanted }: { cityId: CityId; wanted: OptionType | null }) {
  const { campaign } = useCampaign();
  const options = useMemo(() => optionsOf(campaign, cityId).map((option) => ({ option, view: viewOption(campaign, cityId, option), order: viewOrder(campaign, cityId, option) })), [campaign, cityId]);
  const [category, setCategory] = useState<WorkCategory | null>(options.find(({ option }) => option.type === wanted)?.option.category ?? null);
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<OptionType | null>(wanted);
  const detail = useRef<HTMLDivElement>(null);
  const plots = plotsOf(campaign, cityId);
  const categories = WORK_CATEGORIES.filter((id) => options.some(({ option }) => option.category === id));
  const shown = options.filter(({ option, view, order }) => (category === null || option.category === category) && (filter === "all" || (filter === "ready" ? order.isReady : view.built.length > 0)));
  const current = options.find(({ option }) => option.type === selected) ?? null;

  // Sur un petit écran la fiche est sous la liste : un choix l'amène sous les yeux.
  const choose = (type: OptionType) => { setSelected(type); requestAnimationFrame(() => detail.current?.scrollIntoView({ block: "nearest", behavior: "smooth" })); };
  useEffect(() => { if (wanted) detail.current?.scrollIntoView({ block: "nearest" }); }, [wanted]);
  return (
    <div className="stack">
      <ul className="plot-counts" aria-label={text.plots}>
        {plots.crown && <li><Rich text={text.crownPlots(plots.crown.used, plots.crown.total)} /></li>}
        <li><Rich text={text.cityPlots(plots.city.used, plots.city.total)} /></li><li><Rich text={text.lands(plots.lands.used, plots.lands.total)} /></li>
      </ul>
      <div className="build-filters">
        <div className="filters" role="group" aria-label={text.categories}>
          <button type="button" aria-pressed={category === null} onClick={() => setCategory(null)}>{text.all}</button>
          {categories.map((id) => <button key={id} type="button" aria-pressed={category === id} onClick={() => setCategory(id)}><WorkSign category={id} size={16} />{cityTexts.categories[id]}</button>)}
        </div>
        <label className="pick"><span>{text.filter}</span><select value={filter} onChange={(event) => setFilter(event.target.value as Filter)}>{FILTERS.map((id) => <option key={id} value={id}>{text.filters[id]}</option>)}</select></label>
      </div>
      <div className="build-layout">
        <div className="build-list">
          {shown.length === 0 && <p className="note"><Rich text={text.noResult} /></p>}
          {categories.filter((id) => shown.some(({ option }) => option.category === id)).map((id) => (
            <section key={id}>
              <h4>{cityTexts.categories[id]}</h4>
              <ul>
                {shown.filter(({ option }) => option.category === id).map(({ option, view, order }) => {
                  const levels = view.built.filter(({ level }) => level > 0);
                  const rising = view.built.some((one) => one.rising !== null);
                  return (
                    <li key={option.type}>
                      <button type="button" aria-pressed={selected === option.type} onClick={() => choose(option.type)}>
                        <BuildingThumb type={option.type} size={48} />
                        <span><strong><Rich text={view.name} plain /></strong><small><Rich text={levels.length > 0 ? levels.map(({ level }) => cityTexts.city.level(level)).join(", ") : view.text} plain /></small></span>
                        <i data-state={rising ? "rising" : order.isReady ? "ready" : levels.length > 0 ? "built" : "blocked"} title={rising ? cityViewTexts.overview.works : order.isReady ? text.readyNow : text.blocked}><Icon name={rising ? "works" : order.isReady ? "plus" : levels.length > 0 ? "check" : "lock"} size={16} /></i>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
        <div ref={detail} className="build-detail">
          {current ? <OptionSheet key={current.option.type} cityId={cityId} view={current.view} order={current.order} onPick={choose} /> : <p className="note build-empty"><Icon name="works" size={28} />{text.choose}</p>}
        </div>
      </div>
    </div>
  );
}

/** Fiche d'un bâtiment : son rôle, ce qui existe déjà, ce qu'un exemplaire de plus demande. */
export function OptionSheet({ cityId, view, order, onPick }: { cityId: CityId; view: OptionView; order: OrderView; onPick: (type: OptionType) => void }) {
  const { construct, act } = useCampaign();
  const { site } = useGameUi();
  const { option, name, built, running, jobs, trains, place, max } = view;
  const lines = [
    ...view.gains, ...(Object.keys(trains).length > 0 ? [text.trains(postsText(trains))] : []),
  ];
  const costs = [...(Object.keys(jobs).length > 0 ? [text.jobs(postsText(jobs))] : []), ...(running.upkeep > 0 ? [text.upkeep(formatNumber(running.upkeep))] : []), ...(running.water > 0 ? [text.water(formatNumber(running.water))] : [])];
  const build = () => {
    if (option.source === "building") construct(option.type as BuildingType);
    else if (place === "tile") { if (order.isReady) site({ purpose: "work", cityId, work: option.type as WorkId, tile: null }); }
    else act({ kind: "buildWork", cityId, type: option.type as WorkId, tile: null });
  };
  const canAdd = !(view.isUnique && built.length > 0);
  return (
    <article className="option-sheet">
      <header><BuildingThumb type={option.type} size={112} level={Math.max(1, ...built.map(({ level }) => level))} /><div><h3><Rich text={name} plain /></h3><p><Rich text={view.text} /></p><p className="note">{text.place[place]}. {view.isUnique && `${text.unique}.`}</p></div></header>
      <section><h4>{text.gives}</h4><ul className="effects">{lines.map((line) => <li key={line}><Rich text={line} /></li>)}{costs.map((line) => <li key={line} data-kind="upkeep"><Rich text={line} /></li>)}</ul></section>
      {option.source === "work" && <HomeFacts cityId={cityId} type={option.type as WorkId} />}
      {built.length > 0 && <section><h4>{text.inCity}</h4><ul className="built-list">{built.map((one) => <BuiltRow key={one.id} cityId={cityId} view={view} one={one} max={max} onPick={onPick} />)}</ul></section>}
      {canAdd && (
        <section>
          <h4>{text.requirements}</h4>
          <Needs needs={order.needs} cityId={cityId} onPick={onPick} />
          {order.shortage && <MissingPeople cityId={cityId} missing={order.shortage} onPick={onPick} />}
          <div className="option-order">
            <Price cost={order.cost} /><span className="note"><Icon name="hourglass" size={16} /> {text.time(order.days)}</span>
            <Order label={place === "tile" ? text.choosePlace : text.build} fullLabel={`${place === "tile" ? text.choosePlace : text.build}${t.colon}${name}`} refusal={order.refusal} onOrder={build} />
          </div>
          {option.source === "building" && <LevelPreview type={option.type as BuildingType} buildingId={null} />}
        </section>
      )}
    </article>
  );
}

/** Un logement dit sa classe, qui peut y vivre, et ce qu'il en reste dans la ville. */
function HomeFacts({ cityId, type }: { cityId: CityId; type: WorkId }) {
  const { campaign } = useCampaign();
  const id = HOMES_OF[type];
  if (!id) return null;
  const { sheet, homes } = peopleTexts;
  const { capacity, used, free } = lodgingOf(campaign, cityId).homes.find((home) => home.id === id)!;
  return (
    <section className="home-facts" data-class={id}>
      <h4><Rich text={sheet.title} plain /></h4>
      <dl className="lines">
        <div><dt>{sheet.class}</dt><dd><Rich text={homes[id].name} /></dd></div>
        <div><dt>{sheet.eligible}</dt><dd><Rich text={homes[id].eligible} /></dd></div>
        <div><dt>{peopleTexts.places}</dt><dd><Rich text={sheet.capacity(formatNumber(workDefinition(type).effects.housing ?? 0))} /></dd></div>
        <div><dt>{peopleTexts.standard}</dt><dd><Rich text={sheet.comfort(COMFORT[id])} /></dd></div>
      </dl>
      <p className="note">{capacity > 0 && `${sheet.city(formatNumber(used), formatNumber(capacity))}. ${sheet.spare(formatNumber(free))}. `}{id === "noble" ? sheet.closed : sheet.letOut}</p>
    </section>
  );
}

/** Conditions, remplies ou non, avec le chemin vers ce qui manque. */
export function Needs({ needs, cityId, onPick }: { needs: readonly Need[]; cityId: CityId; onPick: (type: OptionType) => void }) {
  const { openTech, openCity, openCapital, openEconomy, openProvince, showOnMap } = useGameUi();
  const follow = (need: Need) => {
    const { help } = need;
    switch (help?.to) {
      case "technology": return openTech(help.id);
      case "workforce": return openCity(cityId, "work");
      case "plot": return openCity(cityId, "model");
      case "people": return openCity(cityId, "people");
      case "works": return openCity(cityId, "overview");
      case "expand": return openCapital("overview");
      case "province": return openProvince(help.id);
      case "ground": return showOnMap({ kind: "settlement", id: cityId });
      case "option": return onPick(help.type);
      case "resources": return openEconomy("overview");
    }
  };
  return (
    <ul className="needs">
      {needs.map((need) => (
        <li key={need.id} data-met={need.met}>
          <Icon name={need.met ? "check" : "lock"} size={17} /><span>{need.label}<span className="visually-hidden">: {need.met ? text.met : text.unmet}</span>{!need.met && need.hint && <small><Rich text={need.hint} /></small>}</span>
          {!need.met && need.help && <button type="button" className="text-button" onClick={() => follow(need)}>{text.help[need.help.to === "option" ? "after" : need.help.to]}</button>}
        </li>
      ))}
    </ul>
  );
}

function BuiltRow({ cityId, view, one, max, onPick }: { cityId: CityId; view: OptionView; one: OptionView["built"][number]; max: number; onPick: (type: OptionType) => void }) {
  const { campaign, upgrade, act } = useCampaign();
  const { showOnMap } = useGameUi();
  const [open, setOpen] = useState(view.built.length === 1);
  const { option } = view;
  const next = viewUpgrade(campaign, cityId, option, one.id);
  const staff = staffOf(campaign, cityId, one.id);
  const isWork = option.source === "work";
  const raise = () => (isWork ? act({ kind: "upgradeWork", id: one.id }) : upgrade(one.id, option.type as BuildingType));
  return (
    <li>
      <div className="built-head">
        <strong><Rich text={one.level > 0 ? text.level(one.level, max) : text.buildingNow(one.rising?.days ?? 0)} plain /></strong>
        {staff && one.level > 0 && !one.paused && <span data-low={staff.rate < 0.6}>{text.works(Math.round(staff.rate * 100))}</span>}
        {next && <button type="button" className="text-button" aria-expanded={open} onClick={() => setOpen(!open)}>{text.upgrade(next.level)}</button>}
      </div>
      {one.rising && <Meter label={one.level > 0 ? text.raisingNow(one.rising.level, one.rising.days) : text.buildingNow(one.rising.days)} value={one.rising.done} max={Math.max(1, one.rising.total)} display={one.level > 0 ? "" : null} tone="gold" />}
      {isWork && one.level > 0 && <DiagnosisList items={[diagnoseWork(campaign, cityId, one.id)]} />}
      {!next && !one.rising && one.level >= max && <p className="note"><Rich text={text.highest} /></p>}
      {open && next && (
        <div className="built-raise">
          <Needs needs={next.needs} cityId={cityId} onPick={onPick} />
          {next.shortage && <MissingPeople cityId={cityId} missing={next.shortage} onPick={onPick} />}
          <div className="option-order"><Price cost={next.cost} /><span className="note"><Icon name="hourglass" size={16} /> {text.time(next.days)}</span><Order label={text.upgrade(next.level)} fullLabel={`${view.name}${t.colon}${text.upgrade(next.level)}`} refusal={next.refusal} onOrder={raise} /></div>
          {!isWork && <LevelPreview type={option.type as BuildingType} buildingId={one.id} />}
        </div>
      )}
      {isWork && (
        <div className="work-orders">
          {view.place === "tile" && <button type="button" className="text-button" onClick={() => showOnMap({ kind: "work", id: one.id })}>{t.info.showOnMap}</button>}
          {one.level > 0 && <button type="button" className="text-button" onClick={() => act({ kind: "pauseWork", id: one.id })}>{one.paused ? text.resume : text.pause}</button>}
          <ConfirmButton label={text.remove} warning={cityTexts.city.removeWarning} confirm={cityTexts.city.confirmRemove} keep={cityTexts.city.keep} onConfirm={() => act({ kind: "removeWork", id: one.id })} />
        </div>
      )}
    </li>
  );
}
