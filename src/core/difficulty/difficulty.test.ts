import { describe, expect, it } from "vitest";
import { beginCampaignAt, decodeCampaign, encodeCampaign, startCampaign } from "@/core/campaign";
import { LIVING_PLAYERS, liveWeek } from "@/core/campaign/livingBots";
import { planWeek } from "@/core/economy";
import { fresh, world, worlds } from "@/core/realm/fixtures";
import type { Campaign, DifficultyId } from "@/core/types";
import { DEFAULT_DIFFICULTY, DIFFICULTY_IDS, LEVELS, beginAt, changeDifficulty, isSoundDifficulty, rulesOf } from ".";

const without = (campaign: Campaign) => ({ ...campaign, difficulty: null });
/** Une même partie jouée par le même joueur, à chaque niveau. */
const play = (id: DifficultyId, seed: string, player: number, weeks: number) => {
  let campaign = startCampaign(worlds.get(seed)!, id);
  let misery = 0;
  for (let week = 0; week < weeks; week++) { campaign = liveWeek(campaign, LIVING_PLAYERS[player]!).campaign; if (campaign.economy.satisfaction < 45) misery++; }
  return { campaign, misery };
};

type Run = ReturnType<typeof play>;

describe("les trois niveaux", () => {
  it("sont Noble, Prince et Pharaon ; Prince est proposé d'abord", () => {
    expect(DIFFICULTY_IDS).toEqual(["noble", "prince", "pharaoh"]);
    expect(DEFAULT_DIFFICULTY).toBe("prince");
    expect(startCampaign(world).difficulty).toEqual({ id: "prince", changes: [] });
  });

  it("chaque règle se durcit de Noble à Pharaon, sans palier vide", () => {
    let moved = 0;
    for (const [group, rules] of Object.entries(LEVELS.prince)) for (const key of Object.keys(rules)) {
      const [low, mid, high] = DIFFICULTY_IDS.map((id) => (LEVELS[id][group as "economy"] as unknown as Record<string, number>)[key]!);
      expect((mid! - low!) * (high! - mid!), `${group}.${key}`).toBeGreaterThanOrEqual(0);
      if (low !== high) moved++;
    }
    expect(moved).toBeGreaterThan(25);
    // Les niveaux n'ont pas qu'un réglage : tous les domaines changent.
    for (const group of Object.keys(LEVELS.prince) as (keyof typeof LEVELS.prince)[]) expect(LEVELS.noble[group], group).not.toEqual(LEVELS.pharaoh[group]);
  });

  it("n'offrent rien aux rivaux : le premier jour, le monde est le même pour tous", () => {
    const [noble, prince, pharaoh] = DIFFICULTY_IDS.map((id) => startCampaign(world, id));
    expect(noble!.realm).toEqual(prince!.realm);
    expect(pharaoh!.realm).toEqual(prince!.realm);
    expect(noble!.stocks.gold).toBeGreaterThan(prince!.stocks.gold);
    expect(pharaoh!.stocks.gold).toBeLessThan(prince!.stocks.gold);
  });

  it("l'entretien annoncé suit le niveau, et le premier jour reste vivable partout", () => {
    const gold = DIFFICULTY_IDS.map((id) => planWeek(startCampaign(world, id)).flows.gold.net);
    expect(gold[0]).toBeGreaterThanOrEqual(gold[1]!);
    expect(gold[1]).toBeGreaterThanOrEqual(gold[2]!);
    for (const id of DIFFICULTY_IDS) expect(planWeek(startCampaign(world, id)).flows.food.net).toBeGreaterThan(-60);
  });

  it("choisir sa difficulté au premier jour vaut une partie commencée ainsi", () => {
    for (const id of DIFFICULTY_IDS) expect(beginCampaignAt(startCampaign(world), id)).toEqual(startCampaign(world, id));
  });
});

describe("changer en cours de partie", () => {
  const { campaign: old } = play("prince", "KARU", 4, 60);

  it("ne touche à rien de ce qui existe, et se note", () => {
    const next = changeDifficulty(old, "pharaoh");
    expect(without(next)).toEqual(without(old));
    expect(next.difficulty).toEqual({ id: "pharaoh", changes: [{ day: old.day, from: "prince", to: "pharaoh" }] });
    expect(changeDifficulty(next, "pharaoh")).toBe(next);
  });

  it("vaut dès la semaine suivante, et la partie continue", () => {
    let hard = changeDifficulty(old, "pharaoh");
    expect(rulesOf(hard)).toBe(LEVELS.pharaoh);
    expect(planWeek(hard).flows.gold.net).toBeLessThan(planWeek(old).flows.gold.net);
    for (let week = 0; week < 20; week++) hard = liveWeek(hard, LIVING_PLAYERS[4]!).campaign;
    const back = decodeCampaign(encodeCampaign(hard), world);
    expect(back).toMatchObject({ isMended: false });
    expect(back.campaign).toEqual(hard);
  });

  it("reste après un rechargement, à chaque niveau", () => {
    for (const id of DIFFICULTY_IDS) expect(decodeCampaign(encodeCampaign(startCampaign(world, id)), world).campaign.difficulty.id).toBe(id);
  });

  it("une valeur abîmée revient à Prince sans perdre la partie", () => {
    const broken = { ...(JSON.parse(encodeCampaign(old)) as Campaign), difficulty: { id: "god", changes: [] } };
    const mended = decodeCampaign(JSON.stringify(broken), world);
    expect(mended.isMended).toBe(true);
    expect(mended.campaign.difficulty).toEqual(beginAt("prince"));
    for (const key of ["day", "stocks", "capital", "economy", "dynasty", "families", "realm", "cities", "research", "story"] as const) expect(mended.campaign[key], key).toEqual(old[key]);
    expect(isSoundDifficulty(undefined)).toBe(false);
  });

  it("une partie d'avant les niveaux se joue en Prince", () => {
    const before = { ...(JSON.parse(encodeCampaign(fresh)) as Campaign), difficulty: undefined };
    expect(decodeCampaign(JSON.stringify(before), world).campaign.difficulty).toEqual(beginAt("prince"));
  });
});

describe("la même partie, à trois niveaux", () => {
  const runs = Object.fromEntries(DIFFICULTY_IDS.map((id) => [id, [play(id, "KARU", 4, 200), play(id, "DUNE-7", 0, 200)]])) as Record<DifficultyId, ReturnType<typeof play>[]>;
  const sum = (id: DifficultyId, read: (run: ReturnType<typeof play>) => number) => runs[id].reduce((total, run) => total + read(run), 0);

  it("Noble pardonne, Pharaon éprouve", () => {
    const people = ({ campaign }: Run) => campaign.capital.population;
    expect(sum("noble", people)).toBeGreaterThan(sum("pharaoh", people));
    // Au même jour de la même partie, le même empire gagne moins et coûte plus.
    const [state] = runs.prince;
    const gold = DIFFICULTY_IDS.map((id) => planWeek({ ...state!.campaign, difficulty: beginAt(id) }).flows.gold.net);
    expect(gold[0]).toBeGreaterThan(gold[1]!);
    expect(gold[1]).toBeGreaterThan(gold[2]!);
    expect(sum("noble", ({ misery }) => misery)).toBeLessThanOrEqual(sum("pharaoh", ({ misery }) => misery));
  });

  it("Pharaon reste jouable : l'empire tient et grandit", () => {
    for (const { campaign } of runs.pharaoh) {
      expect(campaign.capital.population).toBeGreaterThan(fresh.capital.population);
      expect(campaign.capital.buildings.length).toBeGreaterThan(fresh.capital.buildings.length);
    }
  });

  it("les rivaux suivent les mêmes règles à tous les niveaux : leur réserve n'est jamais négative ni gratuite", () => {
    for (const id of DIFFICULTY_IDS) for (const { campaign } of runs[id]) for (const { stocks } of Object.values(campaign.realm.kingdoms)) for (const amount of Object.values(stocks)) expect(amount).toBeGreaterThanOrEqual(0);
  });
});
