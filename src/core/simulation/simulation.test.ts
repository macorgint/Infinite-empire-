import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DAYS_PER_WEEK } from "@/core/calendar";
import { advanceDay, advanceWeek, decodeCampaign, encodeCampaign, isWaiting, startCampaign } from "@/core/campaign";
import { ignoring } from "@/core/campaign/bots";
import { orderConstruction, orderUpgrade } from "@/core/capital";
import { gather, note, notesSince } from "@/core/journal";
import type { Campaign, Clock } from "@/core/types";
import { generateWorld } from "@/core/world";
import { createGameClock } from "@/services/gameClock";
import { reduceCampaign, type CampaignState } from "@/state/campaignReducer";
import { DAY_LENGTH, LONGEST_BEAT, NEW_CLOCK, SPEEDS, beat, listUpcoming, setPaused, setSpeed } from ".";

const world = generateWorld("KARU");
const fresh = startCampaign(world);
const running: Clock = { speed: "normal", paused: false, pauseOnAlarm: true };
const stateOf = (campaign: Campaign, clock = running): CampaignState => ({ campaign: { ...campaign, clock }, notices: [], nextNotice: 0 });

/** Compte les jours achevés pendant `span` ms, par battements de 200 ms. */
function daysIn(clock: Clock, span: number): number {
  let [days, carry] = [0, 0];
  for (let at = 0; at < span; at += 200) {
    const passed = beat(clock, carry, 200);
    days += passed.days;
    ({ carry } = passed);
  }
  return days;
}

describe("horloge", () => {
  it("avance à l'allure choisie, et plus vite à chaque cran", () => {
    for (const speed of SPEEDS) expect(daysIn({ ...running, speed }, DAY_LENGTH[speed] * 20 + 400)).toBe(20);
    const paces = SPEEDS.map((speed) => daysIn({ ...running, speed }, 120_000));
    expect(paces).toEqual([...paces].sort((a, b) => a - b));
    expect(new Set(paces).size).toBe(SPEEDS.length);
  });

  it("s'arrête en pause et reprend là où elle en était", () => {
    const half = beat(running, 0, 1_000);
    expect(half.days).toBe(0);
    expect(beat({ ...running, paused: true }, half.carry, 1_000)).toEqual({ days: 0, carry: half.carry });
    expect(beat(running, half.carry, 1_000).carry).toBeCloseTo(half.carry * 2);
  });

  it("changer d'allure ne perd ni n'invente aucun jour", () => {
    const slow = beat({ ...running, speed: "slow" }, 0, 1_500);
    const fast = beat({ ...running, speed: "fast" }, slow.carry, 1_500);
    expect(fast.carry).toBeCloseTo(1_500 / DAY_LENGTH.slow + 1_500 / DAY_LENGTH.fast);
  });

  it("n'essaie pas de rattraper une veille de l'appareil", () => {
    expect(beat({ ...running, speed: "veryFast" }, 0, 3_600_000).days).toBeLessThanOrEqual(Math.ceil(LONGEST_BEAT / DAY_LENGTH.veryFast));
    expect(beat(running, 0.4, -50)).toEqual({ days: 0, carry: 0.4 });
  });

  it("choisir une allure relance le temps ; un enfant ne grandit pas en quelques minutes", () => {
    expect(setSpeed({ ...running, paused: true }, "fast")).toMatchObject({ speed: "fast", paused: false });
    expect(setPaused(running, false)).toBe(running);
    expect(NEW_CLOCK.paused).toBe(true);
    // Seize ans de vie, à l'allure normale : plus d'une heure de jeu.
    expect(16 * 90 * DAY_LENGTH.normal).toBeGreaterThan(60 * 60_000);
  });
});

describe("minuteur unique", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("n'existe pas en pause et annonce chaque jour une seule fois", () => {
    let days = 0;
    const clock = createGameClock((count) => { days += count; }, () => Date.now());
    clock.set({ ...running, paused: true });
    expect(vi.getTimerCount()).toBe(0);
    clock.set(running);
    clock.set({ ...running, speed: "fast" });
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(DAY_LENGTH.fast * 10 + 200);
    expect(days).toBe(10);
    clock.set(null);
    vi.advanceTimersByTime(60_000);
    expect(days).toBe(10);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("jours", () => {
  it("dix jours donnent exactement une semaine", () => {
    let campaign = fresh;
    for (let day = 0; day < DAYS_PER_WEEK; day++) campaign = advanceDay(campaign).campaign;
    expect(campaign).toEqual(advanceWeek(fresh).campaign);
    expect(campaign.day).toBe(DAYS_PER_WEEK);
    expect(campaign.economy.report?.week).toBe(0);
  });

  it("ne compte jamais deux fois le même jour", () => {
    const once = reduceCampaign(stateOf(fresh), { type: "day", day: 0 });
    const twice = reduceCampaign(once, { type: "day", day: 0 });
    expect(once.campaign.day).toBe(1);
    expect(twice).toBe(once);
  });

  it("rien ne bouge en pause, mais le joueur gouverne toujours", () => {
    const paused = stateOf(fresh, { ...running, paused: true });
    expect(reduceCampaign(paused, { type: "day", day: 0 })).toBe(paused);
    const built = reduceCampaign(paused, { type: "order", order: { kind: "construct", provinceId: fresh.capital.provinceId, type: "wells" } });
    expect(built.campaign.capital.buildings).toHaveLength(fresh.capital.buildings.length + 1);
    expect(built.campaign.day).toBe(0);
  });

  it("achève un chantier le jour prévu, une seule fois, et le bilan le cite", () => {
    const start = reduceCampaign(stateOf(fresh), { type: "day", day: 0 }).campaign;
    const ordered = orderConstruction(start, start.capital.provinceId, "wells");
    if (!ordered.ok) throw new Error("Refusé");
    const { endDay } = ordered.campaign.capital.buildings.at(-1)!.project!;
    let campaign = ordered.campaign;
    let finished = 0;
    while (campaign.day < endDay + DAYS_PER_WEEK) {
      const outcome = advanceDay(ignoring(campaign));
      finished += outcome.completed.length;
      if (outcome.completed.length > 0) expect(outcome.campaign.day).toBe(endDay);
      if (outcome.reports[0]?.completed.length) expect(outcome.campaign.day).toBe(Math.ceil(endDay / DAYS_PER_WEEK) * DAYS_PER_WEEK);
      campaign = outcome.campaign;
    }
    expect(finished).toBe(1);
    expect(campaign.capital.buildings.at(-1)).toMatchObject({ type: "wells", level: 1, project: null });
  });

  it("une question sans réponse arrête le temps", () => {
    let campaign = fresh;
    for (let day = 0; day < 900 && !isWaiting(campaign); day++) campaign = advanceDay(campaign).campaign;
    expect(isWaiting(campaign)).toBe(true);
    expect(advanceDay(campaign).campaign).toBe(campaign);
  });

  it("reste déterministe, et une partie relue en pleine semaine continue de même", () => {
    const run = (start: Campaign, days: number) => {
      let campaign = start;
      for (let day = 0; day < days; day++) campaign = advanceDay(ignoring(campaign)).campaign;
      return campaign;
    };
    const middle = run(fresh, 47);
    const reread = decodeCampaign(encodeCampaign(middle), world);
    expect(reread).toEqual({ campaign: middle, isUpgraded: false, isAwakened: false, isEnlarged: false, isCivilized: false, isMended: false, isModernised: false, isEnlivened: false, isDeepened: false, isRevived: false });
    expect(run(reread.campaign, 60)).toEqual(run(fresh, 107));
  });
});

describe("registre", () => {
  it("ne répète pas une nouvelle et ne recopie pas deux fois la chronique", () => {
    const told = note(fresh, "goalMet", { weight: 2, key: "essai" });
    expect(note(told, "goalMet", { weight: 2, key: "essai" })).toBe(told);
    expect(notesSince(fresh.journal, told.journal)).toHaveLength(1);
    const entry = { id: "entry-x", week: 0, reignId: "reign-1", kind: "birth" as const, weight: 3 as const, who: [], detail: null };
    const once = gather(told, [entry], []);
    expect(gather(once, [entry], [])).toBe(once);
  });

  it("annonce ce qui est prévu, dans l'ordre", () => {
    const palace = fresh.capital.buildings.find(({ type }) => type === "estate")!;
    const ordered = orderUpgrade({ ...fresh, stocks: { gold: 1e5, food: 1e5, water: 1e5, stone: 1e5, influence: 1e3, crystals: 1e3 } }, palace.id);
    if (!ordered.ok) throw new Error("Refusé");
    const upcoming = listUpcoming(ordered.campaign);
    expect(upcoming.map(({ kind }) => kind)).toEqual(expect.arrayContaining(["building", "season"]));
    expect(upcoming.map(({ day }) => day)).toEqual(upcoming.map(({ day }) => day).toSorted((a, b) => a - b));
  });
});
