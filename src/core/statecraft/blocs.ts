import { note } from "@/core/journal";
import { canPay, earn, pay } from "@/core/realm/accounts";
import { strengthOf } from "@/core/realm/combat";
import { decide } from "@/core/realm/decisions";
import { withRealm } from "@/core/realm/edit";
import { TEMPERS } from "@/core/realm/governments";
import { areAtWar, clamp, enemiesOf, foreignKingdoms, hopsIn, kingdomOf, landsOf, overlordOf, realmRandom, standingKingdoms, sum, thisWeek } from "@/core/realm/query";
import { haveContact, isRival, remember, scoreBetween, shiftTrust, trustBetween } from "@/core/realm/relations";
import { techsOf } from "@/core/realm/science";
import type { Bloc, BlocKind, Campaign, Kingdom, KingdomId, ResourceAmounts } from "@/core/types";
import { NameSmith } from "@/core/world/names";
import { randomFor } from "@/core/world/seed";
import { blocsOf, editStatecraft } from "./state";

/*
 * Les blocs réunissent plusieurs cours autour d'un même intérêt. Ils naissent d'une menace, d'un commerce
 * ou d'un voisinage, tiennent tant que leurs membres s'entendent, et se défont sinon.
 */

export const BLOC_KINDS: readonly BlocKind[] = ["defensive", "military", "economic", "scientific", "regional"];
export const BLOC_COST: ResourceAmounts = { influence: 30, gold: 120 };
export const INVITE_COST: ResourceAmounts = { influence: 8 };
/** Un royaume ne se partage pas entre trop de tables. */
export const BLOCS_EACH = 2;
const BLOCS_MOST = 5;
const MEMBERS_MOST = 6;
export const INVITE_WEEKS = 6;
const REST = 9;

const ROUND = 3;

export type BlocFactorId = "relation" | "trust" | "threat" | "interest" | "rival" | "temper" | "weight" | "distance" | "target" | "founder";
export interface BlocVerdict { total: number; factors: readonly { id: BlocFactorId; points: number }[] }

/** Puissance qui inquiète le plus un royaume : forte, proche et peu aimée. */
export function mainThreat(campaign: Campaign, id: KingdomId): KingdomId | null {
  const { realm } = campaign;
  const own = Math.max(1, strengthOf(campaign, id));
  const hops = hopsIn(realm, kingdomOf(realm, id).capitalId);
  const [first] = standingKingdoms(realm).filter((other) => other.id !== id && overlordOf(realm, id) !== other.id).map((other) => {
    const relation = scoreBetween(campaign, id, other.id);
    const weight = (strengthOf(campaign, other.id) / own) * 20 - relation * 0.7 - (hops.get(other.capitalId) ?? 9) * 4 + (areAtWar(realm, id, other.id) ? 40 : 0);
    return { id: other.id, weight, relation };
  }).filter(({ weight, relation }) => weight > 26 && relation < 5).toSorted((a, b) => b.weight - a.weight || a.id.localeCompare(b.id));
  return first?.id ?? null;
}

const INTEREST: Readonly<Record<BlocKind, (campaign: Campaign, kingdom: Kingdom) => number>> = {
  defensive: (_, { behaviour, priority }) => (behaviour === "cautious" || behaviour === "diplomatic" ? 10 : 0) + (priority === "defence" ? 10 : 0),
  military: (_, { ambition, behaviour }) => (ambition === "expandBorders" || ambition === "raiseArmies" || ambition === "restoreClaims" ? 14 : -10) + (behaviour === "aggressive" ? 8 : 0),
  economic: (_, { ambition, government }) => (ambition === "controlTrade" ? 14 : 2) + (government === "merchantRepublic" ? 10 : 0),
  scientific: (campaign, { id }) => clamp(techsOf(campaign, id).length * 1.2, 0, 14),
  regional: (_, { ambition, behaviour }) => (ambition === "keepPeace" ? 14 : 2) + (behaviour === "isolationist" ? -16 : 0),
};

/** Pourquoi un royaume rejoindrait un bloc, ou s'en tiendrait à l'écart. */
export function judgeBloc(campaign: Campaign, bloc: Pick<Bloc, "kind" | "members" | "against" | "founderId">, id: KingdomId): BlocVerdict {
  const { realm } = campaign;
  const kingdom = kingdomOf(realm, id);
  const others = bloc.members.filter((member) => member !== id);
  const scores = others.map((other) => scoreBetween(campaign, id, other));
  const hops = hopsIn(realm, kingdom.capitalId);
  const near = Math.min(9, ...others.map((other) => hops.get(kingdomOf(realm, other).capitalId) ?? 9));
  const foes = new Set(enemiesOf(realm, id));
  const factors = ([
    { id: "relation", points: (sum(scores) / Math.max(1, scores.length)) * 0.7 },
    { id: "founder", points: scoreBetween(campaign, id, bloc.founderId) * 0.25 },
    { id: "trust", points: (sum(others.map((other) => trustBetween(realm, id, other))) / Math.max(1, others.length) - 50) * 0.4 },
    { id: "threat", points: bloc.against ? (foes.has(bloc.against) ? 24 : mainThreat(campaign, id) === bloc.against ? 18 : 0) : 0 },
    { id: "target", points: bloc.against && bloc.against !== id ? Math.min(0, -scoreBetween(campaign, id, bloc.against) * 0.5) : 0 },
    { id: "interest", points: INTEREST[bloc.kind](campaign, kingdom) },
    { id: "rival", points: others.some((other) => isRival(realm, id, other) || areAtWar(realm, id, other)) ? -45 : 0 },
    { id: "temper", points: (TEMPERS[kingdom.behaviour].trust - 1) * 14 },
    { id: "weight", points: Math.min(10, (others.length - 1) * 4) },
    { id: "distance", points: (4 - near) * (bloc.kind === "economic" || bloc.kind === "scientific" ? 1.5 : 4) },
  ] satisfies { id: BlocFactorId; points: number }[]).map((factor) => ({ ...factor, points: Math.round(factor.points) })).filter(({ points }) => points !== 0);
  return { factors, total: sum(factors.map(({ points }) => points)) - 14 };
}
export const chanceToJoin = ({ total }: BlocVerdict): number => clamp(Math.round(50 + total * 3), 0, 100);

/* ---------- Fonder, inviter, quitter ---------- */

export type BlocRefusal = { reason: "blocLimit" | "sameKind" | "blocFull" | "alreadyMember" | "noContact" | "atWar" | "blocGone" | "blocTarget" | "founderOnly" } | { reason: "blocRest"; weeks: number } | { reason: "resources"; missing: ResourceAmounts };
type Result = { ok: true; campaign: Campaign; joined?: boolean } | { ok: false; refusal: BlocRefusal };
const no = (refusal: BlocRefusal): Result => ({ ok: false, refusal });
const missing = (campaign: Campaign, id: KingdomId, cost: ResourceAmounts): ResourceAmounts => {
  const stocks = id === campaign.realm.playerId ? campaign.stocks : kingdomOf(campaign.realm, id).stocks;
  return Object.fromEntries((Object.entries(cost) as [keyof typeof stocks, number][]).filter(([resource, amount]) => stocks[resource] < amount).map(([resource, amount]) => [resource, Math.ceil(amount - stocks[resource])]));
};

export function checkFoundBloc(campaign: Campaign, founderId: KingdomId, kind: BlocKind, against: KingdomId | null = null): BlocRefusal | null {
  const own = blocsOf(campaign, founderId);
  if (own.some((bloc) => bloc.kind === kind)) return { reason: "sameKind" };
  if (own.length >= BLOCS_EACH || campaign.statecraft.blocs.length >= BLOCS_MOST) return { reason: "blocLimit" };
  if (against && (against === founderId || kingdomOf(campaign.realm, against).fallenWeek !== null)) return { reason: "blocTarget" };
  return canPay(campaign, founderId, BLOC_COST) ? null : { reason: "resources", missing: missing(campaign, founderId, BLOC_COST) };
}

/** Un bloc commence à deux : le fondateur et une première cour qui accepte. */
export function foundBloc(campaign: Campaign, founderId: KingdomId, kind: BlocKind, first: KingdomId, against: KingdomId | null = null): Result {
  const refusal = checkFoundBloc(campaign, founderId, kind, against) ?? checkInvitee(campaign, founderId, kind, first, against);
  if (refusal) return no(refusal);
  const draft = { kind, members: [founderId], against, founderId };
  const week = thisWeek(campaign);
  const paid = pay(campaign, founderId, BLOC_COST);
  const isPlayer = first === campaign.realm.playerId;
  const accepts = isPlayer || realmRandom(campaign.worldSeed, `bloc-${week}-${founderId}-${first}-${kind}`).next() * 100 < chanceToJoin(judgeBloc(campaign, draft, first));
  if (!accepts) return { ok: true, joined: false, campaign: withRealm(paid, remember(paid.realm, founderId, first, "refusal", -2)) };
  const { nextId, blocs } = campaign.statecraft;
  const name = new NameSmith(randomFor(campaign.worldSeed, `bloc-name-${nextId}`), []).create("outland");
  const bloc: Bloc = { id: `bloc-${nextId}`, kind, name, founderId, members: [founderId, first], formed: week, cohesion: 55, against };
  let next = editStatecraft(paid, { nextId: nextId + 1, blocs: [...blocs, bloc] });
  next = withRealm(next, shiftTrust(remember(next.realm, founderId, first, "council", 5), founderId, first, 4));
  if (against) next = withRealm(next, remember(next.realm, founderId, against, "council", -6));
  return { ok: true, joined: true, campaign: tell(next, "blocFormed", bloc, against === next.realm.playerId ? "bad" : "good") };
}

function checkInvitee(campaign: Campaign, from: KingdomId, kind: BlocKind, id: KingdomId, against: KingdomId | null): BlocRefusal | null {
  const { realm } = campaign;
  if (kingdomOf(realm, id).fallenWeek !== null || id === from) return { reason: "blocGone" };
  if (against === id) return { reason: "blocTarget" };
  if (areAtWar(realm, from, id)) return { reason: "atWar" };
  if (!haveContact(realm, from, id)) return { reason: "noContact" };
  const own = blocsOf(campaign, id);
  return own.some((bloc) => bloc.kind === kind) ? { reason: "sameKind" } : own.length >= BLOCS_EACH ? { reason: "blocLimit" } : null;
}

export function checkInvite(campaign: Campaign, from: KingdomId, blocId: string, id: KingdomId): BlocRefusal | null {
  const bloc = campaign.statecraft.blocs.find((other) => other.id === blocId);
  if (!bloc || !bloc.members.includes(from)) return { reason: "blocGone" };
  if (bloc.members.includes(id)) return { reason: "alreadyMember" };
  if (bloc.members.length >= MEMBERS_MOST) return { reason: "blocFull" };
  const refusal = checkInvitee(campaign, from, bloc.kind, id, bloc.against);
  if (refusal) return refusal;
  const last = campaign.realm.cooldowns[`bloc:${blocId}:${id}`];
  const wait = last === undefined ? 0 : last + REST - thisWeek(campaign);
  if (wait > 0) return { reason: "blocRest", weeks: wait };
  return canPay(campaign, from, INVITE_COST) ? null : { reason: "resources", missing: missing(campaign, from, INVITE_COST) };
}
export function inviteToBloc(campaign: Campaign, from: KingdomId, blocId: string, id: KingdomId): Result {
  const refusal = checkInvite(campaign, from, blocId, id);
  if (refusal) return no(refusal);
  const week = thisWeek(campaign);
  const bloc = campaign.statecraft.blocs.find((other) => other.id === blocId)!;
  const paid = pay(campaign, from, INVITE_COST);
  const asked = withRealm(paid, { ...paid.realm, cooldowns: { ...paid.realm.cooldowns, [`bloc:${blocId}:${id}`]: week } });
  if (id === campaign.realm.playerId) return { ok: true, joined: false, campaign: invitePlayer(asked, bloc, from) };
  const accepts = realmRandom(campaign.worldSeed, `invite-${week}-${blocId}-${id}`).next() * 100 < chanceToJoin(judgeBloc(campaign, bloc, id));
  return { ok: true, joined: accepts, campaign: accepts ? joinBloc(asked, blocId, id) : withRealm(asked, remember(asked.realm, from, id, "refusal", -2)) };
}
function invitePlayer(campaign: Campaign, bloc: Bloc, from: KingdomId): Campaign {
  const { nextId, invitations } = campaign.statecraft;
  if (invitations.some(({ blocId }) => blocId === bloc.id)) return campaign;
  const next = editStatecraft(campaign, { nextId: nextId + 1, invitations: [...invitations, { id: `invitation-${nextId}`, blocId: bloc.id, from, until: thisWeek(campaign) + INVITE_WEEKS }] });
  return note(next, "blocInvite", { weight: 2, tone: "good", params: { bloc: bloc.name, kind: bloc.kind, kingdom: kingdomOf(campaign.realm, from).name }, link: { to: "view", view: "blocs" } });
}
export function joinBloc(campaign: Campaign, blocId: string, id: KingdomId): Campaign {
  const bloc = campaign.statecraft.blocs.find((other) => other.id === blocId);
  if (!bloc || bloc.members.includes(id)) return campaign;
  let next = editStatecraft(campaign, { blocs: campaign.statecraft.blocs.map((other) => (other.id === blocId ? { ...other, members: [...other.members, id], cohesion: Math.min(100, other.cohesion + 3) } : other)) });
  for (const member of bloc.members) next = withRealm(next, shiftTrust(remember(next.realm, member, id, "council", 4), member, id, 2));
  if (bloc.against) next = withRealm(next, remember(next.realm, id, bloc.against, "council", -5));
  return tell(next, "blocJoined", bloc, "good", id);
}
export function leaveBloc(campaign: Campaign, blocId: string, id: KingdomId): Campaign {
  const bloc = campaign.statecraft.blocs.find((other) => other.id === blocId);
  if (!bloc || !bloc.members.includes(id)) return campaign;
  let next = editStatecraft(campaign, { blocs: campaign.statecraft.blocs.map((other) => (other.id === blocId ? { ...other, members: other.members.filter((member) => member !== id), founderId: other.founderId === id ? (other.members.find((member) => member !== id) ?? id) : other.founderId, cohesion: Math.max(0, other.cohesion - 12) } : other)) });
  for (const member of bloc.members) if (member !== id) next = withRealm(next, shiftTrust(remember(next.realm, id, member, "desertion", -6), id, member, -5));
  return tidy(tell(next, "blocLeft", bloc, "plain", id));
}
export function answerInvitation(campaign: Campaign, invitationId: string, accept: boolean): Result {
  const { invitations, blocs } = campaign.statecraft;
  const invitation = invitations.find(({ id }) => id === invitationId);
  const bloc = invitation && blocs.find(({ id }) => id === invitation.blocId);
  if (!invitation || !bloc) return no({ reason: "blocGone" });
  const { playerId } = campaign.realm;
  if (accept) {
    const own = blocsOf(campaign, playerId);
    if (own.some(({ kind }) => kind === bloc.kind)) return no({ reason: "sameKind" });
    if (own.length >= BLOCS_EACH) return no({ reason: "blocLimit" });
  }
  const rest = editStatecraft(campaign, { invitations: invitations.filter((other) => other !== invitation) });
  return { ok: true, joined: accept, campaign: accept ? joinBloc(rest, bloc.id, playerId) : withRealm(rest, remember(rest.realm, playerId, invitation.from, "refusal", -3)) };
}

const involvesPlayer = ({ realm }: Campaign, { members, against }: Bloc) => members.includes(realm.playerId) || against === realm.playerId;
const tell = (campaign: Campaign, kind: "blocFormed" | "blocJoined" | "blocLeft" | "blocDissolved", bloc: Bloc, tone: "good" | "bad" | "plain", who: KingdomId = bloc.founderId): Campaign =>
  note(campaign, kind, { weight: involvesPlayer(campaign, bloc) || who === campaign.realm.playerId ? 2 : 1, tone, params: { bloc: bloc.name, kind: bloc.kind, kingdom: kingdomOf(campaign.realm, who).name, members: bloc.members.length }, link: who === campaign.realm.playerId ? null : { to: "kingdom", id: who } });

/** Un bloc à un seul membre n'en est plus un. */
function tidy(campaign: Campaign): Campaign {
  const { blocs, invitations, dissolved } = campaign.statecraft;
  const gone = blocs.filter(({ members, cohesion }) => members.length < 2 || cohesion <= 0);
  if (gone.length === 0) return campaign;
  const next = editStatecraft(campaign, { blocs: blocs.filter((bloc) => !gone.includes(bloc)), invitations: invitations.filter(({ blocId }) => !gone.some(({ id }) => id === blocId)), dissolved: [...dissolved, ...gone.map(({ name, kind }) => ({ name, kind, week: thisWeek(campaign) }))].slice(-12) });
  return gone.reduce((state, bloc) => tell(state, "blocDissolved", bloc, "plain"), next);
}

/* ---------- La vie des blocs ---------- */

/** Cohésion visée : l'entente de tous les membres, et la crainte commune. */
export function cohesionGoal(campaign: Campaign, { members, against }: Bloc): number {
  const pairs = members.flatMap((a, rank) => members.slice(rank + 1).map((b) => scoreBetween(campaign, a, b)));
  const mood = sum(pairs) / Math.max(1, pairs.length);
  const isFeared = against !== null && (members.some((id) => areAtWar(campaign.realm, id, against)) || (members[0] !== undefined && mainThreat(campaign, members[0]) === against));
  return clamp(36 + mood * 0.75 + (isFeared ? 12 : 0) - Math.max(0, members.length - 4) * 6, 0, 100);
}

/** Une semaine : la cohésion bouge, les membres fâchés partent, et quelques cours cherchent des partenaires. */
export function advanceBlocs(campaign: Campaign): Campaign {
  const week = thisWeek(campaign);
  const { realm } = campaign;
  let next = editStatecraft(campaign, {
    invitations: campaign.statecraft.invitations.filter(({ until }) => until > week),
    blocs: campaign.statecraft.blocs.map((bloc, rank) => {
      // Chaque bloc fait le point à son tour, toutes les trois semaines.
      if ((week + rank) % ROUND !== 0 && bloc.members.every((id) => kingdomOf(realm, id).fallenWeek === null)) return bloc;
      const members = bloc.members.filter((id) => kingdomOf(realm, id).fallenWeek === null);
      const against = bloc.against && kingdomOf(realm, bloc.against).fallenWeek === null ? bloc.against : null;
      const goal = cohesionGoal(campaign, { ...bloc, members, against });
      return { ...bloc, members, against, founderId: members.includes(bloc.founderId) ? bloc.founderId : (members[0] ?? bloc.founderId), cohesion: Math.round(clamp(bloc.cohesion + clamp((goal - bloc.cohesion) * 0.24, -7, 4), 0, 100) * 10) / 10 };
    }),
  });
  // Deux membres en guerre ne siègent plus ensemble ; une cour qui ne s'y retrouve plus s'en va.
  for (const [rank, { id, members }] of next.statecraft.blocs.entries()) {
    if ((week + rank) % ROUND !== 0) continue;
    for (const member of members) {
      if (member === realm.playerId) continue;
      const others = members.filter((other) => other !== member);
      const isTorn = others.some((other) => areAtWar(realm, member, other));
      const mood = sum(others.map((other) => scoreBetween(next, member, other))) / Math.max(1, others.length);
      if (isTorn || (mood < -14 && realmRandom(campaign.worldSeed, `leave-${week}-${id}-${member}`).chance(0.5))) next = leaveBloc(next, id, member);
    }
  }
  next = tidy(next);
  // Un bloc paie un peu ses membres : marchés ouverts ou savoir partagé.
  for (const { kind, members } of next.statecraft.blocs) if (kind === "economic") for (const id of members) if (id !== realm.playerId) next = earn(next, id, { gold: (members.length - 1) * 4 });
  if (week % ROUND !== 0 || week < 12) return next;
  const courts = foreignKingdoms(realm);
  const court = courts[(week / ROUND) % Math.max(1, courts.length)];
  return court ? considerBlocs(next, court.id) : next;
}

/** Une cour cherche des partenaires quand elle a peur, quand elle commerce, ou quand elle a grandi. */
export function considerBlocs(campaign: Campaign, id: KingdomId): Campaign {
  const { realm } = campaign;
  const week = thisWeek(campaign);
  const kingdom = kingdomOf(realm, id);
  if (kingdom.behaviour === "isolationist" || kingdom.crisisUntil !== null || !canPay(campaign, id, { ...BLOC_COST, gold: 260 })) return campaign;
  const random = realmRandom(campaign.worldSeed, `blocs-${week}-${id}`);
  // D'abord agrandir le bloc où l'on siège déjà.
  const own = blocsOf(campaign, id);
  for (const bloc of own) {
    if (bloc.members.length >= MEMBERS_MOST - 1 || bloc.cohesion < 40 || !random.chance(0.5)) continue;
    const [guest] = standingKingdoms(realm).filter((other) => !bloc.members.includes(other.id) && checkInvite(campaign, id, bloc.id, other.id) === null).map((other) => ({ id: other.id, total: other.id === realm.playerId ? scoreBetween(campaign, id, other.id) - 18 : judgeBloc(campaign, bloc, other.id).total })).filter(({ total }) => total > 4).toSorted((a, b) => b.total - a.total || a.id.localeCompare(b.id));
    if (guest) { const result = inviteToBloc(campaign, id, bloc.id, guest.id); if (result.ok) return result.campaign; }
  }
  if (own.length > 0 && !random.chance(0.3)) return campaign;
  const threat = mainThreat(campaign, id);
  const wishes: { kind: BlocKind; against: KingdomId | null }[] = [
    ...(threat ? [{ kind: "defensive" as const, against: threat }] : []),
    ...(kingdom.ambition === "controlTrade" || kingdom.government === "merchantRepublic" ? [{ kind: "economic" as const, against: null }] : []),
    ...(kingdom.behaviour === "aggressive" || kingdom.ambition === "raiseArmies" ? [{ kind: "military" as const, against: threat }] : []),
    ...(techsOf(campaign, id).length >= 6 ? [{ kind: "scientific" as const, against: null }] : []),
    ...(kingdom.ambition === "keepPeace" || landsOf(realm, id).length >= 4 ? [{ kind: "regional" as const, against: null }] : []),
  ];
  for (const { kind, against } of wishes) {
    if (checkFoundBloc(campaign, id, kind, against) !== null) continue;
    const [partner] = foreignKingdoms(realm).filter((other) => other.id !== id && checkInvitee(campaign, id, kind, other.id, against) === null)
      .map((other) => ({ id: other.id, total: judgeBloc(campaign, { kind, members: [id], against, founderId: id }, other.id).total })).filter(({ total }) => total > 2).toSorted((a, b) => b.total - a.total || a.id.localeCompare(b.id));
    if (!partner) continue;
    const result = foundBloc(campaign, id, kind, partner.id, against);
    if (result.ok) return result.joined ? decide(result.campaign, id, "bloc", against ? "threat" : kind === "economic" ? "commerce" : "interest", partner.id, kind) : result.campaign;
  }
  return campaign;
}
