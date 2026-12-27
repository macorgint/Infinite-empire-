import { heirOf } from "@/core/dynasty/succession";
import { characterOf, everyone, isAlive, reignOf, rulerOf } from "@/core/dynasty/query";
import { ageAt, isAdult } from "@/core/dynasty/time";
import { greatHouses } from "@/core/families/houses";
import { activeTreaties, foreignKingdoms, hopsIn, isPlayerSeat, landsOf, menOf, thisWeek } from "@/core/realm/query";
import { haveContact, scoreBetween } from "@/core/realm/relations";
import { memsesId, staffPlan } from "@/core/cities";
import { dependants } from "@/core/statecraft/dependency";
import { planPlants, summatPlants } from "@/core/summat/production";
import { isForbidden, lawOf } from "@/core/summat/laws";
import type { Campaign, House, HouseKind, KingdomId, StoryCategory, StoryChoice, TaleCast, TaleId } from "@/core/types";
import { legaciesOf, remembers } from "./legacies";

/*
 * Les récits. Chacun naît d'une situation réelle et cite de vrais acteurs ; son poids monte ou descend avec ce que
 * l'empire a déjà décidé. Ajouter un récit, c'est ajouter une entrée ici et ses textes : aucun autre fichier n'a à
 * changer.
 */

export type CastDraft = Partial<Pick<TaleCast, "kingdomId" | "landId" | "houseId" | "characterId">>;
export interface TaleRule {
  id: TaleId;
  category: StoryCategory;
  /** Première semaine où ce récit peut commencer. */
  from: number;
  /** Vrais acteurs et poids de la situation, ou rien quand le monde ne s'y prête pas. */
  begin(campaign: Campaign): { cast: CastDraft; weight: number } | null;
  first: string;
  stages: Readonly<Record<string, readonly StoryChoice[]>>;
}

const houseOf = ({ families }: Campaign, kinds: readonly HouseKind[] = []): House | undefined =>
  greatHouses(families).filter(({ kind }) => kinds.length === 0 || kinds.includes(kind)).toSorted((a, b) => a.stance - b.stance || a.id.localeCompare(b.id))[0];
const headOf = ({ dynasty }: Campaign, house: House | undefined) => (house && dynasty.characters[house.headId] && isAlive(characterOf(dynasty, house.headId)) ? house.headId : null);
/** Cours connues, de la plus hostile à la plus amie. */
const courtsNear = (campaign: Campaign, hops = 6) => {
  const { realm } = campaign;
  const distances = hopsIn(realm, campaign.capital.provinceId);
  return foreignKingdoms(realm).filter(({ id, capitalId }) => (distances.get(capitalId) ?? 9) <= hops && haveContact(realm, realm.playerId, id))
    .map(({ id }) => ({ id, relation: scoreBetween(campaign, realm.playerId, id) })).toSorted((a, b) => a.relation - b.relation || a.id.localeCompare(b.id));
};
const isFighting = ({ realm }: Campaign, id: KingdomId) => realm.wars.some(({ end, attackers, defenders }) => end === null && (attackers.includes(id) || defenders.includes(id)));

export const TALES: readonly TaleRule[] = [
  {
    id: "crystalConspiracy", category: "economic", from: 14, first: "shortage",
    begin: (campaign) => {
      const house = houseOf(campaign, ["merchant", "noble"]);
      const isScarce = campaign.stocks.crystals < 14 || (summatPlants(campaign).length > 0 && campaign.stocks.crystals < 30);
      return house && isScarce ? { cast: { houseId: house.id, characterId: headOf(campaign, house) }, weight: 3 * (house.stance < 0 ? 1.6 : 1) * (remembers(campaign, "crystalGuild") ? 1.8 : 1) } : null;
    },
    stages: {
      shortage: [
        { id: "inquire", cost: { influence: 10 }, factions: { merchants: -3 }, next: { stage: "trail", weeks: 4 } },
        { id: "buy", cost: { gold: 220 }, gain: { crystals: 5 }, factions: { merchants: 5 }, next: { stage: "emboldened", weeks: 6 } },
        { id: "seize", gain: { crystals: 4 }, factions: { merchants: -10, people: 4 }, house: -10, next: { stage: "trail", weeks: 3 } },
      ],
      trail: [
        { id: "confront", gamble: { attribute: "diplomacy", chance: 0.55, win: { house: -6, legitimacy: 2, next: { stage: "judgement", weeks: 2 } }, lose: { reputation: -3, house: -4, next: { stage: "emboldened", weeks: 4 } } } },
        { id: "watch", cost: { gold: 60 }, legacy: { id: "watchedCourt", weeks: 36 }, next: { stage: "judgement", weeks: 5 } },
        { id: "share", gain: { gold: 150 }, legitimacy: -3, factions: { people: -5 }, house: 8, legacy: { id: "crystalGuild", weeks: 54 } },
      ],
      emboldened: [
        { id: "charter", gain: { gold: 260 }, house: 14, factions: { people: -6, merchants: 4 }, legacy: { id: "crystalGuild", weeks: 90 } },
        { id: "break", cost: { influence: 15 }, factions: { merchants: -8, people: 5 }, house: -12, next: { stage: "judgement", weeks: 3 } },
        { id: "rivals", cost: { gold: 140 }, factions: { merchants: 4 }, house: -12, legacy: { id: "openRoads", weeks: 40 } },
      ],
      judgement: [
        { id: "trial", legitimacy: 3, house: -20, factions: { people: 6, nobility: -6 }, legacy: { id: "cleanLedgers", weeks: 60 } },
        { id: "fine", gain: { gold: 300 }, house: -10, reputation: -2 },
        { id: "pardon", house: 16, opinion: 15, legitimacy: -3, factions: { nobility: 4 }, legacy: { id: "debtOfHonour", weeks: 70 } },
      ],
    },
  },
  {
    id: "successionCrisis", category: "dynastic", from: 20, first: "doubt",
    begin: (campaign) => {
      const { dynasty } = campaign;
      const week = thisWeek(campaign);
      const heir = heirOf(dynasty);
      const ruler = rulerOf(dynasty);
      const rival = everyone(dynasty).filter((person) => person.royal && isAlive(person) && isAdult(person, week) && person.id !== ruler.id && person.id !== heir?.id).toSorted((a, b) => a.opinion - b.opinion || a.id.localeCompare(b.id))[0];
      const isUnsure = !heir || !isAdult(heir, week) || ageAt(ruler, week) >= 48 || ruler.health < 45 || reignOf(dynasty).legitimacy < 45;
      const house = houseOf(campaign);
      return rival && house && isUnsure ? { cast: { characterId: rival.id, houseId: house.id }, weight: 3 * (remembers(campaign, "dividedHouse") ? 2 : 1) * (remembers(campaign, "settledLine") ? 0.3 : 1) * (heir ? 1 : 1.5) } : null;
    },
    stages: {
      doubt: [
        { id: "proclaim", cost: { influence: 12 }, legitimacy: 3, opinion: -12, next: { stage: "bids", weeks: 5 } },
        { id: "entrust", opinion: 14, factions: { army: 5, nobility: -4 }, next: { stage: "bids", weeks: 8 } },
        { id: "silence", legitimacy: -2, factions: { nobility: 3 }, next: { stage: "bids", weeks: 3 } },
      ],
      bids: [
        { id: "oath", gamble: { attribute: "charisma", chance: 0.5, win: { legitimacy: 5, factions: { nobility: 4 }, legacy: { id: "settledLine", weeks: 80 } }, lose: { legitimacy: -4, next: { stage: "showdown", weeks: 3 } } } },
        { id: "estate", cost: { gold: 240 }, opinion: 14, house: 10, legacy: { id: "debtOfHonour", weeks: 60 } },
        { id: "guards", factions: { army: 6, nobility: -8 }, house: -8, next: { stage: "showdown", weeks: 2 } },
      ],
      showdown: [
        { id: "exile", legitimacy: 4, reputation: -5, opinion: -40, house: -16, legacy: { id: "dividedHouse", weeks: 70 } },
        { id: "share", cost: { influence: 10 }, opinion: 25, house: 10, legitimacy: -5, legacy: { id: "settledLine", weeks: 60 } },
        { id: "council", cost: { influence: 20 }, factions: { nobility: 8, priesthood: 6 }, legitimacy: -2, legacy: { id: "charterOfVoices", weeks: 70 } },
      ],
    },
  },
  {
    id: "hiddenHand", category: "diplomatic", from: 24, first: "signs",
    begin: (campaign) => {
      const [court] = courtsNear(campaign);
      return court && court.relation < 2 ? { cast: { kingdomId: court.id }, weight: 2.4 * (remembers(campaign, "foreignShadow", { kingdomId: court.id }) ? 2.2 : 1) * (remembers(campaign, "doubleAgent") ? 0.4 : 1) * (court.relation < -25 ? 1.5 : 1) } : null;
    },
    stages: {
      signs: [
        { id: "guard", cost: { gold: 90 }, factions: { army: 3 }, next: { stage: "trail", weeks: 3 } },
        { id: "bait", cost: { influence: 8 }, gamble: { attribute: "diplomacy", chance: 0.5, win: { insight: 10, next: { stage: "trail", weeks: 2 } }, lose: { next: { stage: "breach", weeks: 3 } } } },
        { id: "ignore", factions: { nobility: 2 }, next: { stage: "breach", weeks: 5 } },
      ],
      trail: [
        { id: "expose", relation: -14, reputation: 5, legitimacy: 2, legacy: { id: "namedRival", weeks: 60 } },
        { id: "trade", relation: 8, gain: { influence: 15 }, factions: { army: -4 }, legacy: { id: "quietChannel", weeks: 50 } },
        { id: "turn", cost: { gold: 120 }, gamble: { attribute: "diplomacy", chance: 0.5, win: { insight: 25, legacy: { id: "doubleAgent", weeks: 70 } }, lose: { relation: -10, reputation: -2, legacy: { id: "foreignShadow", weeks: 30 } } } },
      ],
      breach: [
        { id: "retaliate", relation: -18, reputation: -3, factions: { army: 7, merchants: -4 }, legacy: { id: "namedRival", weeks: 70 } },
        { id: "repair", cost: { stone: 120 }, satisfaction: 3, factions: { people: 5, army: -3 }, legacy: { id: "foreignShadow", weeks: 40 } },
        { id: "demand", cost: { influence: 15 }, gamble: { attribute: "charisma", chance: 0.45, win: { gain: { gold: 260 }, relation: -4, prestige: 4 }, lose: { relation: -10, reputation: -3, legacy: { id: "foreignShadow", weeks: 30 } } } },
      ],
    },
  },
  {
    id: "summatScandal", category: "summat", from: 24, first: "leak",
    begin: (campaign) => {
      const { industry, covert } = campaign;
      const leaked = industry.history.reduce((sum, week) => sum + week.leaked, 0);
      const strict = courtsNear(campaign, 9).find(({ id }) => isForbidden(lawOf(campaign, id)));
      const house = houseOf(campaign, ["merchant"]) ?? houseOf(campaign);
      if (!strict || !house || (leaked < 1 && covert.done === 0)) return null;
      return { cast: { kingdomId: strict.id, houseId: house.id, characterId: headOf(campaign, house) }, weight: 3 * (industry.networks === "tolerate" ? 2 : industry.networks === "crackdown" ? 0.6 : 1) * (remembers(campaign, "summatStain") ? 1.8 : 1) * (remembers(campaign, "cleanLedgers") ? 0.5 : 1) };
    },
    stages: {
      leak: [
        { id: "audit", cost: { influence: 8, gold: 80 }, factions: { merchants: -4 }, next: { stage: "hearing", weeks: 3 } },
        { id: "smother", cost: { gold: 150 }, reputation: -2, suspicion: 10, next: { stage: "hearing", weeks: 6 } },
        { id: "admit", reputation: 4, prestige: -4, relation: 6, factions: { merchants: -5 }, next: { stage: "reform", weeks: 3 } },
      ],
      hearing: [
        { id: "nameHouse", house: -18, opinion: -20, relation: 6, factions: { people: 6 }, suspicion: -15, legacy: { id: "cleanLedgers", weeks: 45 } },
        { id: "takeBlame", legitimacy: -4, reputation: 5, house: 12, relation: 4, next: { stage: "reform", weeks: 3 } },
        { id: "blameAbroad", relation: -12, factions: { nobility: 4, merchants: 4 }, suspicion: 14, legacy: { id: "summatStain", weeks: 50 } },
      ],
      reform: [
        { id: "license", cost: { influence: 14 }, factions: { merchants: -7, people: 3 }, suspicion: -18, legacy: { id: "cleanLedgers", weeks: 70 } },
        { id: "profit", gain: { gold: 320 }, reputation: -5, suspicion: 12, factions: { merchants: 6 }, legacy: { id: "summatStain", weeks: 60 } },
        { id: "study", cost: { gold: 120 }, insight: 30, factions: { priesthood: -6 }, suspicion: -5 },
      ],
    },
  },
  {
    id: "frontierRising", category: "political", from: 22, first: "murmurs",
    begin: (campaign) => {
      const { realm } = campaign;
      const wounded = (id: string) => remembers(campaign, "frontierWound", { landId: id });
      const sworn = (id: string) => remembers(campaign, "frontierOath", { landId: id });
      const land = landsOf(realm, realm.playerId).filter((other) => !isPlayerSeat(campaign, other.id) && other.occupierId === null && other.revoltSince === null && (other.stability < 58 || other.integration < 45 || wounded(other.id)))
        .toSorted((a, b) => Number(wounded(b.id)) - Number(wounded(a.id)) || a.stability - b.stability || a.id.localeCompare(b.id))[0];
      if (!land) return null;
      const governor = land.governorId && campaign.dynasty.characters[land.governorId] ? land.governorId : null;
      return { cast: { landId: land.id, characterId: governor }, weight: 3 * (wounded(land.id) ? 2.4 : 1) * (sworn(land.id) ? 0.3 : 1) * (land.stability < 40 ? 1.6 : 1) };
    },
    stages: {
      murmurs: [
        { id: "hear", cost: { gold: 100 }, stability: 8, next: { stage: "demands", weeks: 6 } },
        { id: "garrison", garrison: 60, stability: -3, factions: { army: 4, people: -2 }, next: { stage: "demands", weeks: 4 } },
        { id: "grain", cost: { food: 220 }, stability: 10, factions: { nobility: -3 }, next: { stage: "demands", weeks: 8 } },
      ],
      demands: [
        { id: "charter", cost: { influence: 12 }, stability: 14, integration: -4, factions: { nobility: -8 }, legacy: { id: "frontierOath", weeks: 90 } },
        { id: "refuse", stability: -10, legitimacy: 2, factions: { nobility: 4 }, next: { stage: "night", weeks: 3 } },
        { id: "hostages", stability: 5, reputation: -5, factions: { army: 3, people: -4 }, legacy: { id: "frontierWound", weeks: 70 } },
      ],
      night: [
        { id: "pardon", stability: 14, reputation: 4, factions: { army: -6 }, legacy: { id: "frontierOath", weeks: 50 } },
        { id: "sword", cost: { gold: 90 }, stability: 8, garrison: 80, reputation: -8, factions: { army: 6, people: -5 }, legacy: { id: "frontierWound", weeks: 100 } },
        { id: "divide", cost: { gold: 170 }, integration: 10, stability: 3, factions: { nobility: 5 }, reputation: -2 },
      ],
    },
  },
  {
    id: "greatBreakthrough", category: "scientific", from: 18, first: "anomaly",
    begin: (campaign) => {
      const { research, dynasty } = campaign;
      const scholar = dynasty.court.scholar ?? research.team[0] ?? null;
      return scholar && research.done.length >= 3 && research.current ? { cast: { characterId: scholar }, weight: 1.6 + research.team.length * 0.5 + (remembers(campaign, "openedArchives") ? 1 : 0) + (remembers(campaign, "burntHall") ? -0.8 : 0) } : null;
    },
    stages: {
      anomaly: [
        { id: "fund", cost: { gold: 180 }, opinion: 8, next: { stage: "trial", weeks: 5 } },
        { id: "caution", insight: 12, next: { stage: "trial", weeks: 10 } },
        { id: "temple", factions: { priesthood: 9 }, opinion: -12, insight: 5 },
      ],
      trial: [
        { id: "push", gamble: { attribute: "scholarship", chance: 0.5, win: { prestige: 8, insight: 40, next: { stage: "harvest", weeks: 3 } }, lose: { satisfaction: -5, opinion: -8, legacy: { id: "burntHall", weeks: 36 } } } },
        { id: "slow", cost: { gold: 120 }, insight: 18, next: { stage: "harvest", weeks: 6 } },
        { id: "close", gain: { influence: 10 }, opinion: -16, factions: { priesthood: 4 } },
      ],
      harvest: [
        { id: "fields", factions: { people: 5, army: -3 }, legacy: { id: "greenCanals", weeks: 100 } },
        { id: "forges", factions: { army: 5, priesthood: -4 }, legacy: { id: "greatEngine", weeks: 100 } },
        { id: "open", prestige: 8, reputation: 4, factions: { priesthood: -5, nobility: -3 }, legacy: { id: "openedArchives", weeks: 80 } },
      ],
    },
  },
  {
    id: "rivalThrone", category: "diplomatic", from: 16, first: "snub",
    begin: (campaign) => {
      const court = courtsNear(campaign).find(({ id, relation }) => relation < 18 && !remembers(campaign, "honouredRival", { kingdomId: id }) && !isFighting(campaign, id));
      return court ? { cast: { kingdomId: court.id }, weight: 2.4 * (remembers(campaign, "namedRival", { kingdomId: court.id }) ? 2 : 1) } : null;
    },
    stages: {
      snub: [
        { id: "answer", prestige: 3, relation: -6, factions: { nobility: 3 }, next: { stage: "contest", weeks: 5 } },
        { id: "gift", cost: { gold: 140 }, relation: 8, factions: { nobility: -2 }, next: { stage: "contest", weeks: 8 } },
        { id: "ignore", prestige: -3, reputation: 2, next: { stage: "contest", weeks: 4 } },
      ],
      contest: [
        { id: "patron", cost: { gold: 220 }, prestige: 7, relation: -5, reputation: 3, next: { stage: "reckoning", weeks: 5 } },
        { id: "games", gamble: { attribute: "charisma", chance: 0.5, win: { prestige: 8, relation: 6, next: { stage: "reckoning", weeks: 5 } }, lose: { prestige: -6, relation: 2, next: { stage: "reckoning", weeks: 4 } } } },
        { id: "yield", relation: 9, prestige: -5, factions: { merchants: 4, army: -4 }, legacy: { id: "honouredRival", weeks: 50 } },
      ],
      reckoning: [
        { id: "feud", relation: -12, factions: { army: 7, nobility: 5, merchants: -4 }, prestige: 4, legacy: { id: "namedRival", weeks: 80 } },
        { id: "friendship", cost: { influence: 18 }, relation: 14, factions: { nobility: -6 }, legacy: { id: "honouredRival", weeks: 90 } },
        { id: "wager", relation: 4, factions: { merchants: 8, priesthood: -5 }, legacy: { id: "openRoads", weeks: 40 } },
      ],
    },
  },
  {
    id: "tariffWar", category: "economic", from: 20, first: "tariffs",
    begin: (campaign) => {
      const { realm, trade, economy } = campaign;
      const partners = new Set([...activeTreaties(realm, realm.playerId).filter(({ kind }) => kind === "trade").flatMap(({ parties }) => parties), ...economy.routes.filter(({ status }) => status === "active").map(({ partner }) => partner as KingdomId | null)]);
      const court = courtsNear(campaign, 9).find(({ id }) => partners.has(id) && !isFighting(campaign, id));
      return court && (trade.routes.length > 0 || partners.size > 0) ? { cast: { kingdomId: court.id }, weight: 2.6 * (remembers(campaign, "tariffWall") ? 1.6 : 1) * (remembers(campaign, "honouredRival", { kingdomId: court.id }) ? 0.4 : 1) } : null;
    },
    stages: {
      tariffs: [
        { id: "match", relation: -8, factions: { nobility: 4, merchants: -4 }, legacy: { id: "tariffWall", weeks: 12 }, next: { stage: "squeeze", weeks: 5 } },
        { id: "envoys", cost: { influence: 10 }, relation: 3, next: { stage: "squeeze", weeks: 7 } },
        { id: "absorb", cost: { gold: 140 }, factions: { merchants: 9 }, next: { stage: "squeeze", weeks: 4 } },
      ],
      squeeze: [
        { id: "redirect", cost: { gold: 170 }, relation: -4, legacy: { id: "openRoads", weeks: 60 } },
        { id: "crack", gamble: { attribute: "administration", chance: 0.5, win: { gain: { gold: 240 }, relation: -4, next: { stage: "settlement", weeks: 4 } }, lose: { factions: { merchants: -8 }, legacy: { id: "tariffWall", weeks: 24 }, next: { stage: "settlement", weeks: 3 } } } },
        { id: "yield", relation: 10, prestige: -3, factions: { nobility: -4 }, gain: { influence: 6 } },
      ],
      settlement: [
        { id: "treaty", cost: { influence: 14 }, relation: 12, factions: { merchants: 6, nobility: -4 }, legacy: { id: "openRoads", weeks: 50 } },
        { id: "indemnity", gain: { gold: 220 }, relation: -12, factions: { nobility: 4 }, legacy: { id: "namedRival", weeks: 40 } },
        { id: "handshake", relation: 5, reputation: 2, prestige: -3, factions: { merchants: 2, nobility: -2 } },
      ],
    },
  },
  {
    id: "newcomers", category: "population", from: 12, first: "arrivals",
    begin: (campaign) => {
      const { realm, story, economy } = campaign;
      const isTroubled = (id: KingdomId) => isFighting(campaign, id) || story.legacies.some(({ holder, kind }) => holder === id && (kind === "hungryCourt" || kind === "restlessLands"));
      const court = courtsNear(campaign, 8).find(({ id }) => isTroubled(id) && id !== realm.playerId);
      return court && economy.satisfaction >= 48 ? { cast: { kingdomId: court.id }, weight: 2.6 * (remembers(campaign, "newQuarter") ? 1.5 : 1) * (remembers(campaign, "closedGates") ? 0.4 : 1) } : null;
    },
    stages: {
      arrivals: [
        { id: "welcome", cost: { food: 260 }, residents: 400, reputation: 5, factions: { people: -5, priesthood: 3 }, next: { stage: "quarter", weeks: 6 } },
        { id: "choose", residents: 160, insight: 8, reputation: -2, next: { stage: "quarter", weeks: 8 } },
        { id: "refuse", reputation: -5, factions: { nobility: 3, people: 3 }, legacy: { id: "closedGates", weeks: 50 } },
      ],
      quarter: [
        { id: "build", cost: { gold: 160, stone: 160 }, factions: { people: 4 }, legacy: { id: "newQuarter", weeks: 100 }, next: { stage: "generation", weeks: 14 } },
        { id: "levy", factions: { army: 9, people: -4 }, reputation: -4, next: { stage: "generation", weeks: 9 } },
        { id: "leave", satisfaction: -4, factions: { people: -5, merchants: 4 }, next: { stage: "generation", weeks: 6 } },
      ],
      generation: [
        { id: "seat", factions: { people: 8, nobility: -7 }, legacy: { id: "charterOfVoices", weeks: 70 } },
        { id: "home", cost: { gold: 120 }, residents: -250, relation: 9, factions: { nobility: 3 } },
        { id: "tax", gain: { gold: 200 }, factions: { people: -8 }, reputation: -3 },
      ],
    },
  },
  {
    id: "whisperingCourt", category: "political", from: 18, first: "petition",
    begin: (campaign) => {
      const { factions } = campaign.realm;
      const house = houseOf(campaign, ["noble", "political", "religious"]) ?? houseOf(campaign);
      const anger = [factions.nobility, factions.priesthood].filter(({ satisfaction }) => satisfaction < 46).length;
      return house && (anger > 0 || house.stance < -10) ? { cast: { houseId: house.id, characterId: headOf(campaign, house) }, weight: 2 + anger * (remembers(campaign, "ironWill") ? 1.8 : 1) * (remembers(campaign, "charterOfVoices") ? 0.4 : 1) } : null;
    },
    stages: {
      petition: [
        { id: "receive", cost: { influence: 8 }, factions: { nobility: 6 }, house: 4, next: { stage: "ballot", weeks: 4 } },
        { id: "refuse", legitimacy: 2, factions: { nobility: -8, priesthood: -3 }, house: -8, next: { stage: "ballot", weeks: 3 } },
        { id: "purchase", cost: { gold: 190 }, house: 12, reputation: -3, next: { stage: "ballot", weeks: 7 } },
      ],
      ballot: [
        { id: "concede", factions: { nobility: 10, priesthood: 6, people: 3 }, legitimacy: -5, legacy: { id: "charterOfVoices", weeks: 90 } },
        { id: "dissolve", factions: { nobility: -14, army: 6 }, legitimacy: 4, house: -14, legacy: { id: "ironWill", weeks: 70 }, next: { stage: "aftermath", weeks: 6 } },
        { id: "arbitrate", gamble: { attribute: "diplomacy", chance: 0.55, win: { factions: { nobility: 5, priesthood: 5, people: 4 }, legitimacy: 3 }, lose: { factions: { nobility: -6 }, legitimacy: -3, next: { stage: "aftermath", weeks: 4 } } } },
      ],
      aftermath: [
        { id: "amnesty", house: 14, opinion: 12, reputation: 4, factions: { army: -5 }, legitimacy: -1 },
        { id: "confiscate", gain: { gold: 320 }, house: -24, factions: { people: 4, nobility: -5 }, reputation: -5, legacy: { id: "dividedHouse", weeks: 45 } },
        { id: "spies", cost: { gold: 70 }, factions: { nobility: -3 }, legacy: { id: "watchedCourt", weeks: 60 } },
      ],
    },
  },
  {
    id: "veterans", category: "military", from: 20, first: "homecoming",
    begin: (campaign) => {
      const { realm } = campaign;
      const week = thisWeek(campaign);
      const recent = realm.wars.some(({ end, attackers, defenders }) => end !== null && week - end <= 30 && (attackers.includes(realm.playerId) || defenders.includes(realm.playerId)));
      if (!recent && menOf(realm, realm.playerId) < 700) return null;
      const land = landsOf(realm, realm.playerId).filter(({ id, occupierId }) => !isPlayerSeat(campaign, id) && occupierId === null).toSorted((a, b) => a.population - b.population || a.id.localeCompare(b.id))[0];
      return { cast: { landId: land?.id ?? null, characterId: campaign.dynasty.court.commander }, weight: (recent ? 4 : 1.2) * (remembers(campaign, "forgottenVeterans") ? 1.8 : 1) * (remembers(campaign, "veteransSettled") ? 0.4 : 1) };
    },
    stages: {
      homecoming: [
        { id: "promise", cost: { gold: 100 }, factions: { army: 9, nobility: -4 }, next: { stage: "camp", weeks: 8 } },
        { id: "pay", cost: { gold: 260 }, factions: { army: 13, people: 2 }, prestige: 2 },
        { id: "thanks", factions: { army: -8, merchants: 3 }, next: { stage: "camp", weeks: 4 } },
      ],
      camp: [
        { id: "settle", cost: { food: 240 }, stability: 6, garrison: 60, factions: { people: -4, army: 5 }, legacy: { id: "veteransSettled", weeks: 90 } },
        { id: "watchmen", cost: { gold: 90 }, satisfaction: -3, factions: { army: 6, people: -4 }, legacy: { id: "ironWill", weeks: 45 } },
        { id: "disband", gain: { gold: 90 }, factions: { army: -12, nobility: 3 }, reputation: -4, legacy: { id: "forgottenVeterans", weeks: 60 } },
      ],
    },
  },
  {
    // Les ateliers tournent avec trop peu de bras ou trop peu de joie : ceux qui restent finissent par le dire.
    id: "workshopStrike", category: "population", from: 12, first: "gathering",
    begin: (campaign) => {
      const { economy, capital, dynasty } = campaign;
      const staff = staffPlan(campaign, memsesId(campaign));
      const missing = staff.short.workers + staff.short.artisans;
      const hasWorks = capital.buildings.some(({ type, level }) => level > 0 && (type === "workshop" || type === "foundry" || type === "quarry")) || summatPlants(campaign).length > 0;
      if (!hasWorks || (economy.satisfaction >= 52 && missing < 10)) return null;
      return { cast: { characterId: dynasty.court.treasurer ?? dynasty.court.architect }, weight: 2.4 * (economy.satisfaction < 42 ? 1.6 : 1) * (remembers(campaign, "brokenTools") ? 1.8 : 1) * (remembers(campaign, "guildOath") ? 0.3 : 1) };
    },
    stages: {
      gathering: [
        { id: "wages", cost: { gold: 180 }, satisfaction: 5, factions: { people: 6, nobility: -3 }, next: { stage: "table", weeks: 7 } },
        { id: "dues", gain: { influence: 6 }, factions: { merchants: 7, people: 2, nobility: -5 }, next: { stage: "table", weeks: 5 } },
        { id: "suppress", satisfaction: -4, legitimacy: -2, factions: { army: 4, people: -9 }, next: { stage: "night", weeks: 3 } },
      ],
      table: [
        { id: "guild", cost: { influence: 12 }, factions: { people: 6, merchants: -5 }, legacy: { id: "guildOath", weeks: 90 } },
        { id: "arbiter", gamble: { attribute: "administration", chance: 0.55, win: { satisfaction: 4, legitimacy: 2, factions: { merchants: 3, people: 3 } }, lose: { satisfaction: -3, next: { stage: "night", weeks: 3 } } } },
        { id: "contracts", gain: { gold: 140 }, factions: { merchants: 6, people: -6 }, legacy: { id: "brokenTools", weeks: 36 } },
      ],
      night: [
        { id: "leaders", cost: { gold: 110 }, satisfaction: 6, factions: { people: 7, army: -5 }, reputation: 3 },
        { id: "arrest", satisfaction: -5, legitimacy: 3, factions: { army: 5, people: -8 }, legacy: { id: "brokenTools", weeks: 60 } },
        { id: "newHands", cost: { food: 200 }, residents: 220, factions: { merchants: 5, people: -6 }, reputation: -3 },
      ],
    },
  },
  {
    // Une armée loin de chez elle, dont les vivres baissent vraiment.
    id: "distantArmy", category: "military", from: 10, first: "thinRations",
    begin: (campaign) => {
      const { realm } = campaign;
      const army = Object.values(realm.armies).filter(({ kingdomId, supply, landId }) => kingdomId === realm.playerId && supply < 52 && realm.lands[landId]!.ownerId !== realm.playerId).toSorted((a, b) => a.supply - b.supply || a.id.localeCompare(b.id))[0];
      return army ? { cast: { characterId: army.commanderId }, weight: 5 * (army.supply < 30 ? 1.6 : 1) * (remembers(campaign, "forgottenVeterans") ? 1.4 : 1) } : null;
    },
    stages: {
      thinRations: [
        { id: "convoy", cost: { food: 240, gold: 60 }, supply: 30, factions: { army: 6 }, next: { stage: "homeward", weeks: 9 } },
        { id: "forage", supply: 20, reputation: -5, morale: -3, factions: { people: -2 }, next: { stage: "homeward", weeks: 7 } },
        { id: "endure", morale: -12, factions: { army: -7, merchants: 3 }, next: { stage: "defiance", weeks: 3 } },
      ],
      defiance: [
        { id: "pay", cost: { gold: 200 }, morale: 18, factions: { army: 9, nobility: -3 }, next: { stage: "homeward", weeks: 6 } },
        { id: "example", morale: 6, legitimacy: 2, factions: { army: -9 }, reputation: -3, legacy: { id: "ironWill", weeks: 36 } },
        { id: "speech", gamble: { attribute: "charisma", chance: 0.5, win: { morale: 16, prestige: 5, factions: { army: 6 } }, lose: { morale: -8, legitimacy: -3, factions: { army: -5 }, legacy: { id: "forgottenVeterans", weeks: 40 } } } },
      ],
      homeward: [
        { id: "stores", cost: { stone: 140, gold: 80 }, supply: 15, factions: { army: 5, merchants: 2 }, prestige: 2 },
        { id: "songs", prestige: 6, factions: { army: 4, priesthood: -4 }, reputation: 2 },
        { id: "accounts", gain: { gold: 120 }, factions: { nobility: 4, army: -7 }, legitimacy: 1 },
      ],
    },
  },
  {
    // Une usine de Summat s'arrête faute de Summ ou de cristaux.
    id: "thinHarvest", category: "summat", from: 18, first: "emptyVats",
    begin: (campaign) => {
      const starved = planPlants(campaign).some(({ status }) => status === "noSumm" || status === "noCrystals" || status === "slowed");
      const house = houseOf(campaign, ["merchant", "political"]) ?? houseOf(campaign);
      return starved && house ? { cast: { houseId: house.id, characterId: campaign.dynasty.court.scholar }, weight: 3 * (remembers(campaign, "crystalGuild") ? 1.5 : 1) * (remembers(campaign, "greenCanals") ? 0.6 : 1) } : null;
    },
    stages: {
      emptyVats: [
        { id: "purchase", cost: { gold: 240 }, gain: { crystals: 6 }, factions: { merchants: 5 }, next: { stage: "reserves", weeks: 8 } },
        { id: "study", cost: { gold: 90 }, insight: 16, factions: { priesthood: -3 }, next: { stage: "reserves", weeks: 6 } },
        { id: "furlough", satisfaction: -3, gain: { gold: 80 }, factions: { people: -5 }, next: { stage: "reserves", weeks: 4 } },
      ],
      reserves: [
        { id: "crownStock", cost: { stone: 160, influence: 8 }, factions: { merchants: -5, army: 3 }, legacy: { id: "cleanLedgers", weeks: 50 } },
        { id: "houseContract", gain: { gold: 180 }, house: 12, factions: { people: -4 }, legacy: { id: "crystalGuild", weeks: 45 } },
        { id: "fieldsFirst", cost: { water: 140, gold: 100 }, factions: { people: 5, merchants: -2 }, legacy: { id: "greenCanals", weeks: 45 } },
      ],
    },
  },
  {
    // Un royaume qui vit du Summat de Nephar réagit quand les livraisons se ferment.
    id: "closedDepots", category: "summat", from: 20, first: "embassy",
    begin: (campaign) => {
      const { statecraft, industry, day, realm } = campaign;
      const [needy] = dependants(campaign).filter(({ id, dependency }) => dependency.score >= 15 && haveContact(realm, realm.playerId, id) && !isFighting(campaign, id));
      const isClosed = needy && (industry.policy === "strict" || industry.policy === "quotas" || statecraft.bans.some(({ target, until }) => (target === needy.id || target === "all") && until > day));
      return needy && isClosed ? { cast: { kingdomId: needy.id }, weight: 3.4 * (needy.dependency.score >= 45 ? 1.6 : 1) * (remembers(campaign, "namedRival", { kingdomId: needy.id }) ? 1.4 : 1) } : null;
    },
    stages: {
      embassy: [
        { id: "ease", relation: 10, prestige: -3, gain: { gold: 160 }, factions: { merchants: 5, nobility: -3 }, legacy: { id: "honouredRival", weeks: 45 } },
        { id: "price", gain: { gold: 260 }, relation: -8, reputation: -2, next: { stage: "answer", weeks: 6 } },
        { id: "firm", prestige: 4, relation: -12, factions: { army: 4, merchants: -6 }, next: { stage: "answer", weeks: 4 } },
      ],
      answer: [
        { id: "envoys", cost: { influence: 16 }, relation: 14, factions: { nobility: -3 }, legacy: { id: "quietChannel", weeks: 45 } },
        { id: "smugglers", suspicion: -12, relation: -6, factions: { army: 5, merchants: -5 }, cost: { gold: 90 }, legacy: { id: "cleanLedgers", weeks: 40 } },
        { id: "leverage", gamble: { attribute: "diplomacy", chance: 0.5, win: { gain: { influence: 22 }, prestige: 5, relation: -3 }, lose: { relation: -14, legacy: { id: "namedRival", weeks: 50 } } } },
      ],
    },
  },
];

export const TALE_IDS = TALES.map(({ id }) => id);
export const taleRule = (id: TaleId): TaleRule => TALES.find((rule) => rule.id === id)!;
/** Une trace favorable pèse-t-elle encore ? Sert aux conseillers comme aux écrans. */
export const activeLegacies = (campaign: Campaign) => legaciesOf(campaign).toSorted((a, b) => b.since - a.since);
