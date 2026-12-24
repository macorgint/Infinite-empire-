import { WEEKS_PER_SEASON, dateOf, weekOf } from "@/core/calendar";
import type { Campaign, EconomicEvent, EconomicEventId } from "@/core/types";

interface EventRule extends EconomicEvent {
  weight: number;
  /** Lien avec le monde et l'état de l'empire : un événement n'arrive que s'il a un sens. */
  when?: (campaign: Campaign) => boolean;
}

const hasBuilding = (type: string) => ({ capital }: Campaign) => capital.buildings.some((building) => building.type === type && building.level > 0);
const season = ({ day }: Campaign) => dateOf(day).season;
const richness = ({ capital }: Campaign, id: string) => capital.land.minerals.find((mineral) => mineral.id === id)?.richness ?? 0;

/**
 * Bibliothèque d'événements. Pour en ajouter un : une entrée ici, ses textes dans
 * `i18n/economyTexts.ts`. Chaque événement garde au moins un choix gratuit.
 */
export const EVENTS: readonly EventRule[] = [
  {
    id: "harvest", category: "works", tone: "good", weight: 3,
    when: (campaign) => season(campaign) === "harvest",
    choices: [
      { id: "store", gain: { food: 350 } },
      { id: "feast", gain: { food: 120 }, modifiers: [{ id: "feast", weeks: 5 }] },
      { id: "sell", gain: { gold: 150 } },
    ],
  },
  {
    id: "spring", category: "omen", tone: "good", weight: 2, once: true,
    when: ({ capital, day }) => capital.land.water.availability >= 25 && weekOf(day) >= 6,
    choices: [
      { id: "tap", cost: { gold: 180, stone: 80 }, modifiers: [{ id: "hiddenSpring", weeks: null }] },
      { id: "bless", gain: { influence: 25, water: 200 } },
    ],
  },
  {
    id: "caravan", category: "trade", tone: "offer", weight: 3,
    choices: [
      { id: "crystals", cost: { gold: 130 }, gain: { crystals: 4 } },
      { id: "grain", cost: { food: 260 }, gain: { gold: 160 } },
      { id: "toll", gain: { gold: 45 } },
    ],
  },
  {
    id: "rockfall", category: "works", tone: "bad", weight: 2,
    choices: [
      { id: "clear", cost: { gold: 110 } },
      { id: "wait", modifiers: [{ id: "rockfall", weeks: 5 }] },
    ],
  },
  {
    id: "foodDemand", category: "trade", tone: "good", weight: 2,
    choices: [
      { id: "stalls", modifiers: [{ id: "demandFood", weeks: 5 }] },
      { id: "gift", cost: { food: 220 }, gain: { influence: 20 } },
    ],
  },
  {
    id: "stoneDemand", category: "trade", tone: "good", weight: 2,
    choices: [
      { id: "stalls", modifiers: [{ id: "demandStone", weeks: 5 }] },
      { id: "contract", cost: { stone: 180 }, gain: { gold: 230 } },
    ],
  },
  {
    id: "channels", category: "works", tone: "bad", weight: 2,
    when: hasBuilding("estate"),
    choices: [
      { id: "repair", cost: { gold: 80, stone: 60 } },
      { id: "volunteers", cost: { influence: 12 } },
      { id: "wait", modifiers: [{ id: "brokenChannels", weeks: 4 }] },
    ],
  },
  {
    id: "investor", category: "court", tone: "offer", weight: 2,
    choices: [
      { id: "borrow", gain: { gold: 300 }, modifiers: [{ id: "merchantDebt", weeks: 18 }] },
      { id: "stone", cost: { influence: 18 }, gain: { stone: 260 } },
      { id: "decline", gain: { influence: 5 } },
    ],
  },
  {
    id: "vein", category: "omen", tone: "good", weight: 1.5, once: true,
    when: (campaign) => richness(campaign, "crystals") > 0 && weekOf(campaign.day) >= 12,
    choices: [
      { id: "mine", cost: { gold: 260, stone: 120 }, modifiers: [{ id: "crystalVein", weeks: null }] },
      { id: "gather", gain: { crystals: 10 } },
      { id: "sell", gain: { gold: 320 } },
    ],
  },
  {
    id: "pilgrims", category: "court", tone: "offer", weight: 2,
    choices: [
      { id: "host", cost: { food: 120, water: 60 }, gain: { influence: 18 } },
      { id: "fee", gain: { gold: 70 } },
    ],
  },
  {
    id: "dustStorm", category: "omen", tone: "bad", weight: 2,
    when: (campaign) => season(campaign) === "storms",
    choices: [
      { id: "cover", cost: { stone: 70 } },
      { id: "endure", modifiers: [{ id: "dustStorm", weeks: 4 }] },
    ],
  },
  {
    id: "newcomers", category: "court", tone: "offer", weight: 2,
    when: ({ capital, economy }) => capital.population < 60_000 && economy.satisfaction >= 45,
    choices: [
      { id: "welcome", cost: { food: 120 }, residents: 250 },
      { id: "supply", gain: { gold: 40, influence: 5 } },
    ],
  },
  {
    id: "vault", category: "omen", tone: "good", weight: 1, once: true,
    choices: [
      { id: "treasury", gain: { gold: 260 } },
      { id: "temples", gain: { influence: 40 } },
    ],
  },
  {
    id: "audit", category: "court", tone: "good", weight: 1.5,
    when: ({ capital }) => capital.buildings.length >= 5,
    choices: [
      { id: "recover", gain: { gold: 110 } },
      { id: "reform", modifiers: [{ id: "fairAudit", weeks: WEEKS_PER_SEASON }] },
    ],
  },
];

const byId = new Map(EVENTS.map((event) => [event.id, event]));
export const eventDefinition = (id: EconomicEventId): EventRule => byId.get(id)!;
