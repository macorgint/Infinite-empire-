import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { ME, SEEDS, world, worlds } from "@/core/realm/fixtures";
import { peopleOf } from "@/core/cities";
import { routeStatus } from "@/core/trade";
import { renameCapital } from "@/core/world/capital";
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
      const old = JSON.parse(renameCapital(text)) as Campaign;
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

describe("vraies sauvegardes des versions 10 et 11", () => {
  for (const name of ["v10-commercial", "v10-scientific", "v11-commercial", "v11-expansionist"]) {
    it(`${name} garde tout, reçoit ses métiers et continue`, () => {
      const text = read(name);
      const old = JSON.parse(renameCapital(text)) as Campaign;
      const { campaign, isModernised } = decodeCampaign(text, world);
      expect(isModernised).toBe(true);
      for (const key of ["day", "stocks", "capital", "worldSeed", "journal"] as const) expect(campaign[key]).toEqual(old[key]);
      expect(campaign.research.done).toEqual(old.research.done);
      // Personne ne disparaît ; deux maisons nouvelles arrivent avec les leurs.
      expect(Object.keys(campaign.dynasty.characters)).toEqual(expect.arrayContaining(Object.keys(old.dynasty.characters)));
      expect(campaign.trade.routes.map(({ id }) => id)).toEqual(old.trade.routes.map(({ id }) => id));
      if (name.startsWith("v11")) {
        const city = ({ cities }: Campaign) => cities.list.map(({ id, name: called, homes }) => ({ id, called, homes }));
        const work = ({ cities }: Campaign) => cities.works.map(({ id, type, level, cityId }) => ({ id, type, level, cityId }));
        expect(city(campaign)).toEqual(city(old));
        expect(work(campaign)).toEqual(work(old));
      }
      // Les nouveautés partent de rien, et personne n'impose les leçons à un souverain établi.
      expect(campaign.statecraft).toMatchObject({ blocs: [], accords: [], bans: [] });
      expect(campaign.intelligence).toMatchObject({ agents: [], missions: [] });
      expect(campaign.mentor).toMatchObject({ welcomed: true, active: false });
      const people = Object.values(campaign.workforce.capital).reduce((sum, count) => sum + count, 0);
      expect(Math.abs(people - campaign.capital.population)).toBeLessThan(12);
      const again = decodeCampaign(encodeCampaign(campaign), world);
      expect(again.isModernised).toBe(false);
      expect(again.campaign).toEqual(campaign);
      let next = campaign;
      for (let week = 0; week < 4; week++) next = advanceWeek(next).campaign;
      expect(decodeCampaign(encodeCampaign(next), world).campaign).toEqual(next);
    });
  }
});

describe("vraies sauvegardes de la version 12", () => {
  for (const name of ["v12-aggressive", "v12-diplomatic"]) {
    it(`${name} garde tout, continue en Prince et reçoit récits, annales et Conseil`, () => {
      const text = read(name);
      const old = JSON.parse(renameCapital(text)) as Campaign;
      const { campaign, isEnlivened, isModernised } = decodeCampaign(text, world);
      expect([isEnlivened, isModernised]).toEqual([true, false]);
      // Les ouvrages s'écrivent sans leurs valeurs ordinaires ; tout le reste revient mot pour mot.
      const { cities, ...same } = Object.fromEntries(Object.entries(old).filter(([key]) => key !== "format")) as unknown as Campaign;
      const { dynasty, families, ...untouched } = same;
      for (const [key, value] of Object.entries(untouched)) expect(campaign[key as keyof Campaign], key).toEqual(value);
      // Les gens, les règnes et les maisons d'hier restent mot pour mot ; seules s'ajoutent les maisons de province et de savants.
      expect(campaign.dynasty.characters).toMatchObject(dynasty.characters);
      for (const key of ["house", "reigns", "court", "heirId", "chronicle"] as const) expect(campaign.dynasty[key], key).toEqual(dynasty[key]);
      expect(campaign.families.houses).toMatchObject(families.houses);
      expect(Object.keys(campaign.families.houses)).toHaveLength(Object.keys(families.houses).length + 2);
      expect(campaign.cities).toMatchObject(cities);
      expect(campaign.difficulty).toEqual({ id: "prince", changes: [] });
      expect(campaign.story).toMatchObject({ tales: [], event: null });
      expect(campaign.counsel).toMatchObject({ muted: [], records: [] });
      const again = decodeCampaign(encodeCampaign(campaign), world);
      expect(again).toMatchObject({ isEnlivened: false });
      expect(again.campaign).toEqual(campaign);
      // L'historien commence aujourd'hui : il n'invente rien d'hier, et l'histoire déjà écrite reste.
      let next = campaign;
      for (let week = 0; week < 12; week++) next = playWeek(next, STRATEGIES[4]!, "diplomatic").campaign;
      expect(next.dynasty.chronicle.slice(0, old.dynasty.chronicle.length)).toEqual(old.dynasty.chronicle);
      for (const { week } of next.dynasty.chronicle.slice(old.dynasty.chronicle.length)) expect(week).toBeGreaterThanOrEqual(Math.floor(old.day / 10));
      expect(next.counsel.records.length).toBeGreaterThan(0);
      expect(decodeCampaign(encodeCampaign(next), world).campaign).toEqual(next);
    });
  }
});

describe("vraies sauvegardes de la version 13", () => {
  for (const [name, difficulty] of [["v13-scientific", "prince"], ["v13-expansionist", "noble"]] as const) {
    it(`${name} garde tout et reçoit ses Âges, ses vies et ses cours`, () => {
      const text = read(name);
      const old = JSON.parse(renameCapital(text)) as Campaign;
      const { campaign, isDeepened, isEnlivened, isMended } = decodeCampaign(text, world);
      expect([isDeepened, isEnlivened, isMended]).toEqual([true, false, false]);
      const { dynasty, families, cities, ...untouched } = Object.fromEntries(Object.entries(old).filter(([key]) => key !== "format")) as unknown as Campaign;
      for (const [key, value] of Object.entries(untouched)) expect(campaign[key as keyof Campaign], key).toEqual(value);
      expect(campaign.dynasty.characters).toMatchObject(dynasty.characters);
      for (const key of ["house", "reigns", "court", "heirId", "law"] as const) expect(campaign.dynasty[key], key).toEqual(dynasty[key]);
      // La chronique et les ouvrages s'écrivent sans leurs valeurs ordinaires.
      expect(campaign.dynasty.chronicle).toMatchObject(dynasty.chronicle);
      expect(campaign.families.houses).toMatchObject(families.houses);
      expect(campaign.cities).toMatchObject(cities);
      expect(campaign.difficulty.id).toBe(difficulty);
      // Les âges passés se lisent dans ce que l'empire est devenu ; chaque trône étranger a sa famille.
      expect(campaign.ages.log.length).toBeGreaterThanOrEqual(1);
      for (const { id, fallenWeek } of Object.values(campaign.realm.kingdoms)) if (id !== campaign.realm.playerId && fallenWeek === null) expect(campaign.lineage.courts[id]!.royals.length, id).toBeGreaterThan(0);
      const again = decodeCampaign(encodeCampaign(campaign), world);
      expect(again.isDeepened).toBe(false);
      expect(again.campaign).toEqual(campaign);
      let next = campaign;
      for (let week = 0; week < 12; week++) next = playWeek(next, STRATEGIES[4]!, "home").campaign;
      expect(next.dynasty.chronicle.slice(0, old.dynasty.chronicle.length)).toEqual(campaign.dynasty.chronicle);
      expect(decodeCampaign(encodeCampaign(next), world).campaign).toEqual(next);
    });
  }
});

describe("vraies sauvegardes de la version 15", () => {
  for (const [name, lessons] of [["v15-commercial", 2], ["v15-expansionist", 12]] as const) {
    it(`${name} garde chaque ville, chaque personne et chaque royaume, puis continue`, () => {
      const text = read(name);
      const old = JSON.parse(text) as Campaign;
      const { campaign, isRevived, isDeepened, isMended } = decodeCampaign(text, world);
      expect([isRevived, isDeepened, isMended]).toEqual([true, false, false]);
      // La version 16 n'ajoute rien à la partie : relue puis réécrite, elle est la même, au numéro et aux leçons près.
      const { mentor, format, ...same } = JSON.parse(encodeCampaign(campaign)) as Campaign;
      const { mentor: before, format: earlier, ...rest } = old;
      expect(same).toEqual(rest);
      expect([earlier, format]).toEqual([11, 12]);
      expect(mentor).toMatchObject({ welcomed: before.welcomed, active: before.active, hints: before.hints });
      expect(mentor.done).toEqual(expect.arrayContaining([...before.done]));
      expect(mentor.done).toHaveLength(lessons);
      expect(decodeCampaign(encodeCampaign(campaign), world)).toMatchObject({ isRevived: false, isMended: false });
      // Les nouvelles règles de logement ne vident pas les villes d'hier.
      let next = campaign;
      for (let week = 0; week < 27; week++) next = playWeek(next, STRATEGIES[4]!, "home").campaign;
      expect(next.capital.population).toBeGreaterThan(campaign.capital.population * 0.9);
      const later = new Map(next.cities.list.map((city) => [city.id, city]));
      for (const city of campaign.cities.list) if (city.ready <= campaign.day && later.has(city.id)) expect(peopleOf(later.get(city.id)!), city.name).toBeGreaterThan(peopleOf(city) * 0.8);
      expect(decodeCampaign(encodeCampaign(next), world).campaign).toEqual(next);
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
      if (week < 5) expect(campaign.realm.lanes).toEqual([]);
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
