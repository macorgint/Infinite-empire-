import { CAPITAL_NAME } from "@/core/world/capital";
import { livingTextsFr } from "./fr/livingTexts";
import { live, type Full } from "./language";
import { aimTexts } from "./aimTexts";
import { familyTexts } from "./familyTexts";
import { explorationTexts } from "./explorationTexts";
import { cityTexts } from "./cityTexts";
import { covertTexts } from "./covertTexts";
import { summatTexts } from "./summatTexts";
import { technologyTexts } from "./technologyTexts";
import { tradeTexts } from "./tradeTexts";
import type { UpcomingKind } from "@/core/simulation";
import type { JournalTopic, Speed } from "@/core/types";

const speeds: Record<Speed, string> = { slow: "Slow", normal: "Normal", fast: "Fast", veryFast: "Very fast" };

const topics: Record<JournalTopic, string> = {
  exploration: "Exploration", family: "Families", technology: "Technology", trade: "Trade", covert: "Covert", dynasty: "Dynasty", realm: "Realm", city: "Cities", industry: "Summat industry",
};

const upcoming: Record<UpcomingKind, string> = {
  building: "Works", expansion: "Capital", army: "Army", majority: "Coming of age", season: "New season", expedition: "Expedition", tech: "Research", caravan: "Caravan", contract: "Contract", smuggling: "Covert", wedding: "Wedding", route: "Trade route", council: "Council of Thrones",
};

/** Textes du temps continu et du registre des nouvelles. */
const englishLivingTexts = {
  aims: aimTexts,
  exploration: explorationTexts,
  family: familyTexts,
  technology: technologyTexts,
  trade: tradeTexts,
  covert: covertTexts,
  cities: cityTexts,
  summat: summatTexts,
  time: {
    label: "Time",
    play: "Let time run",
    pause: "Pause time",
    paused: "Paused",
    waiting: "Waiting for your answer",
    speed: "Speed",
    speeds,
    pace: (seconds: string) => `one day every ${seconds} s`,
    date: (day: number, season: string) => `Day ${day}, ${season}`,
    subdate: (year: number, week: number) => `Year ${year}, week ${week}`,
    upcoming: "What is coming",
    close: "Close",
    nothing: "Nothing is planned yet. Start works, send an army or an expedition.",
    in: (days: number) => (days === 1 ? "tomorrow" : `in ${days} days`),
    kinds: upcoming,
    building: (name: string, level: number) => `${name}, level ${level}`,
    expansion: (level: number) => `${CAPITAL_NAME} reaches level ${level}`,
    army: (land: string) => `Your army reaches ${land}`,
    expedition: (name: string) => `${name} returns to ${CAPITAL_NAME}`,
    wedding: (name: string, partner: string) => `Answer about ${name} and ${partner}`,
    majority: (name: string) => `${name} becomes an adult`,
    season: (season: string) => `${season} begins`,
    council: (kingdom: string) => `The Council votes on ${kingdom}`,
    route: (town: string) => `The route to ${town} is ready`,
    alarm: "Pause when grave news arrives",
    help: "Time stops when you pause, when a question needs your answer, and when you leave or hide this page. Nothing happens while you are away, because a browser cannot measure an absence safely. Shortcuts: space to pause, 1 to 4 for the speed.",
  },
  refusals: { ...tradeTexts.refusals, ...explorationTexts.refusals, ...familyTexts.refusals, teamFull: technologyTexts.refusals.teamFull, teamBusy: technologyTexts.refusals.teamBusy, known: technologyTexts.refusals.known },
  journal: {
    tabs: { registry: "News of the empire", house: "House chronicle" },
    sections: "Chronicle sections",
    filter: "Show",
    all: "Everything",
    topics,
    empty: "Nothing to report yet. Events will be written here as time passes.",
    minor: (count: number) => (count === 1 ? "1 minor report" : `${count} minor reports`),
    season: (season: string, year: number) => `${season}, year ${year}`,
    day: (day: number) => `Day ${day}`,
    open: "Look closer",
    unread: (count: number) => `${count} unread`,
  },
};
/** Les domaines voisins ont leur propre traduction ; ce qui est écrit ici a besoin de la sienne. */
export type LivingTexts = Full<Pick<typeof englishLivingTexts, "time" | "refusals" | "journal">>;
export const livingTexts = live(englishLivingTexts, livingTextsFr);
