import { NO_COUNCIL } from "@/core/council/state";
import { startingTechs } from "@/core/realm/learning";
import { UNITS } from "@/core/realm/units";
import { formerLearning } from "@/core/research/foreign";
import { techForUnit, technology } from "@/core/research/technologies";
import type { Army, Battle, BattleSide, Campaign, CaravanRoute, Gender, Kingdom, Realm, Relation, Siege, TechId, Trade, TradeLane, Treaty } from "@/core/types";
import { randomFor } from "@/core/world/seed";

/*
 * Vers la version 10. Rien n'est effacé ni recommencé : chaque section reçoit seulement les champs qui
 * lui manquent, déduits de ce que la partie contient déjà. Le même fichier donne toujours le même résultat.
 */

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);

/* ---------- Genre ---------- */

const GENDERS: Readonly<Record<string, Gender>> = { woman: "female", man: "male", female: "female", male: "male" };
/** Une personne se reconnaît à ses traits, son apparence et sa date de naissance. */
const isPerson = (value: Raw): boolean => "look" in value && "traits" in value && "birthWeek" in value;

/** Traduit le genre partout où il figure. S'il manque, il est tiré une seule fois, depuis l'identité de la personne. */
export function recordGenders(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(recordGenders);
  if (!isRecord(value)) return value;
  const next: Raw = Object.fromEntries(Object.entries(value).map(([key, part]) => [key, key === "gender" && typeof part === "string" && part in GENDERS ? GENDERS[part] : recordGenders(part)]));
  if (isPerson(next) && next.gender !== "male" && next.gender !== "female") next.gender = randomFor(`${String(next.id)}-${String(next.name)}`, "gender").chance(0.5) ? "female" : "male";
  return next;
}

/* ---------- Royaume ---------- */

const plainSide = (side: BattleSide): BattleSide => ({ ...side, approach: side.approach ?? "balanced", lost: side.lost ?? {}, commanderId: side.commanderId ?? null, commanderTraits: side.commanderTraits ?? [] });
const plainBattle = (battle: Battle): Battle => ({ ...battle, attacker: plainSide(battle.attacker), defender: plainSide(battle.defender), phases: battle.phases ?? [], captured: battle.captured ?? { gold: 0, food: 0 }, consequences: battle.consequences ?? [] });
const mapValues = <T, U>(record: Readonly<Record<string, T>>, change: (value: T, key: string) => U): Record<string, U> => Object.fromEntries(Object.entries(record).map(([key, value]) => [key, change(value, key)]));

/** Les accords entre royaumes étrangers rapportaient déjà : ils deviennent des routes visibles, au même revenu. */
function lanesFrom(treaties: readonly Treaty[], playerId: string): readonly TradeLane[] {
  return treaties.filter(({ kind, status, weekly, parties }) => kind === "trade" && status === "active" && weekly > 0 && !parties.includes(playerId))
    .map(({ id, parties: [from, to], start, weekly }) => ({ id: `lane-${id}`, from, to, good: "food", opened: start, weekly, reason: "friendship", status: "active" }));
}

function enlargeRealm(realm: Realm, { worldSeed, day }: Pick<Campaign, "worldSeed" | "day">): Realm {
  const { playerId } = realm;
  const lanes = realm.lanes ?? lanesFrom(realm.treaties, playerId);
  const moved = new Set(lanes.map(({ id }) => id.replace(/^lane-/, "")));
  const contacts = realm.contacts ?? [...new Set(realm.treaties.filter(({ kind }) => kind !== "truce" && kind !== "reparations").map(({ parties: [a, b] }) => (a < b ? `${a}|${b}` : `${b}|${a}`)))];
  const next: Realm = {
    ...realm, lanes, contacts, embassies: realm.embassies ?? [], rivalries: realm.rivalries ?? [], council: realm.council ?? NO_COUNCIL,
    treaties: realm.treaties.map((treaty) => (moved.has(treaty.id) ? { ...treaty, weekly: 0 } : treaty)),
    relations: mapValues(realm.relations, (relation: Relation) => ({ marks: relation.marks, trust: relation.trust ?? 50, grievances: relation.grievances ?? [] })),
    armies: mapValues(realm.armies, (army: Army) => ({ ...army, name: army.name ?? null, approach: army.approach ?? "balanced" })),
    sieges: realm.sieges.map((siege: Siege) => ({ ...siege, resolve: siege.resolve ?? Math.max(20, Math.round(siege.stores * 0.7 + 20)) })),
    battles: realm.battles.map(plainBattle),
    kingdoms: mapValues(realm.kingdoms, (kingdom: Kingdom) => ({ ...kingdom, techs: kingdom.techs ?? [], study: kingdom.study ?? null, decisions: kingdom.decisions ?? [] })),
  };
  // Chaque cour garde le savoir qu'elle avait déjà ; il porte désormais des noms.
  return {
    ...next, kingdoms: mapValues(next.kingdoms, (kingdom, id) => (id === playerId || realm.kingdoms[id]!.techs ? kingdom
      : { ...kingdom, techs: startingTechs(kingdom, Math.max(1, formerLearning({ realm: next, day }, id)), randomFor(worldSeed, `realm-techs-${id}`)) })),
  };
}

/* ---------- Commerce ---------- */

const enlargeTrade = (trade: Trade): Trade => ({
  ...trade, proposals: trade.proposals ?? [], closed: trade.closed ?? [],
  routes: trade.routes.map((route: CaravanRoute) => ({ ...route, name: route.name ?? null, originId: route.originId ?? null, ready: route.ready ?? route.opened, trouble: route.trouble ?? null, events: route.events ?? [] })),
});

/** Donne à une partie relue les champs de la version 10, avant toute vérification. */
export function enlarge(raw: Campaign): Campaign {
  const saved = recordGenders(raw) as Campaign;
  return { ...saved, ...(saved.realm ? { realm: enlargeRealm(saved.realm, saved) } : {}), ...(saved.trade ? { trade: enlargeTrade(saved.trade) } : {}) };
}

/** Une troupe que l'on savait lever reste permise, même si elle dépend maintenant d'une technique. */
export function keepArms(campaign: Campaign): Campaign {
  const { capital, realm, research, day } = campaign;
  const levels = (type: string) => capital.buildings.find((building) => building.type === type)?.level ?? 0;
  const led = new Set(Object.values(realm.armies).filter(({ kingdomId }) => kingdomId === realm.playerId).flatMap(({ troops }) => Object.keys(troops)));
  const known = new Set(research.done.map(({ id }) => id));
  const added: TechId[] = [];
  const learn = (id: TechId) => { if (known.has(id)) return; for (const other of technology(id).requires) learn(other); known.add(id); added.push(id); };
  for (const { id, requires } of UNITS) {
    const tech = techForUnit(id);
    if (tech && EARLIER_ARMS.includes(id) && (led.has(id) || (requires.length > 0 && requires.every(({ type, level }) => levels(type) >= level)))) learn(tech);
  }
  return added.length === 0 ? campaign : { ...campaign, research: { ...research, done: [...research.done, ...added.map((id) => ({ id, day }))] } };
}
/** Troupes qui ne demandaient que des casernes avant la version 10. */
const EARLIER_ARMS: readonly string[] = ["archers", "heavy", "cavalry"];
