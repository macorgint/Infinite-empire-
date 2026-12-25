import type { Army, Battle, BattleApproach, BattleConsequence, BattleFactorId, BattlePhase, BattleSide, Campaign, Character, KingdomId, Land, ProvinceId, Realm, Troops } from "@/core/types";
import { earn } from "./accounts";
import { careerOf, commandBonus, seasonCommander, traitSum } from "./commanders";
import { hasPower, scienceOf } from "./science";
import { APPROACH_RULES, readApproach } from "./tactics";
import { editArmy, editKingdom, removeArmy, withRealm, takeRealmId } from "./edit";
import { GOVERNMENTS } from "./governments";
import { areAtWar, armiesIn, clamp, commanderOf, distanceToSeat, holderOf, kingdomOf, landOf, linkBetween, menIn, realmRandom, sum, thisWeek, unitsOf } from "./query";
import { COMPANY, UNITS, addTroops, averageOf, scaleTroops, takeTroops, unitDefinition } from "./units";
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
  commanderArmy: Army | null;
  approach: BattleApproach;
}

type Bonus = Partial<Record<BattleFactorId, number>>;

const average = (armies: readonly Army[], valueOf: (army: Army) => number, fallback: number) => {
  const men = sum(armies.map(({ troops }) => menIn(troops)));
  return men === 0 ? fallback : sum(armies.map((army) => valueOf(army) * menIn(army.troops))) / men;
};

export function forceOf(campaign: Campaign, kingdomId: KingdomId | null, armies: readonly Army[], garrison = 0, approach?: BattleApproach): Force {
  // Le meilleur chef présent commande tout le camp.
  const commanders = armies.flatMap((army) => { const person = commanderOf(campaign, army); return person ? [{ person, army }] : []; });
  const lead = commanders.reduce<(typeof commanders)[number] | null>((best, entry) => (!best || entry.person.attributes.military > best.person.attributes.military ? entry : best), null);
  const largest = armies.reduce<Army | null>((best, army) => (!best || menIn(army.troops) > menIn(best.troops) ? army : best), null);
  return {
    kingdomId, armies, garrison,
    troops: armies.reduce<Troops>((all, { troops }) => addTroops(all, troops), {}),
    morale: average(armies, ({ morale }) => morale, 55),
    supply: average(armies, ({ supply }) => supply, 80),
    experience: average(armies, ({ experience }) => experience, 5),
    commander: lead?.person ?? null, commanderArmy: lead?.army ?? null,
    // Une garnison seule tient ses murs.
    approach: approach ?? largest?.approach ?? "defensive",
  };
}

export { commandBonus };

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
    commander: commandBonus(own.commander, { role, land, approach: own.approach }),
    tactics: readApproach(own.approach, own, enemy, land, role).total,
    range: Math.round((averageOf(own.troops, "range") - averageOf(enemy.troops, "range")) * 3),
    discipline: Math.round((averageOf(own.troops, "discipline") - 2) * 2 + scienceOf(campaign, own.kingdomId, "drill") * 0.5),
    morale: Math.round((own.morale - 60) * 0.6),
    experience: Math.round(Math.min(100, own.experience) * 0.3),
    supply: own.supply >= 70 ? 0 : Math.round((own.supply - 70) * 0.55),
    terrain: isDefending ? (DEFENSIVE[land.terrain] ?? 0) + (land.traits.includes("naturalFortress") ? 10 : 0) : 0,
    crossing: isDefending && crossing ? 12 : 0,
    walls: isDefending ? Math.round(walls) : 0,
    homeland: isDefending && own.kingdomId !== null && land.ownerId === own.kingdomId ? 8 : 0,
    doctrine: own.kingdomId && own.kingdomId !== realm.playerId ? GOVERNMENTS[kingdomOf(realm, own.kingdomId).government].morale : 0,
    science: scienceOf(campaign, own.kingdomId, "armyPower"),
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

const sideOfForce = ({ kingdomId, armies, troops, garrison, morale, commander, approach }: Force, power: number, lost: Troops): BattleSide => ({
  approach, lost, commanderId: commander?.id ?? null, commanderTraits: commander ? careerOf(commander).traits : [],
  kingdomId, allies: [...new Set(armies.map((army) => army.kingdomId))].filter((id) => id !== kingdomId), commander: commander?.name ?? null, troops, garrison,
  before: menIn(troops) + garrison, after: 0, moraleBefore: Math.round(morale), moraleAfter: 0, power: Math.round(power),
});

/** Raconte la bataille avec les chiffres qui l'ont décidée : aucune phase n'est inventée après coup. */
function phasesOf({ attack, defence, dead, winner, numbers }: { attack: Bonus; defence: Bonus; dead: { attacker: number; defender: number }; winner: "attacker" | "defender"; numbers: number }): readonly BattlePhase[] {
  const gapOf = (id: BattleFactorId) => (id === "numbers" ? numbers : (attack[id] ?? 0) - (defence[id] ?? 0));
  const phase = (id: BattlePhase["id"], ids: readonly BattleFactorId[], share: number, lead?: BattlePhase["lead"]): BattlePhase => {
    const total = sum(ids.map(gapOf));
    const side = lead ?? (Math.abs(total) < 4 ? "even" : total > 0 ? "attacker" : "defender");
    // La cause est la plus forte de celles qui vont dans le sens de la phase.
    const cause = [...ids].sort((a, b) => (side === "defender" ? gapOf(a) - gapOf(b) : side === "attacker" ? gapOf(b) - gapOf(a) : Math.abs(gapOf(b)) - Math.abs(gapOf(a))))[0]!;
    return { id, lead: side, cause, losses: { attacker: Math.round(dead.attacker * share), defender: Math.round(dead.defender * share) } };
  };
  const last = Object.keys({ ...attack, ...defence, numbers: 0 }) as BattleFactorId[];
  return [
    phase("opening", ["range", "terrain", "crossing", "walls"], 0.18), phase("clash", ["numbers", "composition", "experience", "science", "homeland", "doctrine"], 0.42),
    phase("turn", ["tactics", "commander", "discipline", "morale", "supply", "fortune"], 0.25), phase("outcome", last, 0.15, winner),
  ];
}

export interface ClashResult {
  campaign: Campaign;
  battle: Battle;
  /** Garnison encore en vie du défenseur. */
  garrison: number;
  garrisonAttacker: number;
}

/** Part d'un camp qui tombe : l'issue d'abord, puis sa façon de combattre, celle d'en face, son chef et ses soigneurs. */
function lossShare(campaign: Campaign, own: Force, foe: Force, isWinner: boolean, ratio: number): number {
  const base = isWinner ? clamp(0.13 / ratio ** 1.1, 0.02, 0.13) : clamp(0.16 * ratio ** 0.75, 0.16, 0.45);
  const care = (100 + APPROACH_RULES[own.approach].losses + APPROACH_RULES[foe.approach].harm + traitSum(own.commander, "losses")) / 100;
  const escape = own.approach === "withdraw" && hasPower(campaign, own.kingdomId, "rearguard") ? 0.4 : 1;
  return clamp(base * Math.max(0.25, care) * escape * (1 - Math.min(0.45, scienceOf(campaign, own.kingdomId, "fieldMedicine") / 100)), 0.005, 0.5);
}

/** Livre une bataille : même calcul pour tous, joueur ou non. */
export function fight(campaign: Campaign, clash: Clash): ClashResult {
  const { attacker, defender, landId, warId, kind, crossing, walls } = clash;
  const week = thisWeek(campaign);
  const land = landOf(campaign.realm, landId);
  const random = realmRandom(campaign.worldSeed, `battle-${week}-${landId}-${attacker.kingdomId}-${defender.kingdomId}-${kind}`);
  // Prévoir réduit la part du hasard ; un chef sans métier l'agrandit.
  const chance = clamp(FORTUNE - Math.max(...[attacker, defender].map((side) => scienceOf(campaign, side.kingdomId, "foresight"))) * 0.12 + traitSum(attacker.commander, "chance") + traitSum(defender.commander, "chance"), 3, 22);
  const luck = Math.round(random.range(-chance, chance));
  const attack: Bonus = { ...bonusesOf(campaign, attacker, defender, land, "attacker", {}), fortune: Math.max(0, luck) };
  const defence: Bonus = { ...bonusesOf(campaign, defender, attacker, land, "defender", { crossing, walls }), fortune: Math.max(0, -luck) };
  const powers = { attacker: powerWith(basePower(attacker, true), attack), defender: powerWith(basePower(defender, false), defence) };
  const winner = powers.attacker >= powers.defender ? "attacker" as const : "defender" as const;
  const ratio = Math.min(6, Math.max(powers.attacker, powers.defender) / Math.max(1, Math.min(powers.attacker, powers.defender)));
  const withdrawn = [attacker, defender].some(({ approach }) => approach === "withdraw");
  const lossesOf = (side: "attacker" | "defender") => (side === "attacker" ? lossShare(campaign, attacker, defender, side === winner, ratio) : lossShare(campaign, defender, attacker, side === winner, ratio));
  const moraleOf = (side: "attacker" | "defender", own: Force) => {
    if (own.approach === "withdraw") return -4;
    const steady = averageOf(own.troops, "discipline") * 1.5 + scienceOf(campaign, own.kingdomId, "drill") * 0.15 + traitSum(own.commander, "morale");
    return Math.round(side === winner ? 6 + Math.max(0, steady) * 0.4 : Math.min(-6, -25 + steady));
  };

  let next = campaign;
  const settle = (side: "attacker" | "defender", force: Force): { after: number; morale: number; garrison: number; lost: Troops } => {
    const losses = lossesOf(side);
    let after = 0;
    let lost: Troops = {};
    const shift = moraleOf(side, force);
    let { realm } = next;
    for (const army of force.armies) {
      const troops = scaleTroops(army.troops, 1 - losses);
      after += menIn(troops);
      const gone = takeTroops(army.troops, troops);
      lost = addTroops(lost, gone);
      // Un hôpital de campagne rend une partie des blessés au pays.
      if (hasPower(campaign, army.kingdomId, "fieldHospital")) realm = editKingdom(realm, army.kingdomId, { manpower: Math.round(kingdomOf(realm, army.kingdomId).manpower + menIn(gone) * 0.3) });
      realm = editArmy(realm, army.id, {
        troops, morale: clamp(army.morale + shift, 5, 100), experience: Math.min(100, army.experience + (side === winner ? 9 : 6)), order: null,
      });
    }
    next = withRealm(next, realm);
    const garrison = Math.round(force.garrison * (1 - losses));
    return { after: after + garrison, morale: clamp(Math.round(force.morale) + shift, 5, 100), garrison, lost };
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

  // Le vainqueur ramasse ce que l'autre laisse sur le terrain.
  const [won, lost] = winner === "attacker" ? [attacker, defender] : [defender, attacker];
  const dead = { attacker: menIn(attacker.troops) + attacker.garrison - ours.after, defender: menIn(defender.troops) + defender.garrison - theirs.after };
  const spoil = withdrawn ? 0 : dead[winner === "attacker" ? "defender" : "attacker"];
  const captured = won.kingdomId ? { gold: Math.round(spoil * 0.09), food: Math.round(spoil * 0.05) } : { gold: 0, food: 0 };
  if (won.kingdomId && captured.gold > 0) next = earn(next, won.kingdomId, captured);
  const scale = Math.min(1.5, (menIn(attacker.troops) + menIn(defender.troops) + attacker.garrison + defender.garrison) / 4000);
  const consequences: BattleConsequence[] = [];
  if (kind !== "militia") {
    for (const side of [won, lost]) {
      if (!side.commander || !side.commanderArmy) continue;
      const seasoned = seasonCommander(next, side.commanderArmy.kingdomId, side.commander.id, side === won, scale, side === attacker);
      next = seasoned.campaign;
      if (seasoned.isFamed) consequences.push("commanderFamed");
    }
  }
  if (lost.approach === "withdraw") consequences.push("withdrawn");
  else if (dead[winner === "attacker" ? "defender" : "attacker"] / Math.max(1, menIn(lost.troops) + lost.garrison) >= 0.33) consequences.push("armyShattered");
  else if (lost.armies.length > 0) consequences.push("retreat");
  if (next.realm.sieges.some((siege) => siege.landId === landId) && winner === "defender" && kind === "field" && attacker.armies.some((army) => next.realm.sieges.some((siege) => siege.landId === landId && siege.attackerId === army.kingdomId))) consequences.push("siegeBroken");
  if (winner === "attacker" && land.ownerId !== null) consequences.push("landOpen");
  if (warId && scale > 0.5 && ratio > 1.5) consequences.push("warTurned");
  if (ratio < 1.08 && !withdrawn) consequences.push("stalemate");

  const [id, realm] = takeRealmId(next.realm, "battle");
  const battle: Battle = {
    id, week, landId, warId, kind, winner, factors: factors.slice(0, 8), phases: phasesOf({ attack, defence, dead, winner, numbers }), captured, consequences,
    attacker: { ...sideOfForce(attacker, powers.attacker, ours.lost), after: ours.after, moraleAfter: ours.morale },
    defender: { ...sideOfForce(defender, powers.defender, theirs.lost), after: theirs.after, moraleAfter: theirs.morale },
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
  return Math.round(sum(Object.values(campaign.realm.armies).filter(({ kingdomId }) => kingdomId === id).map((army) => armyStrength(campaign, army))));
}
/** Force d'une seule armée, sur la même échelle. */
export function armyStrength(campaign: Campaign, army: Army): number {
  const quality = 1 + (commandBonus(commanderOf(campaign, army)) + (army.morale - 60) * 0.5 + army.experience * 0.3) / 100;
  return sum(unitsOf(army.troops).map(([unit, men]) => (men / COMPANY) * ((unitDefinition(unit).attack + unitDefinition(unit).defence) / 2))) * quality;
}
/** Rang d'une armée, de 0 (très faible) à 4 (très forte), par rapport à celles du monde d'aujourd'hui. */
export function strengthRank(campaign: Campaign, army: Army): 0 | 1 | 2 | 3 | 4 {
  const all = Object.values(campaign.realm.armies);
  const usual = sum(all.map((other) => armyStrength(campaign, other))) / Math.max(1, all.length);
  const share = armyStrength(campaign, army) / Math.max(1, usual);
  return share < 0.35 ? 0 : share < 0.75 ? 1 : share < 1.3 ? 2 : share < 2.1 ? 3 : 4;
}

export const hasBarrier = (realm: Realm, from: ProvinceId, to: ProvinceId): boolean => Boolean(linkBetween(landOf(realm, from), to)?.barrier);
export type { Force };

/* ---------- Estimer avant de combattre ---------- */

export type Estimate = "strongAdvantage" | "slightAdvantage" | "balanced" | "slightDisadvantage" | "severeDisadvantage";
export const estimateFor = (ratio: number): Estimate =>
  ratio >= 1.55 ? "strongAdvantage" : ratio >= 1.14 ? "slightAdvantage" : ratio >= 0.88 ? "balanced" : ratio >= 0.65 ? "slightDisadvantage" : "severeDisadvantage";

export interface BattlePreview {
  estimate: Estimate;
  ratio: number;
  own: Force;
  enemy: Force;
  /** Avantages et gênes, vus du camp de l'armée. */
  factors: readonly { id: BattleFactorId; points: number }[];
  approaches: readonly { id: BattleApproach; estimate: Estimate; ratio: number; points: number }[];
  /** Vrai quand la rencontre serait un assaut contre des murs. */
  isAssault: boolean;
  walls: number;
  /** Pertes à attendre, au mieux et au pire ; nul tant que la simulation des batailles est inconnue. */
  losses: { low: number; high: number } | null;
}

/**
 * Ce qu'une armée trouverait dans une province ennemie aujourd'hui. Le hasard n'y figure pas :
 * l'annonce dit la balance des forces, jamais l'issue.
 */
export function previewBattle(campaign: Campaign, army: Army, landId: ProvinceId, walls: { garrison: number; bonus: number } = { garrison: 0, bonus: 0 }): BattlePreview | null {
  const { realm } = campaign;
  const land = landOf(realm, landId);
  const holder = holderOf(land);
  const foes = armiesIn(realm, landId).filter(({ kingdomId }) => areAtWar(realm, army.kingdomId, kingdomId));
  const isAssault = foes.length === 0;
  const isHostile = holder === null || areAtWar(realm, army.kingdomId, holder);
  if (isAssault && (!isHostile || walls.garrison <= 0)) return null;
  const enemy = isAssault ? forceOf(campaign, holder, [], walls.garrison) : forceOf(campaign, foes[0]!.kingdomId, foes);
  const friends = armiesIn(realm, landId).filter(({ kingdomId, id }) => kingdomId === army.kingdomId && id !== army.id);
  const crossing = army.landId !== landId && hasBarrier(realm, army.route.at(-2) ?? army.landId, landId);
  const isHome = holder === army.kingdomId;
  const read = (approach: BattleApproach) => {
    const own = forceOf(campaign, army.kingdomId, [army, ...friends], 0, approach);
    const options = { crossing: isHome ? false : crossing, walls: isAssault ? walls.bonus : 0 };
    const [ours, theirs] = isHome
      ? [powerWith(basePower(own, false), bonusesOf(campaign, own, enemy, land, "defender", {})), powerWith(basePower(enemy, true), bonusesOf(campaign, enemy, own, land, "attacker", {}))]
      : [powerWith(basePower(own, true), bonusesOf(campaign, own, enemy, land, "attacker", {})), powerWith(basePower(enemy, false), bonusesOf(campaign, enemy, own, land, "defender", options))];
    return { own, ratio: ours / Math.max(1, theirs), bonus: bonusesOf(campaign, own, enemy, land, isHome ? "defender" : "attacker", {}), foe: bonusesOf(campaign, enemy, own, land, isHome ? "attacker" : "defender", isHome ? {} : options) };
  };
  const { own, ratio, bonus, foe } = read(army.approach);
  const numbers = Math.round((basePower(own, !isHome) / Math.max(1, basePower(enemy, isHome)) - 1) * 100);
  const factors = [{ id: "numbers" as BattleFactorId, points: clamp(numbers, -90, 300) }, ...(Object.keys(bonus) as BattleFactorId[]).map((id) => ({ id, points: Math.round((bonus[id] ?? 0) - (foe[id] ?? 0)) }))]
    .filter(({ points }) => Math.abs(points) >= 3).sort((a, b) => Math.abs(b.points) - Math.abs(a.points));
  const approaches = (Object.keys(APPROACH_RULES) as BattleApproach[]).map((id) => { const other = read(id); return { id, ratio: other.ratio, estimate: estimateFor(other.ratio), points: readApproach(id, other.own, enemy, land, isHome ? "defender" : "attacker").total }; });
  // La même règle que la bataille, aux deux bords de la chance.
  const men = menIn(own.troops);
  const toll = (odds: number) => Math.round(men * lossShare(campaign, own, enemy, odds >= 1, Math.min(6, Math.max(odds, 1 / Math.max(0.01, odds)))));
  const losses = hasPower(campaign, army.kingdomId, "forecast") ? { low: Math.min(toll(ratio * 1.12), toll(ratio * 0.88)), high: Math.max(toll(ratio * 1.12), toll(ratio * 0.88)) } : null;
  return { estimate: estimateFor(ratio), ratio, own, enemy, factors, approaches, isAssault, walls: isAssault ? walls.bonus : 0, losses };
}

/** État d'une armée en un mot, du ravitaillement et du moral. */
export type Readiness = "ready" | "worn" | "strained" | "spent";
export function readinessOf({ morale, supply, rallyUntil }: Army, week: number): Readiness {
  const lowest = Math.min(morale + 10, supply + 15);
  return week < rallyUntil || lowest < 35 ? "spent" : lowest < 50 ? "strained" : lowest < 65 ? "worn" : "ready";
}
