import { describe, expect, it } from "vitest";
import { decodeCampaign, encodeCampaign, startCampaign } from "@/core/campaign";
import { STRATEGIES, playWeek } from "@/core/campaign/bots";
import { beginAt } from "@/core/difficulty";
import { reignOf } from "@/core/dynasty/query";
import { FREE, ME, changeLand, fresh, give, neighbours, rich, world, worlds } from "@/core/realm/fixtures";
import type { Campaign, LegacyId, Tale, TaleId } from "@/core/types";
import { NO_CAST, TALES, advanceStory, answerTale, choicesOf, currentTale, leave, legaciesOf, readChoice, taleRule } from ".";

const at = (campaign: Campaign, week: number): Campaign => ({ ...campaign, day: week * 10 });
const calm = (campaign: Campaign): Campaign => ({ ...campaign, economy: { ...campaign.economy, event: null }, dynasty: { ...campaign.dynasty, decision: null, succession: null }, realm: { ...campaign.realm, event: null } });
/** Ouvre une étape avec les acteurs que la situation elle-même a désignés. */
function open(campaign: Campaign, kind: TaleId, stage = taleRule(kind).first, cast: Partial<Tale["cast"]> = taleRule(kind).begin(campaign)?.cast ?? {}): Campaign {
  const { kingdomId, landId, houseId, characterId } = { ...NO_CAST, ...cast };
  const names = {
    ...(kingdomId && { kingdom: campaign.realm.kingdoms[kingdomId]!.name }), ...(landId && { land: campaign.realm.lands[landId]!.name }),
    ...(houseId && { house: campaign.families.houses[houseId]!.name }), ...(characterId && { person: campaign.dynasty.characters[characterId]!.name }),
  };
  const tale: Tale = { id: "tale-900", kind, stage, cast: { kingdomId, landId, houseId, characterId, names }, start: 30, due: 30, path: [] };
  return calm({ ...campaign, story: { ...campaign.story, tales: [tale], event: tale.id } });
}
const answer = (campaign: Campaign, choice: string): Campaign => {
  const result = answerTale(campaign, campaign.story.event!, choice);
  if (!result.ok) throw new Error("refus");
  return result.campaign;
};
const begin = (campaign: Campaign, kind: TaleId) => taleRule(kind).begin(campaign);

const sagas = (["KARU", "DUNE-7", "SHARDS"] as const).map((seed, index) => {
  let campaign = startCampaign(worlds.get(seed)!);
  const seen: { tale: Tale; campaign: Campaign }[] = [];
  for (let week = 0; week < 260; week++) {
    const next = playWeek(campaign, STRATEGIES[index]!, (["aggressive", "diplomatic", "home"] as const)[index]).campaign;
    const tale = currentTale(next);
    if (tale) seen.push({ tale, campaign: next });
    campaign = next;
  }
  return { seed, campaign, seen };
});

describe("la forme des récits", () => {
  it("chaque suite mène à une étape qui existe, et chaque étape est atteinte", () => {
    for (const { id, first, stages } of TALES) {
      const reached = new Set([first]);
      for (const choices of Object.values(stages)) {
        expect(choices.length, id).toBeGreaterThanOrEqual(3);
        for (const { next, gamble } of choices) for (const follow of [next, gamble?.win.next, gamble?.lose.next]) if (follow) { expect(Object.keys(stages), id).toContain(follow.stage); expect(follow.weeks).toBeGreaterThan(0); reached.add(follow.stage); }
      }
      expect([...reached].sort(), id).toEqual(Object.keys(stages).sort());
      expect(Object.keys(stages).length, id).toBeGreaterThanOrEqual(2);
    }
  });

  it("couvre les huit domaines", () => {
    expect(new Set(TALES.map(({ category }) => category)).size).toBe(8);
  });

  it("aucune réponse n'est meilleure que les autres en tout", () => {
    // Chaque réponse d'une étape a son prix, son risque ou son mécontent ; deux réponses ne laissent jamais la même chose.
    for (const { id, stages } of TALES) for (const [stage, choices] of Object.entries(stages)) {
      const free = choices.filter(({ cost, gamble, next, ...effects }) => {
        const values = Object.entries(effects).filter(([key]) => key !== "id" && key !== "legacy").map(([, value]) => value).flatMap((value) => (typeof value === "number" ? [value] : value ? Object.values(value) : [])) as number[];
        return !cost && !gamble && !next && values.every((value) => value >= 0);
      });
      expect(free.map((choice) => choice.id), `${id}/${stage}`).toEqual([]);
      expect(new Set(choices.map((choice) => JSON.stringify({ ...choice, id: "" }))).size, `${id}/${stage}`).toBe(choices.length);
    }
  });

  it("on peut toujours répondre, même sans un sou", () => {
    for (const { id, stages } of TALES) for (const [stage, choices] of Object.entries(stages)) expect(choices.some(({ cost }) => !cost), `${id}/${stage}`).toBe(true);
  });
});

describe("les récits naissent de la situation", () => {
  it("rien ne commence le premier jour", () => {
    expect(advanceStory(fresh).story).toMatchObject({ tales: [], event: null });
  });

  it("le complot des cristaux demande une vraie pénurie", () => {
    const scarce = { ...fresh, stocks: { ...fresh.stocks, crystals: 2 } };
    expect(begin(scarce, "crystalConspiracy")).not.toBeNull();
    expect(begin({ ...fresh, stocks: { ...fresh.stocks, crystals: 200 } }, "crystalConspiracy")).toBeNull();
  });

  it("une province ne se soulève que si elle est mécontente, et le récit cite celle-là", () => {
    const held = give(at(rich, 40), FREE, ME);
    expect(begin(changeLand(held, FREE, { stability: 95, integration: 95 }), "frontierRising")).toBeNull();
    expect(begin(changeLand(held, FREE, { stability: 20, integration: 20 }), "frontierRising")?.cast.landId).toBe(FREE);
  });

  it("sans Summat, ni scandale ni dépôts fermés ; sans armée au loin, pas d'armée oubliée", () => {
    for (const kind of ["summatScandal", "closedDepots", "thinHarvest", "distantArmy"] as const) expect(begin(at(fresh, 60), kind), kind).toBeNull();
  });

  it("dans une longue partie, chaque récit ouvert parle d'acteurs présents et d'une situation vraie", () => {
    const seen = sagas.flatMap((saga) => saga.seen);
    expect(seen.length).toBeGreaterThan(12);
    for (const { tale, campaign } of seen) {
      const { kingdomId, landId, characterId, names } = tale.cast;
      if (kingdomId) expect(campaign.realm.kingdoms[kingdomId]!.fallenWeek).toBeNull();
      if (landId) expect(campaign.realm.lands[landId]!.ownerId).toBe(campaign.realm.playerId);
      if (characterId) expect(campaign.dynasty.characters[characterId]!.deathWeek).toBeNull();
      for (const name of Object.values(names)) expect(name).toBeTruthy();
    }
  });

  it("varient d'une partie à l'autre, sans deux fenêtres à la fois ni le même récit coup sur coup", () => {
    expect(new Set(sagas.flatMap(({ campaign }) => campaign.story.log.map(({ kind }) => kind))).size).toBeGreaterThan(6);
    for (const { campaign } of sagas) {
      expect(campaign.story.tales.length).toBeLessThanOrEqual(2);
      const last = new Map<string, number>();
      for (const { kind, week } of campaign.story.log) { if (last.has(kind)) expect(week - last.get(kind)!).toBeGreaterThanOrEqual(50); last.set(kind, week); }
    }
  });
});

describe("les conséquences", () => {
  const scarce = open({ ...at(rich, 30), stocks: { ...rich.stocks, crystals: 2 } }, "crystalConspiracy", "judgement");

  it("sont celles que la fenêtre annonce", () => {
    const choice = choicesOf(currentTale(scarce)!).find(({ id }) => id === "trial")!;
    const { plain } = readChoice(scarce, choice);
    const next = answer(scarce, "trial");
    const { houseId } = currentTale(scarce)!.cast;
    expect(next.families.houses[houseId!]!.stance).toBe(scarce.families.houses[houseId!]!.stance + plain.house!);
    expect(next.realm.factions.people.satisfaction).toBeGreaterThan(scarce.realm.factions.people.satisfaction);
    expect(next.realm.factions.nobility.satisfaction).toBeLessThan(scarce.realm.factions.nobility.satisfaction);
    expect(legaciesOf(next).map(({ kind, until }) => [kind, until])).toEqual([["cleanLedgers", 90]]);
    expect(next.economy.modifiers.map(({ id }) => id)).toContain("cleanLedgers");
    expect(reignOf(next.dynasty).deeds.justice).toBe(reignOf(scarce.dynasty).deeds.justice + 2);
  });

  it("se paient, et une réponse trop chère est refusée sans rien changer", () => {
    const poor = { ...open(scarce, "crystalConspiracy", "shortage", currentTale(scarce)!.cast), stocks: { ...rich.stocks, gold: 10 } };
    expect(answerTale(poor, poor.story.event!, "buy")).toMatchObject({ ok: false, refusal: { reason: "resources", missing: { gold: 210 } } });
    const paid = answer(open(scarce, "crystalConspiracy", "shortage", currentTale(scarce)!.cast), "buy");
    expect(paid.stocks.gold).toBe(scarce.stocks.gold - 220);
    expect(paid.stocks.crystals).toBe(7);
  });

  it("changent la suite du récit, et une réponse ne compte qu'une fois", () => {
    const first = open(scarce, "crystalConspiracy", "shortage", currentTale(scarce)!.cast);
    const stageAfter = (choice: string) => answer(first, choice).story.tales[0]!.stage;
    expect([stageAfter("inquire"), stageAfter("buy")]).toEqual(["trail", "emboldened"]);
    const done = answer(first, "inquire");
    expect(answerTale(done, "tale-900", "seize")).toMatchObject({ ok: true, campaign: done });
    expect(done.story.tales[0]!.path).toEqual(["shortage:inquire"]);
  });

  it("agissent encore saison après saison, puis s'éteignent", () => {
    let campaign = leave(calm(at(fresh, 40)), "openRoads", 20, 40, NO_CAST, "test");
    const before = campaign.realm.factions.merchants.satisfaction;
    campaign = advanceStory(at(campaign, 41));
    expect(campaign.realm.factions.merchants.satisfaction).toBeGreaterThan(before);
    expect(legaciesOf(advanceStory(at(campaign, 59)))).toHaveLength(1);
    expect(legaciesOf(advanceStory(at(campaign, 60)))).toHaveLength(0);
  });

  it("une décision passée pèse sur les récits suivants", () => {
    const scarcity = { ...at(fresh, 40), stocks: { ...fresh.stocks, crystals: 2 } };
    const weight = (campaign: Campaign, kind: TaleId) => begin(campaign, kind)!.weight;
    expect(weight(leave(scarcity, "crystalGuild", 50, 40, NO_CAST, "test"), "crystalConspiracy")).toBeGreaterThan(weight(scarcity, "crystalConspiracy"));
  });

  it("un récit s'éteint quand celui dont il parle disparaît", () => {
    const [court] = neighbours;
    const plotted = open(at(rich, 40), "hiddenHand", "signs", { kingdomId: court! });
    const kingdom = { ...plotted.realm.kingdoms[court!]!, fallenWeek: 39 };
    const next = advanceStory({ ...plotted, realm: { ...plotted.realm, kingdoms: { ...plotted.realm.kingdoms, [court!]: kingdom } } });
    expect(next.story.tales.map(({ id }) => id)).not.toContain("tale-900");
    expect(next.story.event).toBeNull();
    expect(next.journal.entries.some(({ kind }) => kind === "taleFaded")).toBe(true);
  });

  it("survivent à la sauvegarde : le récit reprend au même endroit et finit pareil", () => {
    const waiting = answer(open(scarce, "crystalConspiracy", "shortage", currentTale(scarce)!.cast), "inquire");
    const again = decodeCampaign(encodeCampaign(waiting), world);
    expect(again.isMended).toBe(false);
    expect(again.campaign).toEqual(waiting);
    let [a, b] = [waiting, again.campaign];
    for (let week = 0; week < 12; week++) { a = playWeek(a, STRATEGIES[0]!, "home").campaign; b = playWeek(b, STRATEGIES[0]!, "home").campaign; }
    expect(b).toEqual(a);
    expect(a.story.log.length + a.story.tales.length).toBeGreaterThan(0);
  });
});

describe("les autres civilisations", () => {
  it("vivent leurs propres événements et en gardent la trace", () => {
    const kinds = new Set<LegacyId>();
    for (const { campaign } of sagas) {
      for (const { holder, kind } of campaign.story.legacies) if (holder !== campaign.realm.playerId) kinds.add(kind);
      expect(Object.keys(campaign.story.courts).length).toBeGreaterThan(1);
      expect(campaign.dynasty.chronicle.some(({ note }) => note?.kind === "courtTale")).toBe(true);
    }
    expect(kinds.size).toBeGreaterThan(0);
  });
});

describe("la difficulté pèse sur les récits", () => {
  it("les pertes sont plus lourdes en Pharaon, les gains ne changent pas", () => {
    const tale = open({ ...rich, stocks: { ...rich.stocks, crystals: 2 } }, "crystalConspiracy", "judgement");
    const choice = choicesOf(currentTale(tale)!)[0]!;
    const house = (id: "noble" | "prince" | "pharaoh") => readChoice({ ...tale, difficulty: beginAt(id) }, choice).plain;
    expect([house("noble").house, house("prince").house, house("pharaoh").house]).toEqual([-15, -20, -28]);
    expect(new Set([house("noble").legitimacy, house("prince").legitimacy, house("pharaoh").legitimacy])).toEqual(new Set([3]));
  });
});
