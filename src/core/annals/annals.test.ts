import { describe, expect, it } from "vitest";
import { weekOf } from "@/core/calendar";
import { decodeCampaign, encodeCampaign, startCampaign } from "@/core/campaign";
import { LIVING_PLAYERS, liveWeek } from "@/core/campaign/livingBots";
import { reignOf } from "@/core/dynasty/query";
import { FREE, ME, fresh, give, world, worlds } from "@/core/realm/fixtures";
import type { Campaign, ChronicleEntry } from "@/core/types";
import { ANNAL_CATEGORIES, categoryOf, closeReigns, keepAnnals, summarizeReign } from ".";

const live = (seed: string, index: number, weeks: number) => {
  let campaign = startCampaign(worlds.get(seed)!);
  const steps: Campaign[] = [];
  for (let week = 0; week < weeks; week++) { campaign = liveWeek(campaign, LIVING_PLAYERS[index]!).campaign; if (week % 60 === 59) steps.push(campaign); }
  return { campaign, steps };
};
const sagas = [live("KARU", 3, 420), live("DUNE-7", 0, 300)];
const chronicleOf = ({ dynasty }: Campaign) => dynasty.chronicle;
const bare = (entry: ChronicleEntry) => JSON.stringify({ ...entry, id: "" });

describe("l'historien", () => {
  it("écrit dans l'ordre, à la bonne date, sans jamais effacer", () => {
    for (const { campaign, steps } of sagas) {
      const entries = chronicleOf(campaign);
      expect(entries.length).toBeGreaterThan(80);
      entries.forEach(({ week }, index) => { if (index > 0) expect(week).toBeGreaterThanOrEqual(entries[index - 1]!.week); expect(week).toBeLessThanOrEqual(weekOf(campaign.day)); });
      // Chaque page déjà écrite se retrouve mot pour mot plus tard.
      for (const step of steps) expect(entries.slice(0, chronicleOf(step).length)).toEqual(chronicleOf(step));
    }
  });

  it("ne raconte pas deux fois la même chose", () => {
    for (const { campaign } of sagas) {
      const told = chronicleOf(campaign).map(bare);
      expect(told.filter((entry, index) => told.indexOf(entry) !== index)).toEqual([]);
      const wars = chronicleOf(campaign).filter(({ kind, news }) => kind === "worldNews" && news!.kingdoms.includes(campaign.realm.playerId)).map(({ news }) => news!.kind);
      expect(wars).not.toContain("warDeclared");
      expect(wars).not.toContain("peace");
    }
  });

  it("rattache chaque page à de vraies personnes, de vraies terres et de vraies cours", () => {
    for (const { campaign } of sagas) {
      const { dynasty, realm } = campaign;
      for (const { who, about, news, reignId } of chronicleOf(campaign)) {
        for (const id of who) expect(dynasty.characters[id], id).toBeDefined();
        for (const id of [...(about?.kingdomIds ?? []), ...(news?.kingdoms ?? [])]) expect(realm.kingdoms[id], id).toBeDefined();
        for (const id of [about?.landId, news?.landId]) if (id) expect(realm.lands[id], id).toBeDefined();
        expect(dynasty.reigns.some(({ id }) => id === reignId)).toBe(true);
      }
      expect(chronicleOf(campaign).some(({ who }) => who.length > 0)).toBe(true);
      expect(chronicleOf(campaign).some(({ news }) => news)).toBe(true);
    }
  });

  it("classe chaque page, et tous les rayons servent", () => {
    const used = new Set(sagas.flatMap(({ campaign }) => chronicleOf(campaign).map(categoryOf)));
    expect([...used].sort()).toEqual([...ANNAL_CATEGORIES].sort());
  });

  it("note un seuil une seule fois", () => {
    const [{ campaign }] = sagas as [typeof sagas[number]];
    const steps = chronicleOf(campaign).filter(({ kind }) => kind === "milestone").map(({ detail }) => detail);
    expect(new Set(steps).size).toBe(steps.length);
    let next = keepAnnals(fresh);
    next = keepAnnals(give({ ...next, day: next.day + 10 }, FREE, ME));
    expect(keepAnnals({ ...next, day: next.day + 10 }).annals.milestones).toEqual(next.annals.milestones);
  });

  it("garde la même histoire après une sauvegarde", () => {
    for (const [index, { campaign }] of sagas.entries()) {
      const again = decodeCampaign(encodeCampaign(campaign), worlds.get(["KARU", "DUNE-7"][index]!)!);
      expect(again.isMended).toBe(false);
      expect(chronicleOf(again.campaign)).toEqual(chronicleOf(campaign));
      expect(again.campaign.annals).toEqual(campaign.annals);
    }
  });
});

describe("le bilan d'un règne", () => {
  const [{ campaign }] = sagas as [typeof sagas[number]];
  const past = campaign.dynasty.reigns.filter(({ endWeek }) => endWeek !== null);

  it("se ferme avec le règne, une seule fois", () => {
    expect(past.length).toBeGreaterThan(0);
    for (const { id } of past) {
      expect(campaign.annals.marks[id]!.closing).not.toBeNull();
      expect(chronicleOf(campaign).filter(({ kind, detail }) => kind === "reignLegacy" && detail === id)).toHaveLength(1);
    }
    expect(campaign.annals.marks[reignOf(campaign.dynasty).id]!.closing).toBeNull();
    expect(closeReigns(campaign)).toBe(campaign);
  });

  it("ne compte que des faits de la chronique", () => {
    for (const reign of campaign.dynasty.reigns) {
      const summary = summarizeReign(campaign, reign);
      const pages = chronicleOf(campaign).filter(({ reignId }) => reignId === reign.id);
      const count = (kind: ChronicleEntry["kind"]) => pages.filter((entry) => entry.kind === kind).length;
      expect(summary.facts).toMatchObject({ warsDeclared: count("warDeclared"), warsSuffered: count("warSuffered"), births: count("birth") + count("adoption"), victories: count("victory") });
      expect(summary.facts.tales).toBeLessThanOrEqual(count("tale"));
      for (const entry of [...summary.achievements, ...summary.failures, ...summary.choices]) expect(pages).toContain(entry);
      expect(summary.weeks).toBe((reign.endWeek ?? weekOf(campaign.day)) - reign.startWeek);
    }
  });

  it("d'un premier jour ne prétend rien", () => {
    const summary = summarizeReign(fresh, reignOf(fresh.dynasty));
    expect(summary).toMatchObject({ weeks: 0, theme: "brief", achievements: [], failures: [], isOver: false });
    expect(Object.values(summary.facts).every((count) => count === 0)).toBe(true);
  });

  it("commence aujourd'hui dans une ancienne partie, sans inventer d'ouverture", () => {
    const old = { ...(JSON.parse(encodeCampaign({ ...fresh, day: 900 })) as Campaign), annals: undefined };
    const started = keepAnnals(decodeCampaign(JSON.stringify(old), world).campaign);
    expect(started.annals.since).toBe(90);
    expect(started.annals.marks[reignOf(started.dynasty).id]!.opening).toBeNull();
  });
});
