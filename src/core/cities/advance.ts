import { DAYS_PER_WEEK, weekOf } from "@/core/calendar";
import { note } from "@/core/journal";
import type { Campaign } from "@/core/types";
import { tileId } from "@/core/world/hex";
import { finishWorks } from "./building";
import { advanceForeignCities } from "./foreign";
import { advanceCity, moveBetweenCities, moveWithCapital } from "./population";
import { advanceCapitalPeople } from "./labour";
import { advanceSoil } from "./soil";
import { ownerOfCity, stageOf } from "./state";

/** Un jour : les chantiers finis entrent en service, les nouvelles villes ouvrent leurs portes. */
export function advanceCitiesDay(campaign: Campaign): Campaign {
  let next = finishWorks(campaign);
  for (const city of campaign.cities.list) {
    if (city.ready !== campaign.day || city.origin !== "founded" || ownerOfCity(next, city) !== next.realm.playerId) continue;
    next = note(next, "citySettled", { weight: 2, tone: "good", params: { city: city.name }, link: { to: "tile", id: tileId(city.tile) } });
  }
  return next;
}

/** Une semaine : les habitants, le sol, puis les chantiers des autres royaumes. */
export function advanceCitiesWeek(campaign: Campaign): Campaign {
  const peopled = advanceCapitalPeople(campaign);
  if (campaign.cities.list.length === 0 && campaign.cities.works.length === 0) return advanceForeignCities(peopled);
  const week = weekOf(campaign.day);
  const { playerId } = campaign.realm;
  let next = peopled;
  for (const city of campaign.cities.list) {
    if (city.ready > campaign.day) continue;
    const before = stageOf(next, city);
    next = advanceCity(next, city, week);
    const isOwn = ownerOfCity(next, city) === playerId;
    if (!isOwn) continue;
    const now = next.cities.list.find(({ id }) => id === city.id)!;
    const after = stageOf(next, now);
    const link = { to: "tile", id: tileId(city.tile) } as const;
    if (after > before) next = note(next, "cityGrown", { weight: 3, tone: "good", params: { city: city.name, stage: after }, link, key: `stage-${city.id}-${after}`, quiet: 40 * DAYS_PER_WEEK });
    if (now.satisfaction < 32) next = note(next, "cityTroubled", { weight: 2, tone: "bad", params: { city: city.name }, link, key: `trouble-${city.id}` });
  }
  return advanceForeignCities(moveWithCapital(moveBetweenCities(advanceSoil(next), playerId)));
}
