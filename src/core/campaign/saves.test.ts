import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { knownLanes } from "@/game/map/routePlan";
import { ME, SEEDS, world, worlds } from "@/core/realm/fixtures";
import { routeStatus } from "@/core/trade";
import type { Campaign, Character } from "@/core/types";
import { advanceWeek, decodeCampaign, encodeCampaign, startCampaign } from ".";
import { playWeek, STRATEGIES } from "./bots";

const read = (name: string): string => gunzipSync(readFileSync(new URL(`./saves/${name}.json.gz`, import.meta.url))).toString("utf8");

/** Toutes les personnes nommées de la partie, à Memses comme à l'étranger. */
const people = ({ dynasty, realm }: Campaign): readonly Character[] => [...Object.values(dynasty.characters), ...Object.values(realm.kingdoms).flatMap(({ ruler, officers }) => [...(ruler ? [ruler] : []), ...officers])];

describe("vraies sauvegardes de la version 9", () => {
  for (const name of ["v9-commercial", "v9-expansionist"]) {
    it(`${name} s'ouvre sans rien perdre, puis continue`, () => {
      const text = read(name);
      const old = JSON.parse(text) as Campaign;
      const { campaign, isEnlarged, isUpgraded, isAwakened } = decodeCampaign(text, world);
      expect([isEnlarged, isUpgraded, isAwakened]).toEqual([true, false, false]);
      for (const key of ["day", "stocks", "capital", "worldSeed", "aims", "journal"] as const) expect(campaign[key]).toEqual(old[key]);
      expect(campaign.dynasty.reigns).toEqual(old.dynasty.reigns);
      const names = { man: "male", woman: "female" } as Record<string, string>;
      // Les anciennes parties notaient « man » et « woman » : le mot change, jamais la personne.
      const told = Object.fromEntries(Object.entries(old.dynasty.characters).map(([id, person]) => [id, { ...person, gender: names[person.gender] ?? person.gender }]));
      expect(campaign.dynasty.characters).toMatchObject(told);
      expect(campaign.research.done).toEqual(old.research.done);
      // Les routes du joueur sont sa progression : elles restent, avec leurs caravanes.
      expect(campaign.trade.routes.map(({ id }) => id)).toEqual(old.trade.routes.map(({ id }) => id));
      for (const route of campaign.trade.routes) expect(routeStatus(campaign, route)).not.toBe("closed");
      const owners = ({ realm }: Campaign) => Object.values(realm.lands).map(({ id, ownerId }) => [id, ownerId]);
      expect(owners(campaign)).toEqual(owners(old));
      expect(Object.values(campaign.realm.armies).map(({ id, troops, landId }) => ({ id, troops, landId }))).toEqual(Object.values(old.realm.armies).map(({ id, troops, landId }) => ({ id, troops, landId })));
      for (const { gender } of people(campaign)) expect(["male", "female"]).toContain(gender);
      // Les seules routes étrangères sont celles des accords de commerce que cette partie avait déjà signés.
      for (const { id, from, to, opened } of campaign.realm.lanes) {
        expect(old.realm.treaties.find((treaty) => `lane-${treaty.id}` === id)).toMatchObject({ kind: "trade", parties: [from, to], start: opened });
      }
      expect(decodeCampaign(encodeCampaign(campaign), world)).toMatchObject({ campaign: { day: campaign.day, realm: campaign.realm, trade: campaign.trade }, isEnlarged: false });
      let next = campaign;
      for (let week = 0; week < 6; week++) next = advanceWeek(next).campaign;
      expect(decodeCampaign(encodeCampaign(next), world).campaign.realm).toEqual(next.realm);
    });
  }
});

describe("premier jour d'une partie", () => {
  it.each(SEEDS)("n'a aucune route de commerce, à Memses ni ailleurs (%s)", (seed) => {
    const campaign = startCampaign(worlds.get(seed)!);
    expect(campaign.trade.routes).toEqual([]);
    expect(campaign.trade.proposals).toEqual([]);
    expect(campaign.realm.lanes).toEqual([]);
    expect(campaign.economy.routes).toEqual([]);
    expect(knownLanes(campaign)).toEqual([]);
  });

  it("chaque personne a un sexe que la sauvegarde rend tel quel", () => {
    const campaign = startCampaign(world);
    const genders = (value: Campaign) => people(value).map(({ id, gender }) => [id, gender]);
    expect(new Set(people(campaign).map(({ gender }) => gender))).toEqual(new Set(["male", "female"]));
    expect(genders(decodeCampaign(encodeCampaign(campaign), world).campaign)).toEqual(genders(campaign));
    const broken = JSON.parse(encodeCampaign(campaign)) as { dynasty: { characters: Record<string, { gender?: string }> } };
    delete Object.values(broken.dynasty.characters)[0]!.gender;
    expect(() => decodeCampaign(JSON.stringify(broken), world)).toThrow();
  });

  it("les routes étrangères naissent plus tard, d'un accord et d'un motif connu", () => {
    let campaign = startCampaign(world);
    for (let week = 0; week < 60; week++) {
      campaign = playWeek(campaign, STRATEGIES[4]!, "home").campaign;
      if (week < 6) expect(campaign.realm.lanes).toEqual([]);
    }
    expect(campaign.trade.routes).toEqual([]);
    expect(campaign.realm.lanes.length).toBeGreaterThan(0);
    for (const { from, to, reason, opened } of campaign.realm.lanes) {
      expect([from, to]).not.toContain(ME);
      expect(["surplus", "shortage", "ambition", "friendship"]).toContain(reason);
      expect(opened).toBeGreaterThanOrEqual(6);
    }
    // Aucune cour n'a agi sans raison.
    const decisions = Object.values(campaign.realm.kingdoms).flatMap((kingdom) => kingdom.decisions);
    expect(decisions.length).toBeGreaterThan(10);
    for (const { reason, kind } of decisions) expect([reason, kind].every(Boolean)).toBe(true);
  });
});
