import { afterEach, describe, expect, it } from "vitest";
import { startCampaign } from "@/core/campaign";
import { LIVING_PLAYERS, liveWeek } from "@/core/campaign/livingBots";
import { checkFounding, citiesOf, foundCity, memsesId } from "@/core/cities";
import { wealthy, world } from "@/core/realm/fixtures";
import { setLanguage } from "@/i18n/language";
import { optionsOf, viewOption, viewOrder, viewUpgrade } from "./options";

let campaign = startCampaign(world);
for (let week = 0; week < 110; week++) campaign = liveWeek(campaign, LIVING_PLAYERS[3]!).campaign;
// Une ville fondée hier suit les mêmes règles que Memses.
campaign = wealthy(campaign);
const tile = campaign.atlas.provinces.findIndex((id, at) => id !== null && checkFounding(campaign, campaign.realm.playerId, at) === null);
const founded = foundCity(campaign, campaign.realm.playerId, tile);
if (!founded.ok) throw new Error("ville refusée");
campaign = { ...founded.campaign, day: founded.campaign.day + 200 };
const cities = [memsesId(campaign), ...citiesOf(campaign, campaign.realm.playerId).map(({ id }) => id)];
afterEach(() => setLanguage("en"));

describe("un seul menu de construction", () => {
  it("offre les mêmes ouvrages partout ; Memses n'ajoute que ses bâtiments royaux", () => {
    expect(cities.length).toBeGreaterThan(1);
    const works = (id: string) => optionsOf(campaign, id).filter(({ source }) => source === "work").map(({ type }) => type);
    for (const id of cities.slice(1)) {
      expect(works(id)).toEqual(works(cities[1]!));
      expect(optionsOf(campaign, id).some(({ source }) => source === "building")).toBe(false);
      for (const type of works(cities[0]!)) expect(works(id)).toContain(type);
    }
  });

  it("n'annonce jamais un refus sans condition manquante, et dit toujours comment en sortir", () => {
    for (const language of ["en", "fr"] as const) {
      setLanguage(language);
      let refused = 0;
      for (const day of [campaign, startCampaign(world)]) for (const id of day === campaign ? cities : [memsesId(day)]) for (const option of optionsOf(day, id)) {
        const upgrades = viewOption(day, id, option).built.flatMap((one) => viewUpgrade(day, id, option, one.id) ?? []);
        for (const { needs, isReady, refusal } of [viewOrder(day, id, option), ...upgrades]) {
          const missing = needs.filter(({ met }) => !met);
          if (!isReady) { refused += 1; expect(missing.length, `${id} ${option.type} ${refusal}`).toBeGreaterThan(0); }
          for (const need of missing) expect(need.id === "single" || need.help !== null || need.hint !== undefined, `${option.type} ${need.id}`).toBe(true);
        }
      }
      expect(refused).toBeGreaterThan(10);
    }
  });
});
