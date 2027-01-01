"use client";

import { Rich } from "@/components/text/Rich";
import { ConfirmButton } from "@/components/dynasty/ConfirmButton";
import { Order, Price } from "@/components/realm/parts";
import { GoodSign } from "@/components/trade/GoodGlyph";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { SYNERGIES, checkUpgrade, checkWorkOrder, reportCity, tilesFor, workCost, workDays, workDefinition } from "@/core/cities";
import type { CityId, PeopleId, ResourceId, Work, WorkCategory, WorkEffectId, WorkId } from "@/core/types";
import { formatNumber, formatPace, formatSigned, formatTenth, t } from "@/i18n";
import { list } from "@/i18n/capitalTexts";
import { describeWork } from "@/i18n/describeCivic";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

const text = t.living.cities;
const { city: words } = text;
const ICONS: Readonly<Record<Exclude<WorkCategory, "summ" | "summat">, IconName>> = {
  residential: "home", commercial: "trade", industrial: "works", agricultural: "food", water: "water", military: "military", scientific: "technology", religious: "influence", administrative: "government",
};
export const WorkSign = ({ category, size = 26 }: { category: WorkCategory; size?: number }) => <span className="work-sign" data-category={category}>{category === "summ" || category === "summat" ? <GoodSign id={category} size={size} /> : <Icon name={ICONS[category]} size={size} />}</span>;

const PLAIN: readonly WorkEffectId[] = ["housing", "caravans"];
/** Ce que donne un ouvrage, en mots, par niveau. */
export function describeWorkGains(type: WorkId, level = 1): readonly string[] {
  const { yields, effects } = workDefinition(type);
  return [
    ...(Object.entries(yields) as [ResourceId, number][]).map(([id, amount]) => `${t.resources[id].name} ${amount < 1 ? `+${formatTenth(amount * level)}` : formatSigned(amount * level)}`),
    ...(Object.entries(effects) as [WorkEffectId, number][]).map(([id, amount]) => text.effects[id](PLAIN.includes(id) ? formatNumber(amount * level) : formatPace(amount * level))),
  ];
}
const jobsText = (type: WorkId) => list.format((Object.entries(workDefinition(type).jobs) as [PeopleId, number][]).map(([id, count]) => `${formatNumber(count)} ${text.people[id].toLowerCase()}`));
const friendsOf = (type: WorkId) => SYNERGIES.filter(({ a }) => a === type).map(({ b }) => text.works[b].name);

/** Un ouvrage bâti : ce qu'il fait vraiment, et ce qu'on peut en faire. */
export function WorkCard({ work, isBrief = false }: { work: Work; isBrief?: boolean }) {
  const { campaign, act } = useCampaign();
  const { showOnMap } = useGameUi();
  const { id, type, level, project, cityId, tile, paused } = work;
  const { category, max } = workDefinition(type);
  const output = reportCity(campaign, cityId).outputs.find((other) => other.work.id === id);
  const { playerId } = campaign.realm;
  const refusal = checkUpgrade(campaign, id);
  return (
    <article className="work-card" data-paused={paused}>
      <header><WorkSign category={category} /><div><h4>{text.works[type].name}</h4><p>{level > 0 ? words.level(level) : words.project(project ? project.endDay - campaign.day : 0)}{output && output.synergy > 0 && <> <b><Rich text={words.boost(output.synergy)} plain /></b></>}</p></div></header>
      {!isBrief && level > 0 && <ul className="effects">{describeWorkGains(type, level).map((gain) => <li key={gain}><Rich text={gain} /></li>)}</ul>}
      {output && <Meter label={words.staffing} value={Math.round(output.staffing * 100)} max={100} display={`${Math.round(output.staffing * 100)}${t.percent}`} tone={output.staffing < 0.5 ? "carnelian" : "turquoise"} />}
      {project && <Meter label={words.project(project.endDay - campaign.day)} value={campaign.day - project.startDay} max={project.endDay - project.startDay} display={null} tone="gold" />}
      <footer>
        {!project && level < max && <><Price cost={workCost(campaign, playerId, playerId, type, level + 1)} /><Order label={words.upgrade(level + 1)} fullLabel={`${text.works[type].name}${t.colon}${words.upgrade(level + 1)}`} refusal={refusal && describeWork(refusal)} onOrder={() => act({ kind: "upgradeWork", id })} /></>}
        <div className="work-orders">
          {tile !== null && !isBrief && <button type="button" className="text-button" onClick={() => showOnMap({ kind: "work", id })}>{t.info.showOnMap}</button>}
          {level > 0 && <button type="button" className="text-button" onClick={() => act({ kind: "pauseWork", id })}>{paused ? words.resume : words.pause}</button>}
          <ConfirmButton label={words.remove} warning={words.removeWarning} confirm={words.confirmRemove} keep={words.keep} onConfirm={() => act({ kind: "removeWork", id })} />
        </div>
      </footer>
    </article>
  );
}

/** Un ouvrage que la ville peut bâtir : sa fonction, son prix et ce qui l'empêche encore. */
export function WorkOffer({ cityId, type }: { cityId: CityId; type: WorkId }) {
  const { campaign, act } = useCampaign();
  const { site } = useGameUi();
  const { category, place, water, upkeep } = workDefinition(type);
  const { playerId } = campaign.realm;
  const tiles = place === "tile" ? tilesFor(campaign, cityId, type) : [];
  const refusal = checkWorkOrder(campaign, cityId, type, tiles[0] ?? null);
  const friends = friendsOf(type);
  const isGroundless = refusal?.reason === "tileNeeded";
  return (
    <article className="work-card" data-offer="true">
      <header><WorkSign category={category} /><div><h4>{text.works[type].name}</h4><p><Rich text={text.works[type].text} /></p></div></header>
      <ul className="effects">
        {describeWorkGains(type).map((gain) => <li key={gain}><Rich text={gain} /></li>)}
        {friends.length > 0 && <li><Rich text={words.pairs(list.format(friends))} /></li>}
        {jobsText(type) && <li data-kind="upkeep"><Rich text={words.needsJobs(jobsText(type))} /></li>}
        {(water > 0 || upkeep > 0) && <li data-kind="upkeep"><Rich text={[upkeep > 0 ? text.roads.perWeek(formatNumber(upkeep)) : null, water > 0 ? t.capital.waterUse(formatNumber(water)) : null].filter(Boolean).join(", ")} /></li>}
      </ul>
      <footer>
        <Price cost={workCost(campaign, playerId, playerId, type, 1)} />
        <span className="note">{text.roads.ready(workDays(type, 1)).replace(/^\w/, (first) => first.toUpperCase())}{place === "tile" && tiles.length > 0 && `. ${words.tilesLeft(tiles.length)}`}</span>
        <Order
          label={place === "tile" ? words.placeOnMap : words.build} fullLabel={`${place === "tile" ? words.placeOnMap : words.build}${t.colon}${text.works[type].name}`}
          refusal={refusal && (isGroundless ? (category === "summ" ? text.city.refusals.summGround : text.city.refusals.tileGround) : describeWork(refusal))}
          onOrder={() => { if (place === "tile") { if (tiles.length > 0) site({ purpose: "work", cityId, work: type, tile: null }); } else act({ kind: "buildWork", cityId, type, tile: null }); }}
        />
      </footer>
    </article>
  );
}
