import { describe, expect, it } from "vitest";
import { startCampaign } from "@/core/campaign/start";
import { planWeek } from "@/core/economy";
import type { Campaign, WorkId } from "@/core/types";
import { generateWorld } from "@/core/world";
import { advanceCapitalPeople, advanceCity, cityVitals, ennoblement, homesIn, lodgingOf, memsesId, peopleOf, PEOPLE, setFocus, staffPlan } from ".";

const start = startCampaign(generateWorld("nephar-people"));
const memses = memsesId(start);
let serial = 0;
/** Ajoute un ouvrage achevé, sans passer par le chantier. */
const withWork = (campaign: Campaign, cityId: string, type: WorkId, level = 1): Campaign => ({
  ...campaign, cities: { ...campaign.cities, works: [...campaign.cities.works, { id: `test-${++serial}`, type, cityId, tile: null, landId: campaign.cities.list.find(({ id }) => id === cityId)?.landId ?? campaign.capital.provinceId, level, project: null, soil: 100, scale: null, paused: false }] },
});
const city = start.cities.list[0]!;
const patch = (campaign: Campaign, change: Partial<typeof city>): Campaign => ({ ...campaign, cities: { ...campaign.cities, list: campaign.cities.list.map((one) => (one.id === city.id ? { ...one, ...change } : one)) } });
const cityNow = (campaign: Campaign) => campaign.cities.list.find(({ id }) => id === city.id)!;

describe("la population de Memses", () => {
  it("s'explique par quatre mouvements qui donnent exactement le total", () => {
    for (const population of [6_000, 9_000, 13_900, 15_000]) {
      const { before, after, vitals } = planWeek({ ...start, capital: { ...start.capital, population } }).population;
      expect(vitals!.births - vitals!.deaths + vitals!.arrivals - vitals!.departures).toBe(after - before);
      expect(Object.values(vitals!).every((count) => count >= 0)).toBe(true);
    }
  });
  it("perd davantage de monde quand la faim dure, et en sauve avec la médecine", () => {
    const hungry = { ...start, stocks: { ...start.stocks, food: 0 }, capital: { ...start.capital, buildings: start.capital.buildings.filter(({ type }) => type !== "estate") }, economy: { ...start.economy, streaks: { ...start.economy.streaks, food: 6 } } };
    const calm = planWeek(start).population.vitals!;
    const famine = planWeek(hungry).population.vitals!;
    expect(famine.deaths).toBeGreaterThan(calm.deaths);
    expect(famine.departures).toBeGreaterThan(calm.departures);
    expect(planWeek({ ...start, capital: { ...start.capital, boons: { health: 20 } } }).population.vitals!.deaths).toBeLessThan(calm.deaths);
  });
});

describe("les logements", () => {
  it("logent chaque habitant une seule fois", () => {
    const { homes, homeless, standard } = lodgingOf(start, memses);
    const people = PEOPLE.reduce((sum, id) => sum + start.workforce.capital[id], 0);
    expect(homes.reduce((sum, { used }) => sum + used, 0) + homeless).toBeCloseTo(people, -1);
    expect(standard).toBeGreaterThan(0);
  });
  it("n'ouvrent les résidences nobles qu'à la noblesse", () => {
    const manor = withWork(start, city.id, "nobleResidence");
    const before = lodgingOf(start, city.id);
    const after = lodgingOf(manor, city.id);
    expect(after.capacity).toBe(before.capacity + 250);
    expect(after.open - before.open).toBeLessThanOrEqual(cityNow(start).people.nobles);
  });
  it("rendent la vie meilleure quand ils conviennent aux métiers", () => {
    const people = { ...cityNow(start).people, scholars: 400 };
    const dorms = patch(withWork(start, city.id, "workerHousing", 2), { people, homes: 0 });
    const quarter = patch(withWork(withWork(start, city.id, "workerHousing", 1), city.id, "scholarsQuarter", 1), { people, homes: 0 });
    expect(lodgingOf(dorms, city.id).cramped.scholars).toBeGreaterThan(0);
    expect(lodgingOf(quarter, city.id).cramped.scholars ?? 0).toBe(0);
  });
});

describe("la noblesse", () => {
  const live = (campaign: Campaign, weeks: number) => { let next = campaign; for (let week = 0; week < weeks; week++) next = advanceCity(next, cityNow(next), week); return cityNow(next).people.nobles; };
  it("ne naît jamais des logements ordinaires, même quand des postes l'attendent", () => {
    const none = patch(start, { people: { ...cityNow(start).people, nobles: 0 } });
    expect(live(withWork(withWork(none, city.id, "workerHousing", 3), city.id, "residentialComplex", 2), 30)).toBe(0);
  });
  it("s'installe peu à peu dans une résidence noble, sans la dépasser", () => {
    const none = withWork(patch(start, { people: { ...cityNow(start).people, nobles: 0 } }), city.id, "nobleResidence");
    const soon = live(none, 4);
    expect(soon).toBeGreaterThan(0);
    expect(soon).toBeLessThan(120);
    expect(live(none, 60)).toBeLessThanOrEqual(homesIn(none, city.id).noble);
    expect(ennoblement(none, city.id).factors.reduce((sum, { points }) => sum + points, 0)).toBeGreaterThan(0);
  });
  it("ne se décrète pas : l'encourager comme un métier ne change rien", () => {
    expect(setFocus(start, memses, "nobles")).toBe(start);
    const next = advanceCapitalPeople(start);
    expect(next.workforce.capital.nobles).toBeLessThanOrEqual(homesIn(start, memses).noble);
    expect(PEOPLE.reduce((sum, id) => sum + next.workforce.capital[id], 0)).toBeCloseTo(start.capital.population, -1);
    expect(staffPlan(next, memses).labour.nobles).toBeGreaterThan(0);
  });
});

describe("les autres villes", () => {
  it("appliquent exactement ce que l'écran annonce", () => {
    const vitals = cityVitals(start, cityNow(start));
    const next = cityNow(advanceCity(start, cityNow(start), 1));
    expect(peopleOf(next) - peopleOf(cityNow(start))).toBe(vitals.births - vitals.deaths + vitals.arrivals - vitals.departures);
    expect(next.moved).toBe(vitals.arrivals - vitals.departures);
  });
  it("se vident quand on y vit mal et ne grandissent pas sans toit", () => {
    const sad = patch(start, { satisfaction: 12 });
    expect(cityVitals(sad, cityNow(sad)).departures).toBeGreaterThan(cityVitals(start, cityNow(start)).departures);
    const full = patch(start, { homes: Math.round(peopleOf(cityNow(start)) * 0.9) });
    const { births, deaths, arrivals, departures } = cityVitals(full, cityNow(full));
    expect(arrivals).toBe(0);
    expect(births - deaths - departures).toBeLessThanOrEqual(0);
  });
});
