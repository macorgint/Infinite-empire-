import { describe, expect, it } from "vitest";
import { ME, fresh, neighbours, rich, wait } from "@/core/realm/fixtures";
import { aggrieve, scoreBetween, withRealm } from "@/core/realm";
import { advanceWeek } from "@/core/campaign";
import type { Campaign, KingdomId } from "@/core/types";
import { DEBATE_WEEKS, advanceCouncil, callSummit, checkComplaint, denounceSmuggling, fileComplaint, lobby, openCases, readVote, replyTo, takeStance, tally, withdrawCase } from ".";

const [near, other] = neighbours as [KingdomId, KingdomId];
const wrong = (campaign: Campaign, by: KingdomId, victim: KingdomId, weight = 20) => withRealm(campaign, aggrieve(campaign.realm, by, victim, "conquest", weight, campaign.realm.week));
const must = (result: { ok: true; campaign: Campaign } | { ok: false }): Campaign => {
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result.campaign;
};
const debated = must(fileComplaint(wrong(rich, near, ME), ME, near, "condemn"));

describe("Concile des trônes", () => {
  it("est vide au premier jour, et n'écoute que les torts réels", () => {
    expect(fresh.realm.council).toMatchObject({ cases: [], sanctions: [], summit: null });
    expect(checkComplaint(rich, ME, near)).toEqual({ reason: "noCause" });
    expect(checkComplaint(debated, ME, near)).toEqual({ reason: "caseOpen" });
    expect(debated.stocks.influence).toBeLessThan(rich.stocks.influence);
  });

  it("chaque voix a des raisons dont la somme est son avis", () => {
    const [entry] = openCases(debated);
    for (const id of neighbours.filter((voter) => voter !== near)) {
      const reading = readVote(debated, entry!, id);
      expect(reading.weight).toBeGreaterThan(0);
      expect(reading.parts.reduce((sum, { points }) => sum + points, 0)).toBe(reading.total);
    }
    expect(readVote(debated, entry!, near).stance).toBe("against");
  });

  it("vote à la date dite, s'en souvient et ne revient pas sur un verdict", () => {
    const { closes, id } = openCases(debated)[0]!;
    expect(closes).toBe(debated.realm.week + DEBATE_WEEKS);
    const voted = wait(debated, DEBATE_WEEKS + 1, (campaign) => advanceWeek(campaign).campaign);
    const verdict = voted.realm.council.cases.find((entry) => entry.id === id)!;
    expect(verdict.outcome).not.toBeNull();
    expect(Object.keys(verdict.votes).length).toBeGreaterThan(5);
    expect(takeStance(voted, id, "for")).toMatchObject({ ok: false });
  });

  it("parler à une cour déplace sa voix, une seule fois", () => {
    const campaign = must(fileComplaint(wrong(rich, near, other), other, near, "condemn"));
    const [entry] = openCases(campaign);
    const third = neighbours.find((id) => id !== near && id !== other)!;
    const swayed = must(lobby(campaign, entry!.id, third, "for"));
    expect(readVote(swayed, openCases(swayed)[0]!, third).total).toBeGreaterThan(readVote(campaign, entry!, third).total);
    expect(lobby(swayed, entry!.id, third, "for")).toMatchObject({ ok: false, refusal: { reason: "lobbied" } });
    const spoken = must(takeStance(campaign, entry!.id, "for"));
    expect(tally(spoken, openCases(spoken)[0]!).for).toBeGreaterThan(tally(campaign, entry!).for);
  });

  it("une contrebande publique mène Memphis devant l'assemblée, qui peut répondre ou réparer", () => {
    const denounced = denounceSmuggling(rich, near, "incident-1", "grave", true);
    const [entry] = openCases(denounced);
    expect(entry).toMatchObject({ accuserId: near, accusedId: ME, cause: "smuggling", measure: "sanctions" });
    const sorry = must(replyTo(denounced, entry!.id, "apologise"));
    const total = (campaign: Campaign) => { const [open] = openCases(campaign); return neighbours.filter((id) => id !== near).reduce((sum, id) => sum + readVote(campaign, open!, id).total, 0); };
    expect(total(sorry)).toBeLessThan(total(denounced));
    expect(replyTo(sorry, entry!.id, "deny")).toMatchObject({ ok: false, refusal: { reason: "answered" } });
    expect(must(replyTo(denounced, entry!.id, "compensate")).stocks.gold).toBeLessThan(rich.stocks.gold);
    expect(openCases(withdrawCase(denounced, "incident-1"))).toEqual([]);
    expect(openCases(denounceSmuggling(rich, near, "incident-2", "minor", false))).toEqual([]);
  });

  it("des sanctions adoptées passent par les douanes des membres qui les ont votées", () => {
    // Toutes les cours ont été lésées : la mesure passe.
    const hated = neighbours.reduce((campaign, id) => wrong(campaign, ME, id, 25), rich);
    const accused = must(fileComplaint(hated, near, ME, "sanctions"));
    const { closes } = openCases(accused)[0]!;
    const judged = advanceCouncil({ ...withRealm(accused, { ...accused.realm, week: closes }), day: closes * 10 });
    const [measure] = judged.realm.council.sanctions;
    expect(measure).toMatchObject({ targetId: ME, measure: "sanctions" });
    expect(measure!.members.length).toBeGreaterThan(0);
    expect(measure!.members.every((id) => judged.trade.sanctions.some(({ kingdomId }) => kingdomId === id))).toBe(true);
  });

  it("un sommet rapproche ceux qui viennent, puis se fait attendre", () => {
    const called = must(callSummit(rich, ME, "peace"));
    expect(called.realm.council.summit).not.toBeNull();
    expect(callSummit(called, ME, "peace")).toMatchObject({ ok: false, refusal: { reason: "summitSoon" } });
    const held = wait(called, 5, (campaign) => advanceWeek(campaign).campaign);
    expect(held.realm.council.summit).toBeNull();
    expect(callSummit({ ...held, stocks: rich.stocks }, ME, "science")).toMatchObject({ ok: false, refusal: { reason: "summitSoon" } });
    expect(scoreBetween(held, ME, near)).toBeGreaterThan(-100);
  });
});
