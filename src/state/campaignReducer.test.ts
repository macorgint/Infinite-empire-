import { describe, expect, it } from "vitest";
import { startCampaign } from "@/core/campaign";
import { STRATEGIES, playWeek } from "@/core/campaign/bots";
import { claimProgress } from "@/core/campaign/progress";
import {
  AMBITIONS, checkChoice, crown, decisionRule, listMatters, openSuccession, reignOf, rulerOf, withDynasty,
} from "@/core/dynasty";
import { weekOf } from "@/core/calendar";
import type { Campaign } from "@/core/types";
import { generateWorld } from "@/core/world";
import { describeEntry } from "@/i18n/describeAnnals";
import { describeAmbition, describeDecision, describeDecisionChoice, describeMatter, describeOrigin, describeReign } from "@/i18n/describeDynasty";
import { describeRoyalAct, describeRoyalRefusal } from "@/i18n/describeRoyalActs";
import { reduceCampaign, type CampaignState } from "./campaignReducer";
import type { RoyalAct } from "./royalActs";

const fresh = startCampaign(generateWorld("KARU"));
const stateOf = (campaign: Campaign): CampaignState => ({ campaign, notices: [], nextNotice: 1 });
const press = (state: CampaignState, act: RoyalAct) => reduceCampaign(state, { type: "royal", act });
/** Un texte prêt à lire : rien d'oublié, ni accolade, ni valeur vide. */
const readable = (text: string) => {
  expect(text.trim()).not.toBe("");
  expect(text).not.toMatch(/[{}]|undefined|NaN|null|\[object/);
};

/* Une longue partie, regardée semaine après semaine. */
const weeks: Campaign[] = [];
for (let campaign = fresh, week = 0; week < 450; week++) {
  campaign = playWeek(campaign, STRATEGIES[4]!).campaign;
  weeks.push(campaign);
}

describe("ordres royaux", () => {
  it("un double appui sur une décision n'agit qu'une fois", () => {
    const asked = weeks.find(({ dynasty, economy }) => dynasty.decision && !economy.event)!;
    const { id } = asked.dynasty.decision!;
    const choice = decisionRule(id).choices.find((candidate) => checkChoice(asked, candidate) === null)!;
    const act: RoyalAct = { kind: "decide", id, choice: choice.id };
    const once = press(stateOf(asked), act);
    expect(once.campaign.dynasty.decision).toBeNull();
    expect(press(once, act)).toBe(once);
  });

  it("un double appui ne couronne et ne marie qu'une fois", () => {
    const invited = press(stateOf(fresh), { kind: "invite" });
    const [suitor] = invited.campaign.dynasty.suitors;
    const married = press(invited, { kind: "marry", id: suitor! });
    expect(rulerOf(married.campaign.dynasty).spouse).toBe(suitor);
    expect(press(married, { kind: "marry", id: suitor! })).toBe(married);

    const empty = withDynasty(fresh, openSuccession(fresh.dynasty, "abdication", fresh.worldSeed, 0));
    const act: RoyalAct = { kind: "crown", id: empty.dynasty.succession!.options[0]!.characterId };
    const crowned = press(stateOf(empty), act);
    expect(crowned.campaign.dynasty.reigns).toHaveLength(2);
    expect(press(crowned, act)).toBe(crowned);
  });

  it("le conseil de la dynastie se souvient de ce qui est lu", () => {
    const seen = reduceCampaign(stateOf(fresh), { type: "dynastyGuide", seen: "ruler" });
    expect(seen.campaign.dynasty.guide.seen).toEqual(["ruler"]);
    expect(reduceCampaign(seen, { type: "dynastyGuide", seen: "ruler" })).toBe(seen);
    expect(reduceCampaign(seen, { type: "stopDynastyGuide" }).campaign.dynasty.guide.hidden).toBe(true);
  });

  it("refuse avec une raison lisible", () => {
    const poor = { ...fresh, stocks: { ...fresh.stocks, influence: 0, gold: 0 } };
    const { notices } = press(stateOf(poor), { kind: "invite" });
    expect(notices[0]!.content.kind).toBe("royalRefused");
    if (notices[0]!.content.kind === "royalRefused") readable(describeRoyalRefusal(poor.dynasty, notices[0]!.content.refusal));
  });
});

describe("début d'un règne", () => {
  it("aucun rêve ni objectif n'est déjà payé le jour du couronnement", () => {
    let seen = 0;
    for (const campaign of weeks.filter((_, index) => index % 9 === 0)) {
      // Un objectif découvert cette semaine sera payé à la suivante : il brouillerait le compte.
      if (campaign.dynasty.succession || claimProgress(campaign).reached.length > 0) continue;
      const empty = withDynasty(campaign, openSuccession(campaign.dynasty, "abdication", campaign.worldSeed, weekOf(campaign.day)));
      for (const { characterId } of empty.dynasty.succession!.options) {
        const next = crown(empty, characterId);
        const { ambition } = reignOf(next.dynasty);
        expect(AMBITIONS.find(({ id }) => id === ambition.id)!.measure(next, reignOf(next.dynasty))).toBeLessThan(ambition.target);
        const settled = press(stateOf(empty), { kind: "crown", id: characterId });
        expect(settled.campaign.stocks).toEqual(next.stocks);
        expect(settled.notices.filter(({ content }) => content.kind === "news" && content.entry.kind === "ambition")).toEqual([]);
        seen++;
      }
    }
    expect(seen).toBeGreaterThan(40);
  });
});

describe("textes de la dynastie", () => {
  it("racontent toute une partie sans rien oublier", () => {
    for (const campaign of weeks) {
      const { dynasty } = campaign;
      const { decision } = dynasty;
      if (decision) {
        const { title, text, labelOf } = describeDecision(dynasty, decision.id, decision.cast);
        [title, text].forEach(readable);
        for (const choice of decisionRule(decision.id).choices) {
          const { effects, gamble, hidden, temper } = describeDecisionChoice(dynasty, decision.cast, choice);
          [labelOf(choice.id), ...effects, ...(gamble ? [gamble.chance, ...gamble.win, ...gamble.lose] : []), ...(hidden ? [hidden] : []), ...(temper ? [temper.text] : [])].forEach(readable);
          for (const luck of ["win", "lose"] as const) readable(describeRoyalAct(campaign, { kind: "decide", id: decision.id, choice: choice.id }, luck));
        }
      }
      for (const matter of listMatters(campaign)) Object.values(describeMatter(dynasty, matter)).forEach(readable);
      const { title, text } = describeAmbition(campaign);
      [title, text].forEach(readable);
    }
    const last = weeks.at(-1)!;
    for (const entry of last.dynasty.chronicle) Object.values(describeEntry(last, entry)).forEach(readable);
    for (const reign of last.dynasty.reigns) describeReign(last, reign).forEach(readable);
    for (const person of Object.values(last.dynasty.characters)) readable(describeOrigin(last.dynasty, person));
  });
});
