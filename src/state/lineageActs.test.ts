import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { AGE_IDS, monumentLands } from "@/core/ages";
import { listLineageCounsel } from "@/core/advisor/lineage";
import { decodeCampaign } from "@/core/campaign";
import { memsesId } from "@/core/cities";
import { everyone, familyTree, isAlive, successionOrder } from "@/core/dynasty";
import { generationOf, pruneTree, type TreeNode } from "@/core/dynasty/familyTree";
import { NOTICE_TOPICS, withLineage } from "@/core/lineage";
import { wealthy, world } from "@/core/realm/fixtures";
import type { Campaign } from "@/core/types";
import { planCityModel } from "@/game/city/plan";
import { isLineage, performLineage, type LineageAct } from "./lineageActs";

const text = gunzipSync(readFileSync(new URL("../core/campaign/saves/v13-scientific.json.gz", import.meta.url))).toString("utf8");
const game = wealthy(decodeCampaign(text, world).campaign);
const heir = successionOrder(game.dynasty)[0]!;

describe("ordres de la version 15", () => {
  it("se reconnaissent, et une demande impossible dit pourquoi sans rien changer", () => {
    const acts: readonly LineageAct[] = [
      { kind: "pressClaim", openingId: "none", id: heir.id }, { kind: "confederation", kingdomId: Object.keys(game.realm.kingdoms).find((id) => id !== game.realm.playerId)! },
      { kind: "integration", id: "none" }, { kind: "courtInSecret", id: heir.id, otherId: heir.id }, { kind: "grantTitle", id: game.dynasty.reigns.at(-1)!.rulerId, title: "voiceAbroad" },
    ];
    for (const act of acts) {
      expect(isLineage(act)).toBe(true);
      const result = performLineage(game, act);
      expect(result.ok, act.kind).toBe(false);
      if (!result.ok) expect(result.refusal.reason).toBe("lineage");
    }
    expect(isLineage({ kind: "build" })).toBe(false);
  });

  it("une mesure du foyer se paie et dure", () => {
    const result = performLineage(game, { kind: "measure", id: "ceremony" });
    expect(result.ok && result.campaign.stocks.influence).toBe(game.stocks.influence - 10);
  });

  it("un thème coupé fait taire ses conseils, et lui seul", () => {
    const loud = listLineageCounsel(game);
    expect(loud.length).toBeGreaterThan(0);
    for (const { params, path, key } of loud) { expect(key).toMatch(/^lineage-/); expect(path.to).toBeTruthy(); expect(params).toBeTypeOf("object"); }
    expect(new Set(loud.map(({ key }) => key)).size).toBe(loud.length);
    const { topic } = loud[0]!;
    const result = performLineage(game, { kind: "quiet", topic, quiet: true });
    if (!result.ok) throw new Error("refusé");
    const calm = listLineageCounsel(result.campaign);
    expect(calm.some((entry) => entry.topic === topic)).toBe(false);
    expect(calm).toEqual(loud.filter((entry) => entry.topic !== topic));
    expect(listLineageCounsel(withLineage(game, { quiet: [...NOTICE_TOPICS] }))).toEqual([]);
  });
});

describe("arbre filtré", () => {
  const count = (node: TreeNode): number => 1 + node.children.reduce((sum, child) => sum + count(child), 0);
  it("garde le chemin jusqu'à chaque personne cherchée", () => {
    const tree = familyTree(game.dynasty, "all" as never);
    const living = pruneTree(tree, isAlive)!;
    expect(count(living)).toBeLessThanOrEqual(count(tree));
    expect(pruneTree(tree, () => false)).toBeNull();
    expect(count(pruneTree(tree, () => true)!)).toBe(count(tree));
  });
  it("compte les générations depuis la plus ancienne personne connue", () => {
    for (const person of everyone(game.dynasty)) if (person.parents.length === 0) expect(generationOf(game.dynasty, person)).toBe(0);
    expect(generationOf(game.dynasty, heir)).toBeGreaterThan(0);
  });
});

describe("la ville change avec l'âge", () => {
  it("sans remplacer un seul bâtiment", () => {
    const at = (rank: number): Campaign => ({ ...game, ages: { ...game.ages, log: AGE_IDS.slice(0, rank).map((id, index) => ({ ...game.ages.log[0]!, id, week: index })) } });
    const [early, late] = [planCityModel(at(1), memsesId(game)), planCityModel(at(7), memsesId(game))];
    expect(late.age).toBeGreaterThan(early.age);
    expect(late.structures.map(({ id }) => id)).toEqual(early.structures.map(({ id }) => id));
    const palace = game.capital.buildings.find(({ type }) => type === "palace")!;
    const honoured: Campaign = { ...at(3), ages: { ...at(3).ages, monuments: [{ ref: palace.id, type: "palace", place: "Memses", week: 3 }] } };
    expect(planCityModel(honoured, memsesId(game)).structures.filter(({ era }) => era === "monument")).toHaveLength(1);
    expect(monumentLands(honoured).size).toBe(1);
  });
});
