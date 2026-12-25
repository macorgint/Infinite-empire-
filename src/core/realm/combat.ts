import type { Army, Battle, BattleFactorId, BattleSide, Campaign, Character, KingdomId, Land, ProvinceId, Realm, Troops } from "@/core/types";
import { editArmy, removeArmy, withRealm, takeRealmId } from "./edit";
import { GOVERNMENTS } from "./governments";
import { areAtWar, armiesIn, clamp, commanderOf, distanceToSeat, holderOf, kingdomOf, landOf, linkBetween, menIn, realmRandom, sum, thisWeek, unitsOf } from "./query";
import { COMPANY, UNITS, addTroops, scaleTroops, unitDefinition } from "./units";
import { releaseOfficer } from "./armies";

/** Part du hasard, en pour cent : il départage deux armées proches, il ne renverse pas un rapport de force. */
const FORTUNE = 10;
const BATTLES_KEPT = 24;

interface Force {
  kingdomId: KingdomId | null;
  armies: readonly Army[];
  troops: Troops;
  garrison: number;
  morale: number;
  supply: number;
  experience: number;
  commander: Character | null;
}

type Bonus = Partial<Record<BattleFactorId, number>>;

const average = (armies: readonly Army[], valueOf: (army: Army) => number, fallback: number) => {
  const men = sum(armies.map(({ troops }) => menIn(troops)));
  return men === 0 ? fallback : sum(armies.map((army) => valueOf(army) * menIn(army.troops))) / men;
};

export function forceOf(campaign: Campaign, kingdomId: KingdomId | null, armies: readonly Army[], garrison = 0): Force {
  // Le meilleur chef présent commande tout le camp.
  const commanders = armies.flatMap((army) => commanderOf(campaign, army) ?? []);
  return {
    kingdomId, armies, garrison,
    troops: armies.reduce<Troops>((all, { troops }) => addTroops(all, troops), {}),
    morale: average(armies, ({ morale }) => morale, 55),
    supply: average(armies, ({ supply }) => supply, 80),
    experience: average(armies, ({ experience }) => experience, 5),
    commander: commanders.reduce<Character | null>((best, person) => (!best || person.attributes.military > best.attributes.military ? person : best), null),
  };
}

/** Avantage d'un chef, en pour cent : son métier d'abord, son autorité ensuite, et son caractère. */
export function commandBonus(person: Character | null): number {
  if (!person) return -8;
  const { attributes: { military, charisma }, traits } = person;
  const nature = sum(traits.map((trait) => ({ ruthless: 4, impulsive: -3, cautious: 2, wise: 3, charismatic: 3, patient: 2, paranoid: -2 } as Record<string, number>)[trait] ?? 0));
  return Math.round((military - 4) * 4 + (charisma - 5) + nature);
}

/** Force de cent hommes de garnison, à couvert de leurs murs. */
const GARRISON_POWER = 12;

function basePower({ troops, garrison }: Force, isAttacking: boolean): number {
  return sum(unitsOf(troops).map(([id, men]) => (men / COMPANY) * (isAttacking ? unitDefinition(id).attack : unitDefinition(id).defence))) + (garrison / COMPANY) * (isAttacking ? 8 : GARRISON_POWER);
}

/** Avantage des armes : chaque troupe pèse selon l'ennemi qu'elle rencontre et le sol où elle combat. */
function compositionBonus(own: Force, enemy: Force, land: Land): number {
  const men = menIn(own.troops) + own.garrison;
  const foes = menIn(enemy.troops) + enemy.garrison;
  if (men === 0 || foes === 0) return 0;
  const points = unitsOf(own.troops).map(([id, count]) => {
    const { beats, terrain } = unitDefinition(id);
    const against = beats ? (beats.percent * (enemy.troops[beats.unit] ?? 0)) / foes : 0;
    return (count / men) * (against + (terrain?.[land.terrain] ?? 0));
  });
  // Plusieurs armes qui se soutiennent valent mieux qu'une seule.
  const kinds = UNITS.filter(({ id }) => (own.troops[id] ?? 0) / men >= 0.12).length;
  return Math.round(sum(points) + clamp((kinds - 1) * 5, 0, 15));
}

const DEFENSIVE: Readonly<Partial<Record<Land["terrain"], number>>> = { plateau: 10, rockyDesert: 6, volcanic: 8, mountains: 18, canyon: 15, dunes: 4 };

function bonusesOf(campaign: Campaign, own: Force, enemy: Force, land: Land, role: "attacker" | "defender", { crossing = false, walls = 0 }: { crossing?: boolean; walls?: number }): Bonus {
  const { realm } = campaign;
  const isDefending = role === "defender";
  return {
    composition: compositionBonus(own, enemy, land),
    commander: commandBonus(own.commander),
    morale: Math.round((own.morale - 60) * 0.6),
    experience: Math.round(Math.min(100, own.experience) * 0.3),
    supply: own.supply >= 70 ? 0 : Math.round((own.supply - 70) * 0.55),
    terrain: isDefending ? (DEFENSIVE[land.terrain] ?? 0) + (land.traits.includes("naturalFortress") ? 10 : 0) : 0,
    crossing: isDefending && crossing ? 12 : 0,
    walls: isDefending ? Math.round(walls) : 0,
    homeland: isDefending && own.kingdomId !== null && land.ownerId === own.kingdomId ? 8 : 0,
    doctrine: own.kingdomId && own.kingdomId !== realm.playerId ? GOVERNMENTS[kingdomOf(realm, own.kingdomId).government].morale : 0,
    science: own.kingdomId === realm.playerId ? (campaign.capital.boons.armyPower ?? 0) : 0,
  };
}

const powerWith = (base: number, bonus: Bonus) => base * Math.max(0.35, 1 + sum(Object.values(bonus)) / 100);

export interface Clash {
  kind: Battle["kind"];
  landId: ProvinceId;
  warId: string | null;
  attacker: Force;
  defender: Force;
  /** L'attaquant vient de franchir une montagne ou un canyon. */
  crossing?: boolean;
  /** Avantage des remparts, en pour cent. */
  walls?: number;
}

/** Rapport de force attendu, sans le hasard : sert aux conseils et aux décisions des royaumes. */
export function expectedRatio(campaign: Campaign, { landId, attacker, defender, crossing, walls }: Pick<Clash, "landId" | "attacker" | "defender" | "crossing" | "walls">): number {
  const land = landOf(campaign.realm, landId);
  const [a, d] = [powerWith(basePower(attacker, true), bonusesOf(campaign, attacker, defender, land, "attacker", {})), powerWith(basePower(defender, false), bonusesOf(campaign, defender, attacker, land, "defender", { crossing, walls }))];
  return a / Math.max(1, d);
}

const sideOfForce = ({ kingdomId, armies, troops, garrison, morale, commander }: Force, power: number): BattleSide => ({
  kingdomId, allies: [...new Set(armies.map((army) => army.kingdomId))].filter((id) => id !== kingdomId), commander: commander?.name ?? null, troops, garrison,
  before: menIn(troops) + garrison, after: 0, moraleBefore: Math.round(morale), moraleAfter: 0, power: Math.round(power),
});

export interface ClashResult {
  campaign: Campaign;
  battle: Battle;
  /** Garnison encore en vie du défenseur. */
  garrison: number;
  garrisonAttacker: number;
}

/** Livre une bataille : même calcul pour tous, joueur ou non. */
export function fight(campaign: Campaign, clash: Clash): ClashResult {
  const { attacker, defender, landId, warId, kind, crossing, walls } = clash;
  const week = thisWeek(campaign);
  const land = landOf(campaign.realm, landId);
  const random = realmRandom(campaign.worldSeed, `battle-${week}-${landId}-${attacker.kingdomId}-${defender.kingdomId}-${kind}`);
  const luck = Math.round(random.range(-FORTUNE, FORTUNE));
  const attack: Bonus = { ...bonusesOf(campaign, attacker, defender, land, "attacker", {}), fortune: Math.max(0, luck) };
  const defence: Bonus = { ...bonusesOf(campaign, defender, attacker, land, "defender", { crossing, walls }), fortune: Math.max(0, -luck) };
  const powers = { attacker: powerWith(basePower(attacker, true), attack), defender: powerWith(basePower(defender, false), defence) };
  const winner = powers.attacker >= powers.defender ? "attacker" as const : "defender" as const;
  const ratio = Math.min(6, Math.max(powers.attacker, powers.defender) / Math.max(1, Math.min(powers.attacker, powers.defender)));
  const lossesOf = (side: "attacker" | "defender") => (side === winner ? clamp(0.13 / ratio ** 1.1, 0.02, 0.13) : clamp(0.16 * ratio ** 0.75, 0.16, 0.45));
  const moraleOf = (side: "attacker" | "defender") => (side === winner ? 8 : -22);

  let next = campaign;
  const settle = (side: "attacker" | "defender", force: Force): { after: number; morale: number; garrison: number } => {
    const losses = lossesOf(side);
    let after = 0;
    let { realm } = next;
    for (const army of force.armies) {
      const troops = scaleTroops(army.troops, 1 - losses);
      after += menIn(troops);
      realm = editArmy(realm, army.id, {
        troops, morale: clamp(army.morale + moraleOf(side), 5, 100), experience: Math.min(100, army.experience + (side === winner ? 9 : 6)), order: null,
      });
    }
    next = withRealm(next, realm);
    const garrison = Math.round(force.garrison * (1 - losses));
    return { after: after + garrison, morale: clamp(Math.round(force.morale) + moraleOf(side), 5, 100), garrison };
  };
  const [ours, theirs] = [settle("attacker", attacker), settle("defender", defender)];

  const factors: Battle["factors"][number][] = [];
  const numbers = Math.round((basePower(attacker, true) / Math.max(1, basePower(defender, false)) - 1) * 100);
  if (Math.abs(numbers) >= 8) factors.push({ id: "numbers", side: numbers > 0 ? "attacker" : "defender", percent: Math.min(300, numbers > 0 ? numbers : Math.round((1 / (1 + numbers / 100) - 1) * 100)) });
  for (const id of new Set([...Object.keys(attack), ...Object.keys(defence)]) as Set<BattleFactorId>) {
    const gap = (attack[id] ?? 0) - (defence[id] ?? 0);
    if (Math.abs(gap) >= 3) factors.push({ id, side: gap > 0 ? "attacker" : "defender", percent: Math.abs(gap) });
  }
  factors.sort((a, b) => b.percent - a.percent);

  const [id, realm] = takeRealmId(next.realm, "battle");
  const battle: Battle = {
    id, week, landId, warId, kind, winner, factors: factors.slice(0, 7),
    attacker: { ...sideOfForce(attacker, powers.attacker), after: ours.after, moraleAfter: ours.morale },
    defender: { ...sideOfForce(defender, powers.defender), after: theirs.after, moraleAfter: theirs.morale },
  };
  // Les batailles du joueur restent plus longtemps en mémoire que celles des autres.
  const isOurs = ({ attacker: a, defender: d }: Battle) => [a.kingdomId, d.kingdomId, ...a.allies, ...d.allies].includes(realm.playerId);
  const all = [...realm.battles, battle];
  const kept = new Set([...all.filter(isOurs).slice(-BATTLES_KEPT), ...all.filter((entry) => !isOurs(entry)).slice(-8)]);
  return { campaign: withRealm(next, { ...realm, battles: all.filter((entry) => kept.has(entry)) }), battle, garrison: theirs.garrison, garrisonAttacker: ours.garrison };
}

/** Repli d'une armée battue vers la terre amie la plus proche. Sans issue, elle se disperse. */
export function retreat(campaign: Campaign, armyId: string): Campaign {
  const { realm } = campaign;
  const army = realm.armies[armyId];
  if (!army) return campaign;
  if (menIn(army.troops) < COMPANY / 2) return scatter(campaign, armyId);
  const here = landOf(realm, army.landId);
  const isSafe = (land: Land) => {
    const holder = holderOf(land);
    return !areAtWar(realm, army.kingdomId, holder) && !armiesIn(realm, land.id).some(({ kingdomId }) => areAtWar(realm, army.kingdomId, kingdomId));
  };
  const [refuge] = here.links.map(({ id }) => landOf(realm, id)).filter(isSafe).sort((a, b) =>
    Number(holderOf(b) === army.kingdomId) - Number(holderOf(a) === army.kingdomId) || distanceToSeat(realm, a, army.kingdomId) - distanceToSeat(realm, b, army.kingdomId) || a.id.localeCompare(b.id));
  if (!refuge) return scatter(campaign, armyId);
  return withRealm(campaign, editArmy(realm, armyId, { landId: refuge.id, route: [], progress: 0, order: null, rallyUntil: thisWeek(campaign) + 3 }));
}

/** Une armée sans hommes ou sans issue cesse d'exister ; ses survivants rentrent, son chef aussi. */
export function scatter(campaign: Campaign, armyId: string): Campaign {
  const { realm } = campaign;
  const army = realm.armies[armyId]!;
  const kingdom = kingdomOf(realm, army.kingdomId);
  const back = Math.round(menIn(army.troops) * 0.5);
  const next = withRealm(campaign, { ...removeArmy(realm, armyId), kingdoms: { ...realm.kingdoms, [kingdom.id]: { ...kingdom, manpower: kingdom.manpower + back } } });
  return army.commanderId && army.kingdomId === realm.playerId ? releaseOfficer(next, army.commanderId) : next;
}

export function dropEmptyArmies(campaign: Campaign): Campaign {
  return Object.values(campaign.realm.armies).reduce((next, { id, troops }) => (menIn(troops) < COMPANY / 4 ? scatter(next, id) : next), campaign);
}

/** Force totale d'un royaume, comparable d'un royaume à l'autre. */
export function strengthOf(campaign: Campaign, id: KingdomId): number {
  const { realm } = campaign;
  return Math.round(sum(Object.values(realm.armies).filter(({ kingdomId }) => kingdomId === id).map((army) => {
    const quality = 1 + (commandBonus(commanderOf(campaign, army)) + (army.morale - 60) * 0.5 + army.experience * 0.3) / 100;
    return sum(unitsOf(army.troops).map(([unit, men]) => (men / COMPANY) * ((unitDefinition(unit).attack + unitDefinition(unit).defence) / 2))) * quality;
  })));
}

export const hasBarrier = (realm: Realm, from: ProvinceId, to: ProvinceId): boolean => Boolean(linkBetween(landOf(realm, from), to)?.barrier);
export type { Force };
