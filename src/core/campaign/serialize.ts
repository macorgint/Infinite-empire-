import { DAYS_PER_WEEK, weekOf } from "@/core/calendar";
import { buildingDefinition, BUILDING_TYPES, CAPITAL_STAGES } from "@/core/capital";
import { createDynasty, isSoundDynasty } from "@/core/dynasty";
import { packChronicle } from "@/core/annals";
import { packPeople } from "@/core/lineage/state";
import { packWorks } from "@/core/cities/state";
import { MODIFIERS, OBJECTIVES, RESOURCE_IDS, capacitiesOf, createEconomy, eventDefinition, heritageFor } from "@/core/economy";
import { createAtlas, redress } from "@/core/atlas";
import { isSoundExploration, shroudWorld } from "@/core/exploration";
import { foundHouses, isSoundFamilies } from "@/core/families";
import { EMPTY_JOURNAL, isSoundJournal } from "@/core/journal";
import { createRealm, isSoundRealm } from "@/core/realm";
import { UNTAUGHT, isSoundResearch } from "@/core/research/state";
import { techsForLevel } from "@/core/research/technologies";
import { NO_COVERT, isSoundCovert } from "@/core/covert/state";
import { NO_AIMS, isSoundAims } from "@/core/aims/state";
import { NO_TRADE, isSoundTrade } from "@/core/trade/state";
import { NEW_CLOCK, isSoundClock } from "@/core/simulation/clock";
import type { Campaign, World } from "@/core/types";
import { renameCapital } from "@/core/world/capital";
import { enlarge, keepArms } from "./migrations/v10";
import { civilize, equipRoutes, foresee, mend } from "./migrations/v11";
import { foreseeStatecraft, mendStatecraft, modernise } from "./migrations/v12";
import { foreseeStory, mendStory } from "./migrations/v13";
import { deepen, foreseeLineage, mendLineage } from "./migrations/v15";
import { revive } from "./migrations/v16";
import { CAMPAIGN_FORMAT, STARTING_EMPIRE, landOf } from "./start";

export interface DecodedCampaign {
  campaign: Campaign;
  /** Partie d'avant les royaumes vivants : le joueur doit apprendre ce qui a changé. */
  isUpgraded: boolean;
  /** Partie d'avant le temps continu : rien ne s'y perd, mais le jeu ne se joue plus pareil. */
  isAwakened: boolean;
  /** Partie d'avant la version 10 : la diplomatie, l'armée et le commerce ont grandi autour d'elle. */
  isEnlarged: boolean;
  /** Partie d'avant la version 11 : des villes, des routes et une industrie entrent dans le même monde. */
  isCivilized: boolean;
  /** Partie d'avant la version 12 : la main-d'œuvre, la grande diplomatie et le renseignement rejoignent le même monde. */
  isModernised: boolean;
  /** Partie d'avant la version 13 : un niveau, des récits, un historien et un Conseil la rejoignent. */
  isEnlivened: boolean;
  /** Partie d'avant la version 15 : les âges, les lignées et les cours étrangères la rejoignent. */
  isDeepened: boolean;
  /** Partie d'avant la version 16 : les royaumes, les logements et les leçons ont grandi autour d'elle. */
  isRevived: boolean;
  /** Une section abîmée a été refaite sans toucher au reste. */
  isMended: boolean;
}

const FORMATS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, CAMPAIGN_FORMAT];

/** Relit une partie sauvegardée ; lève une erreur si elle est abîmée ou d'un autre monde. */
export function decodeCampaign(text: string, world: World): DecodedCampaign {
  const raw = JSON.parse(renameCapital(text)) as Campaign;
  const format = raw?.format;
  if (!FORMATS.includes(format)) throw new Error(`Format de partie inconnu : ${format}`);
  const first = mend(foresee(foreseeStory(foreseeStatecraft(foreseeLineage(format < 7 ? enlarge(raw) : raw)))));
  const second = mendStatecraft(first.campaign);
  const third = mendStory(second.campaign);
  const { campaign: saved, lostAges, lostLineage } = mendLineage(third.campaign);
  const isRebuilt = first.isMended || second.isMended || third.isMended;
  if (saved.worldSeed !== world.seed) throw new Error("Cette partie appartient à un autre monde");
  const isSoundSave =
    isSound(saved, format === 1) && (format < 3 || isSoundDynasty(saved.dynasty)) && (format < 4 || isSoundRealm(saved.realm, saved)) &&
    (format < 5 || isSoundExploration(saved.exploration, saved, format)) && (format < 6 || isSoundLiving(saved));
  if (!isSoundSave) throw new Error("La partie sauvegardée est abîmée");
  const isDeepened = format < 11;
  const flags = {
    isUpgraded: format < 4, isAwakened: format < 6, isEnlarged: format < 7, isCivilized: format < 8, isModernised: format < 9, isEnlivened: format < 10, isDeepened, isRevived: format < CAMPAIGN_FORMAT,
    isMended: isRebuilt || (!isDeepened && (lostAges || lostLineage)),
  };
  const campaign = deepen(bringForward(saved, world, format, isRebuilt), { ages: isDeepened || lostAges, lineage: isDeepened || lostLineage });
  return { campaign: flags.isRevived ? revive(campaign) : campaign, ...flags };
}

/** Mène une partie jusqu'à la version 13. La carte se rhabille avec les villes et les routes que la partie a bâties. */
function bringForward(saved: Campaign, world: World, format: number, isMended: boolean): Campaign {
  const atlas = createAtlas(world);
  if (format < 6) return modernise(civilize(keepArms(awaken({ ...upgrade(withLivingParts(saved), world), atlas }))));
  const current: Campaign = { ...saved, format: CAMPAIGN_FORMAT, atlas };
  if (format === 6) return modernise(civilize(keepArms(current)));
  if (format === 7) return modernise(civilize(current));
  const campaign = redress(current);
  if (format === 8) return modernise(isMended ? equipRoutes(campaign) : campaign);
  return isMended ? modernise(equipRoutes(campaign)) : campaign;
}

/** Mène une ancienne partie jusqu'au format 5, sans rien lui retirer. */
function upgrade(saved: Campaign, world: World): Campaign {
  const { format } = saved;
  if (format === 5) return saved;
  // Avant l'exploration, la carte montrait tout : le monde entier compte comme parcouru.
  const charted = (campaign: Campaign): Campaign => ({ ...campaign, exploration: { ...campaign.exploration, surveyed: Object.keys(campaign.realm.lands), exhausted: [] } });
  if (format === 4) return charted(saved);
  const ruled = format === 3 ? saved : addDynasty(saved);
  return charted(addRealm(format === 1 ? addEconomy(ruled, world) : ruled, world));
}

/** Sections que les anciennes parties n'avaient pas et que les calculs de l'économie lisent. */
const withLivingParts = (saved: Campaign): Campaign => ({
  ...saved, capital: { ...saved.capital, boons: {} }, research: UNTAUGHT, trade: NO_TRADE, covert: NO_COVERT, aims: NO_AIMS, exploration: { ...saved.exploration, exhausted: saved.exploration?.exhausted ?? [], mines: [], discoveries: [], mysteries: [], expeditions: [] },
});

/** Ajoute le temps continu et les systèmes vivants à une partie du format 5. Elle s'ouvre en pause, au jour où elle s'était arrêtée. */
const awaken = (campaign: Campaign): Campaign =>
  shroudWorld({ ...campaign, ...foundHouses(campaign.dynasty, campaign.worldSeed, weekOf(campaign.day)), format: CAMPAIGN_FORMAT, clock: NEW_CLOCK, journal: EMPTY_JOURNAL, economy: { ...campaign.economy, finished: [] } });

const isSoundLiving = ({ clock, journal, economy, families, dynasty, realm, research, trade, covert, aims }: Campaign): boolean =>
  isSoundAims(aims) && isSoundTrade(trade, { dynasty, realm }) && isSoundCovert(covert, { dynasty, realm }) &&
  isSoundResearch(research, dynasty.characters) && isSoundFamilies(families, { dynasty, realm }) && isSoundClock(clock) && isSoundJournal(journal) && Array.isArray(economy.finished);

const isAmount = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

function isSound({ format, capital, stocks, day, nextId, economy }: Campaign, isOld: boolean): boolean {
  const resources = isOld ? RESOURCE_IDS.filter((id) => id !== "water") : RESOURCE_IDS;
  const numbers = [day, nextId, capital.population, capital.land.fertility, ...resources.map((id) => stocks[id])];
  const isCitySound =
    numbers.every(isAmount) &&
    CAPITAL_STAGES.some(({ level }) => level === capital.level) &&
    capital.buildings.every(
      ({ type, level }) => BUILDING_TYPES.includes(type) && level >= 0 && level <= buildingDefinition(type).maxLevel + techsForLevel(type).length,
    );
  if (!isCitySound || isOld) return isCitySound;
  const known = OBJECTIVES.map(({ id }) => id);
  return (
    // Avant le temps continu, une partie s'arrêtait toujours entre deux semaines.
    (format >= 6 ? Number.isInteger(day) : day % DAYS_PER_WEEK === 0) &&
    isAmount(capital.land.water.availability) &&
    isAmount(economy.satisfaction) &&
    Object.values(economy.streaks).every(isAmount) &&
    Object.values(economy.market.pressure).every(Number.isFinite) &&
    Object.values(economy.book).every(Number.isFinite) &&
    economy.modifiers.every(({ id }) => id in MODIFIERS) &&
    economy.completed.every((id) => known.includes(id)) &&
    (economy.event === null || eventDefinition(economy.event) !== undefined)
  );
}

/**
 * Partie d'avant les royaumes : la ville, l'économie et la dynastie ne changent pas. Le monde
 * qui l'entoure s'éveille à la semaine en cours, comme au premier jour d'une partie neuve.
 */
function addRealm(old: Omit<Campaign, "realm">, world: World): Campaign {
  const { economy } = old;
  const { report } = economy;
  const campaign = {
    ...old,
    format: CAMPAIGN_FORMAT,
    economy: { ...economy, book: { ...economy.book, realm: 0 }, report: report && { ...report, book: { ...report.book, realm: 0 } } },
  };
  return { ...campaign, realm: createRealm(world, campaign, weekOf(campaign.day)) };
}

/** Partie d'avant la dynastie : tout est gardé, et Kherune en prend la tête comme si elle l'avait fondée. */
function addDynasty(old: Campaign): Campaign {
  const week = weekOf(Math.ceil(old.day / DAYS_PER_WEEK) * DAYS_PER_WEEK);
  const works = old.capital.buildings.reduce((sum, { level }) => sum + level, 0) - STARTING_EMPIRE.buildings.length;
  return { ...old, format: CAMPAIGN_FORMAT, dynasty: createDynasty(old.worldSeed, week, old.capital, Math.max(0, works)) };
}

/**
 * Partie d'avant l'économie : le monde, la ville, les réserves et les chantiers sont gardés.
 * Elle reçoit de l'eau, des comptes neufs et, si la ville a grandi, l'apport de ses anciens ouvrages.
 */
function addEconomy(old: Campaign, world: World): Campaign {
  const stocks = Object.fromEntries(
    RESOURCE_IDS.map((id) => [id, Math.floor(old.stocks[id] ?? STARTING_EMPIRE.stocks[id])]),
  ) as Record<(typeof RESOURCE_IDS)[number], number>;
  const capital = { ...old.capital, population: Math.round(old.capital.population), land: landOf(world, old.capital.provinceId) };
  // Une ville plus grande que Memses au premier jour a des citernes à moitié pleines.
  stocks.water = Math.max(stocks.water, Math.round(capacitiesOf(capital).water / 2));
  const campaign: Campaign = {
    ...old,
    format: CAMPAIGN_FORMAT,
    // La semaine entamée est offerte.
    day: Math.ceil(old.day / DAYS_PER_WEEK) * DAYS_PER_WEEK,
    stocks,
    capital,
    economy: createEconomy(stocks.gold),
  };
  return { ...campaign, economy: { ...campaign.economy, heritage: heritageFor(campaign) } };
}

/** La géographie vient du monde : elle ne se sauvegarde pas une seconde fois. */
export const encodeCampaign = (campaign: Campaign): string => JSON.stringify({ ...campaign, cities: packWorks(campaign.cities), ...packPeople({ lineage: campaign.lineage, realm: campaign.realm, dynasty: packChronicle(campaign.dynasty) }), atlas: undefined });

