import { afterEach, describe, expect, it } from "vitest";
import { listCounsel, listDebates, pastCounsel } from "@/core/advisor";
import { summarizeReign } from "@/core/annals";
import { startCampaign } from "@/core/campaign";
import { LIVING_PLAYERS, liveWeek } from "@/core/campaign/livingBots";
import { planWeek } from "@/core/economy";
import { worlds } from "@/core/realm/fixtures";
import { LEGACIES, TALES, choicesOf, currentTale } from "@/core/story";
import type { Campaign } from "@/core/types";
import { REIGN_GROUPS, describeEntry, describeGroup, describeReignGrowth, describeReignLine } from "./describeAnnals";
import { describeCounsel, describeDebate } from "./describeCounsel";
import { describeContext, describeLegacy, describeTale, describeTaleChoice } from "./describeStory";
import { setLanguage } from "./language";
import { storyTexts } from "./storyTexts";

afterEach(() => setLanguage("en"));

const moments = (["KARU", "DUNE-7"] as const).flatMap((seed, index) => {
  let campaign = startCampaign(worlds.get(seed)!);
  const seen: Campaign[] = [];
  for (let week = 0; week < 200; week++) { campaign = liveWeek(campaign, LIVING_PLAYERS[index + 3]!).campaign; if (week % 8 === 0 || currentTale(campaign)) seen.push(campaign); }
  return [...seen, campaign];
});
const ends = [moments.at(-1)!, moments[Math.floor(moments.length / 2)]!];

/** Une phrase finie : aucun blanc oublié, aucun mot du code, aucun nombre cassé. */
function check(phrase: string | null, where: string) {
  if (phrase === null) return;
  expect(phrase.trim(), where).not.toBe("");
  expect(phrase, where).not.toMatch(/\{\w+\}|undefined|\bnull\b|NaN|\[object|Infinity/);
}

describe("les textes des récits", () => {
  it.each(["en", "fr"] as const)("couvrent chaque étape et chaque réponse (%s)", (language) => {
    setLanguage(language);
    for (const { id, stages } of TALES) {
      const book = storyTexts.tales[id];
      expect(Object.keys(book.stages).sort(), id).toEqual(Object.keys(stages).sort());
      for (const [stage, choices] of Object.entries(stages)) {
        expect(Object.keys(book.stages[stage]!.choices).sort(), `${id}/${stage}`).toEqual(choices.map((choice) => choice.id).sort());
        // Une issue incertaine a deux fins, une réponse sûre n'en a qu'une.
        for (const { id: choice, gamble } of choices) expect(book.stages[stage]!.choices[choice]!.length, `${id}/${stage}/${choice}`).toBe(gamble ? 3 : 2);
      }
    }
  });
});

describe.each(["en", "fr"] as const)("une longue partie se lit sans blanc (%s)", (language) => {
  it("récits, réponses et traces", () => {
    setLanguage(language);
    let read = 0;
    for (const campaign of moments) {
      for (const legacy of campaign.story.legacies) { expect(LEGACIES[legacy.kind]).toBeDefined(); for (const line of Object.values(describeLegacy(campaign, legacy))) if (typeof line === "string") check(line, legacy.kind); }
      const tale = currentTale(campaign);
      if (!tale) continue;
      read++;
      for (const line of Object.values(describeTale(campaign, tale))) if (typeof line === "string") check(line, tale.kind);
      for (const line of describeContext(campaign, tale)) check(line, tale.kind);
      for (const choice of choicesOf(tale)) {
        const { now, later, gamble } = describeTaleChoice(campaign, tale, choice);
        for (const line of [...now, ...later, ...(gamble ? Object.values(gamble) : [])]) check(line, `${tale.kind}/${tale.stage}/${choice.id}`);
      }
    }
    expect(read).toBeGreaterThan(5);
  });

  it("conseils, débats et historique du Conseil", () => {
    setLanguage(language);
    for (const campaign of moments) {
      const plan = planWeek(campaign);
      for (const { source, path, key } of listCounsel(campaign, plan)) { const { title, text, why, go } = describeCounsel(campaign, source, path); for (const line of [title, `${title} ${text}`, why, go]) check(line, key); }
      for (const debate of listDebates(campaign, plan)) { const { title, sides } = describeDebate(campaign, debate); for (const line of [title, ...sides]) check(line, debate.id); }
    }
    for (const campaign of ends) for (const { source, key } of pastCounsel(campaign)) { const { title, text, why } = describeCounsel(campaign, source); for (const line of [title, `${title} ${text}`, why]) check(line, key); }
  });

  it("chronique et bilans de règne", () => {
    setLanguage(language);
    for (const campaign of ends) {
      for (const entry of campaign.dynasty.chronicle) { const { title, text } = describeEntry(campaign, entry); check(title, entry.kind); check(text, entry.kind); }
      for (const reign of campaign.dynasty.reigns) {
        const summary = summarizeReign(campaign, reign);
        check(describeReignLine(campaign, reign, summary), "règne");
        check(describeReignGrowth(summary), "règne");
        for (const ids of Object.values(REIGN_GROUPS)) check(describeGroup(summary.facts, ids), "règne");
      }
    }
  });
});
