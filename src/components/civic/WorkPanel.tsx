"use client";

import { Rich } from "@/components/text/Rich";
import { LandContext } from "@/components/panels/LandContext";
import { PanelHeading } from "@/components/panels/PanelHeading";
import { Order, Reasons } from "@/components/realm/parts";
import { GoodSign } from "@/components/trade/GoodGlyph";
import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { OUTDATED, hasReachedAge } from "@/core/ages";
import { cityById, isField, isPlant } from "@/core/cities";
import { SCALE_IDS, SUMMAT_RECIPE, SCALES, planPlants, summRoom, summatRoom, viewField, type PlantView } from "@/core/summat";
import { heldOf } from "@/core/trade";
import type { Work } from "@/core/types";
import { SUMM_COLORS } from "@/game/map/civicPlan";
import { formatNumber, formatTenth, t } from "@/i18n";
import { ageTexts } from "@/i18n/ageTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { WorkArt } from "./Art";
import { useRefusal } from "./useRefusal";
import { WorkCard, describeWorkGains } from "./workParts";

const words = t.living.cities;
const text = t.living.summat;
const percent = (share: number) => `${Math.round(share * 100)}${t.percent}`;

/** Un ouvrage posé sur sa case : champ, ferme, puits ou usine. */
export function WorkPanel({ work }: { work: Work }) {
  const { campaign } = useCampaign();
  const { select, openCity } = useGameUi();
  const { type, cityId, landId, level } = work;
  const isOwn = campaign.realm.lands[landId]?.ownerId === campaign.realm.playerId;
  const city = cityById(campaign, cityId)?.name ?? campaign.atlas.sites[cityId]?.name ?? "";
  const dated = OUTDATED[type];
  const isMonument = campaign.ages.monuments.some(({ ref }) => ref === work.id);
  const plant = isOwn && isPlant(type) ? planPlants(campaign).find((view) => view.work.id === work.id) : undefined;
  return (
    <>
      <PanelHeading title={words.works[type].name} subtitle={isField(type) ? `${text.field.eyebrow}, ${city}` : isPlant(type) ? `${text.plant.eyebrow}, ${city}` : city} />
      <WorkArt type={type} isBuilding={level === 0} />
      <p className="lead"><Rich text={words.works[type].text} /></p>
      {isMonument && <p className="historic-mark"><Icon name="ages" size={18} />{ageTexts.historic}</p>}
      {isOwn && dated && hasReachedAge(campaign, dated.from) && <p className="note"><Rich text={ageTexts.obsoleteHelp(words.works[dated.by].name)} /></p>}
      {isOwn && level > 0 && isField(type) && <Field work={work} />}
      {plant && <Plant view={plant} />}
      {!isField(type) && !isPlant(type) && level > 0 && <><ul className="effects">{describeWorkGains(type, level).map((gain) => <li key={gain}><Rich text={gain} /></li>)}</ul>{isOwn && <Soil work={work} />}</>}
      {isOwn && <WorkCard work={work} isBrief />}
      <LandContext landId={landId} />
      <div className="actions">
        <button type="button" className="action" onClick={() => (isOwn ? openCity(cityId) : select({ kind: "settlement", id: cityId }))}><Icon name="capital" size={20} />{city}</button>
        <button type="button" className="action" onClick={() => select({ kind: "province", id: landId })}><Icon name="provinces" size={20} />{t.info.viewProvince}</button>
      </div>
    </>
  );
}

const Soil = ({ work }: { work: Work }) => (work.type === "agriculturalEstate" ? <Meter label={text.field.soil} value={Math.round(work.soil)} max={100} tone={work.soil < 35 ? "carnelian" : "gold"} /> : null);

function Field({ work }: { work: Work }) {
  const { campaign } = useCampaign();
  const { ground, harvest, best, staffing, water, bonus } = viewField(campaign, work);
  return (
    <>
      <section className="panel-section">
        <Facts
          items={[
            { label: text.field.harvest, value: <span className="yields"><GoodSign id="summ" size={24} /><b><Rich text={formatTenth(harvest)} plain /></b></span> },
            { label: text.field.best, value: formatTenth(best) },
            { label: text.field.ground, value: <span className="site-verdict"><i style={{ background: SUMM_COLORS[ground.rating] }} />{text.ratings[ground.rating]}</span> },
            { label: text.field.bonus, value: `+${Math.round(bonus)}${t.percent}` },
            { label: text.field.stored, value: `${formatTenth(heldOf(campaign, "summ"))} / ${summRoom(campaign)}` },
          ]}
        />
        <Meter label={text.field.soil} value={Math.round(work.soil)} max={100} tone={work.soil < 35 ? "carnelian" : "gold"} />
        <Meter label={text.field.staffing} value={Math.round(staffing * 100)} max={100} display={percent(staffing)} tone={staffing < 0.5 ? "carnelian" : "turquoise"} />
        <Meter label={text.field.water} value={Math.round(water * 100)} max={100} display={percent(water)} tone={water < 0.8 ? "carnelian" : "turquoise"} />
        {work.soil < 35 && <p className="warning"><Icon name="alert" size={18} />{text.field.tired}</p>}
        <p className="note"><Rich text={text.field.noSummat} /></p>
      </section>
      <details className="disclosure"><summary>{text.field.why}</summary><Reasons items={ground.factors.map(({ id, points }) => ({ id, label: text.factors[id], points }))} /></details>
    </>
  );
}

/** Summ et cristal, puis Summat : la recette telle que l'usine l'applique, avec ce qu'il y a en réserve. */
export function Recipe({ rows }: { rows?: { summ: number; crystals: number; summat: number } }) {
  const { campaign } = useCampaign();
  const { summ, crystals, summat } = rows ?? SUMMAT_RECIPE;
  return (
    <div className="recipe" role="img" aria-label={text.batch(summ, crystals, formatTenth(summat))}>
      <span data-good="summ"><GoodSign id="summ" size={44} /><b><Rich text={formatTenth(summ)} plain /></b><small>{text.summ}</small></span>
      <i>+</i>
      <span data-good="crystals"><GoodSign id="crystals" size={44} /><b><Rich text={formatTenth(crystals)} plain /></b><small>{text.crystals}</small></span>
      <i className="recipe-works"><Icon name="works" size={30} /><small>{text.facility}</small></i>
      <span data-good="summat"><GoodSign id="summat" size={44} /><b><Rich text={formatTenth(summat)} plain /></b><small>{text.summat}</small></span>
      {rows === undefined && <em>{text.plant.available}{t.colon}{formatTenth(heldOf(campaign, "summ"))} {text.summ}, {formatTenth(campaign.stocks.crystals)} {text.crystals.toLowerCase()}</em>}
    </div>
  );
}

function Plant({ view }: { view: PlantView }) {
  const { campaign, act } = useCampaign();
  const refusal = useRefusal();
  const { work, scale, status, capacity, batches, needs, uses, output, bonus, days, staffing } = view;
  const isWell = status === "working";
  return (
    <>
      <p className={isWell ? "plant-status" : "warning"} data-status={status}><Icon name={isWell ? "check" : "alert"} size={18} /><span><strong>{text.statuses[status].name}.</strong> {text.statuses[status].text}</span></p>
      <Recipe rows={{ ...SUMMAT_RECIPE, summat: SUMMAT_RECIPE.summat * (1 + bonus / 100) }} />
      <section className="panel-section">
        <table className="supply">
          <thead><tr><th scope="col" /><th scope="col">{text.plant.available}</th><th scope="col">{text.plant.needs}</th><th scope="col">{text.plant.uses}</th></tr></thead>
          <tbody>
            <tr data-short={heldOf(campaign, "summ") < needs.summ}><th scope="row"><GoodSign id="summ" size={22} />{text.summ}</th><td>{formatTenth(heldOf(campaign, "summ"))}</td><td>{formatTenth(needs.summ)}</td><td>{formatTenth(uses.summ)}</td></tr>
            <tr data-short={campaign.stocks.crystals < needs.crystals}><th scope="row"><GoodSign id="crystals" size={22} />{text.crystals}</th><td>{formatTenth(campaign.stocks.crystals)}</td><td>{formatTenth(needs.crystals)}</td><td>{formatTenth(uses.crystals)}</td></tr>
          </tbody>
        </table>
        <Facts
          items={[
            { label: text.plant.output, value: <span className="yields"><GoodSign id="summat" size={24} /><b><Rich text={formatTenth(output)} plain /></b></span> },
            { label: text.plant.capacity, value: text.plant.batches(`${formatTenth(batches)} / ${formatTenth(capacity)}`) },
            { label: text.plant.time, value: text.plant.days(days) },
            { label: text.plant.cost, value: formatNumber(uses.gold) },
            { label: text.plant.bonus, value: `+${Math.round(bonus)}${t.percent}` },
            { label: text.plant.storage, value: `${formatTenth(heldOf(campaign, "summat"))} / ${summatRoom(campaign)}` },
          ]}
        />
        <Meter label={text.plant.staffing} value={Math.round(staffing * 100)} max={100} display={percent(staffing)} tone={staffing < 0.5 ? "carnelian" : "turquoise"} />
      </section>
      <section className="panel-section">
        <h3>{text.plant.scale}</h3>
        <div className="scale-list">
          {SCALE_IDS.map((id) => (
            <div key={id} data-current={id === scale}>
              <strong>{text.scales[id].name}</strong><span>{text.scales[id].text} {formatNumber(SCALES[id].cost)} {t.resources.gold.name}.</span>
              {id !== scale && <Order label={text.scales[id].name} refusal={refusal({ kind: "scaleWork", id: work.id, scale: id })} onOrder={() => act({ kind: "scaleWork", id: work.id, scale: id })} />}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
