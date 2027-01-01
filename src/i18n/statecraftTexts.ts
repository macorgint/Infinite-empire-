import { statecraftTextsFr } from "./fr/statecraftTexts";
import { live, type Full } from "./language";
import type { AccordFactorId, AccordRefusal, BlocFactorId, BlocRefusal, ConcessionId, ConcessionRefusal, DependencyFactorId, StandingReason } from "@/core/statecraft";
import type { AccordKind, BlocKind, StandingId } from "@/core/types";

const standings: Record<StandingId, { name: string; text: string }> = {
  hostile: { name: "Hostile", text: "At war, or one insult away from it." }, tense: { name: "Tense", text: "Every word is weighed. A quarrel could grow." }, neutral: { name: "Neutral", text: "Neither friend nor enemy. Everything can still be built." },
  friendly: { name: "Friendly", text: "They listen, and your proposals are welcome." }, allied: { name: "Allied", text: "Bound by an alliance or by protection." }, rival: { name: "Rival", text: "A declared rivalry stands between the two crowns." },
  dependent: { name: "Dependent", text: "One of them can no longer do without the other." }, partner: { name: "Strategic partner", text: "Shared agreements or a shared bloc hold both sides together." },
};
const reasons: Record<StandingReason, string> = {
  war: "You are at war.", vassal: "They are your vassal.", overlord: "They are your overlord.", alliance: "An alliance binds you.", rivalry: "A rivalry was declared.", bloc: "You sit in the same bloc.", accord: "A state partnership on Summat links you.", agreements: "Several agreements link you.", dependency: "Their economy leans on yours.", score: "This follows from the relation itself.",
};
const kinds: Record<BlocKind, { name: string; text: string; benefit: string }> = {
  defensive: { name: "Defensive coalition", text: "Members come to help if one of them is attacked.", benefit: "Every member may defend you." },
  military: { name: "Military alliance bloc", text: "Armies plan together and share their depots.", benefit: "Members defend each other. Army upkeep falls by 2% for each partner." },
  economic: { name: "Economic alliance", text: "Lower duties and shared caravanserais.", benefit: "Trade profit grows by 3% for each partner." },
  scientific: { name: "Scientific partnership", text: "Scholars and books travel freely.", benefit: "Research grows by 4% for each partner." },
  regional: { name: "Regional political bloc", text: "Neighbours who prefer to settle matters among themselves.", benefit: "Diplomacy improves by 3 points for each partner." },
};
const blocFactors: Record<BlocFactorId, string> = { relation: "Relations with the members", founder: "Relation with the founder", trust: "Trust between the courts", threat: "A common threat", target: "Reluctance to turn against that power", interest: "What this ruler seeks", rival: "A rival or an enemy sits in it", temper: "Character of the ruler", weight: "Weight of the bloc", distance: "Distance" };
const blocRefusals: Record<Exclude<BlocRefusal["reason"], "blocRest" | "resources">, string> = {
  blocLimit: "A crown cannot sit in more than two blocs, and the world has room for five.", sameKind: "One of you already belongs to a bloc of this kind.", blocFull: "This bloc already has six members.", alreadyMember: "They already belong to it.", noContact: "Establish relations with them first.", atWar: "You are at war with them.", blocGone: "This bloc or this invitation no longer exists.", blocTarget: "A bloc cannot be turned against this kingdom.", founderOnly: "Only the founder can do this.",
};
const accords: Record<AccordKind, { name: string; text: string; effect: string }> = {
  preferential: { name: "Preferential contract", text: "Regular Summat at a friendly price.", effect: "Easier to sign, a lower price, a warmer relation." },
  partnership: { name: "State partnership", text: "Both crowns seal every shipment and share what they learn.", effect: "Research +4%, access to controlled markets, and a law that softens faster." },
  exclusive: { name: "Exclusive supply", text: "They pay more, and you sell to nobody else.", effect: "The best price and the deepest dependence. Selling elsewhere breaks your word." },
};
const accordFactors: Record<AccordFactorId, string> = { relation: "Relation", trust: "Trust in your word", demand: "Demand for Summat", treaty: "Trade agreement", price: "Price of this accord", dependence: "They already depend on you", rival: "Declared rivalry", law: "Their law on Summat", record: "Contracts kept or broken" };
const accordRefusals: Record<"hasAccord" | "notExclusive" | "noMarket" | "exportsClosed" | "unmet" | "unwilling", string> = {
  hasAccord: "An accord with this kingdom is already running.", notExclusive: "Exclusivity is impossible while another kingdom receives Summat under contract.", noMarket: "You know no market you could reach there.", exportsClosed: "You have suspended exports to this kingdom.", unmet: "You have not met this kingdom yet.", unwilling: "They would refuse these terms. See the reasons.",
};
const dependencyFactors: Record<DependencyFactorId, string> = { commerce: "Trade with Nephar", summat: "Summat they receive", accord: "State accord", partnership: "Shared research and seals" };
const concessions: Record<ConcessionId, { name: string; text: string }> = {
  softenLaw: { name: "A softer law on Summat", text: "Their law moves one step towards legality." }, leaveBloc: { name: "Leave a hostile bloc", text: "They leave the coalition that watches you." }, payment: { name: "A payment", text: "A single payment from their treasury." },
};
const weeks = (count: number) => (count === 1 ? "1 week" : `${count} weeks`);

const englishStatecraftTexts = {
  ways: { first: (action: string) => `First: ${action}`, war: "Look for peace", technology: "Open the technology tree", family: "See the family", resources: "See the stores", building: "See the building", explore: "Plan an expedition", ages: "See the Ages of Nephar" },
  standings, reasons, accords, accordFactors, dependencyFactors, concessions, standing: "Position",
  blocs: {
    kinds, factors: blocFactors, title: "Blocs", intro: "Several crowns around one interest. Blocs form, grow and break without you, too.", none: "No bloc exists yet. Courts look for partners when they feel threatened or see a profit.", members: "Members", founder: "Founder", since: (when: string) => `Formed ${when}`, cohesion: "Cohesion", against: (name: string) => `Watches ${name}`, noTarget: "Aimed at no one",
    cohesionNote: "Cohesion follows the relations between members. At zero, the bloc falls apart.", yours: "You are a member", found: "Found a bloc", foundNote: "A bloc needs a first partner. Choose its purpose, then who to ask.", purpose: "Purpose", partner: "First partner", target: "Power to watch", nobody: "Nobody", chance: (percent: number) => `${percent}% chance they accept`, propose: "Propose the bloc", invite: "Invite", invited: "Invitation", join: "Join the bloc", decline: "Decline", leave: "Leave the bloc", leaveNote: "Members will remember it for a while.", expires: (count: number) => `Answer within ${weeks(count)}`, dissolved: "Blocs that ended", refused: (name: string) => `${name} declined.`, accepted: (name: string) => `${name} accepted.`, why: "Why they would or would not",
    refusals: { ...blocRefusals, blocRest: (count: number) => `They were asked not long ago. Wait ${weeks(count)}.` },
  },
  accord: {
    title: "Summat diplomacy", kingdom: "Kingdom", intro: "Nephar makes most of the Summat in the known world. Who receives it, and on what terms, is a matter of state.", sign: "Sign the accord", active: "Accord in force", none: "No accord with this kingdom.", price: "Price per unit", quantity: "Units per delivery", schedule: (deliveries: number, days: number) => `${deliveries} deliveries, one every ${days} days`, end: "End the accord", endNote: "They will see it as a broken promise.", willing: "They would accept", unwilling: "They would refuse", until: (when: string) => `Runs until ${when}`, most: (count: number) => `A caravan carries up to ${count}`, delivered: (done: number, all: number) => `${done} of ${all} delivered`,
    supplied: "Summat received", perWeek: (amount: string) => `${amount} a week`, refusals: accordRefusals,
  },
  dependency: { title: "Dependence on Nephar", none: "This kingdom does not depend on you.", note: "A dependent kingdom hesitates before breaking a treaty or going to war with you. It also resents every closed gate.", needed: (score: number) => `Reaches political weight at ${score}`, top: "Kingdoms that depend on you", nobody: "Nobody depends on Nephar yet. Regular Summat deliveries and trade create dependence." },
  bans: {
    title: "Export control", intro: "You can close the depots for a time. Demand does not vanish: smugglers serve it, and dependent courts protest.", all: "Every kingdom", target: "Suspend exports to", length: "For how long", weeks, apply: "Suspend exports", lift: "Reopen the depots", active: (name: string, count: number) => `${name}: closed for ${weeks(count)} more`, effects: "Expected effects", contracts: (count: number) => (count === 0 ? "No contract is affected." : count === 1 ? "1 contract ends at once." : `${count} contracts end at once.`), hurt: (name: string, change: string) => `${name}: relation ${change}`, tariffs: "Kingdoms that depend on you may answer with duties on your goods.",
  },
  concession: { title: "Use their dependence", note: "Ask for something they would never give a stranger. The answer depends on how much they need you.", ask: "Ask", chance: (percent: number) => `${percent}% chance`, payment: (gold: string) => `Up to ${gold} cobalt`, won: "They gave way.", lost: "They refused, and will remember that you asked." },
  concessionRefusals: { notDependent: (needed: number) => `Their dependence must reach ${needed}.`, cooldown: (count: number) => `You asked not long ago. Wait ${weeks(count)}.`, noConcession: "There is nothing of this kind to ask for." } satisfies Record<ConcessionRefusal["reason"], unknown>,
  influence: { title: "Influence", leading: "Leading power", others: "Other influences", contested: "Contested", contestedNote: "Two powers weigh almost the same here.", vulnerable: "Open to influence", vulnerableNote: "An independent land that a great power could draw in.", none: "No power weighs much here.", share: (percent: number) => `${percent}%`, reach: "Your reach abroad", lands: (count: number) => (count === 1 ? "1 foreign province" : `${count} foreign provinces`), leadingCount: (count: number) => `Leading in ${count}`, contestedCount: (count: number) => `Contested in ${count}`, powers: "Regional powers", powerLands: (count: number) => `Leads in ${count} provinces`, note: "Influence follows distance, strength, trade routes, culture, claims and embassies." },
  notes: {
    blocFormed: (kingdom: string, bloc: string, kind: string) => `${kingdom} founds the ${bloc} bloc: ${kind.toLowerCase()}.`, blocJoined: (kingdom: string, bloc: string) => `${kingdom} joins the ${bloc} bloc.`, blocLeft: (kingdom: string, bloc: string) => `${kingdom} leaves the ${bloc} bloc.`, blocDissolved: (bloc: string) => `The ${bloc} bloc falls apart.`, blocInvite: (kingdom: string, bloc: string, kind: string) => `${kingdom} invites you to join the ${bloc} bloc: ${kind.toLowerCase()}.`,
    accordSigned: (kingdom: string, kind: string, count: number) => `${kind} signed with ${kingdom}: ${count} Summat per delivery.`, accordEnded: (kingdom: string, kind: string, done: boolean) => (done ? `The ${kind.toLowerCase()} with ${kingdom} was honoured to the end.` : `The ${kind.toLowerCase()} with ${kingdom} has ended early.`),
    exportBan: (kingdom: string, count: number) => (kingdom ? `Summat exports to ${kingdom} are suspended for ${weeks(count)}.` : `All Summat exports are suspended for ${weeks(count)}.`), exportBanLifted: (kingdom: string) => (kingdom ? `Summat exports to ${kingdom} resume.` : "Summat exports resume."),
    concession: (kingdom: string, wish: string, won: boolean) => (won ? `${kingdom} gives way: ${wish.toLowerCase()}.` : `${kingdom} refuses: ${wish.toLowerCase()}.`), realmFractured: (kingdom: string, count: number) => `${kingdom} breaks apart: ${count === 1 ? "1 outer province declares itself free" : `${count} outer provinces declare themselves free`}.`, foreignEmbargo: (kingdom: string) => `${kingdom} closes its markets to your caravans.`,
  },
  told: { bloc: (name: string) => `The ${name} bloc is founded.`, accord: "The accord is signed.", ended: "The accord is over.", ban: "Exports are suspended.", lifted: "The depots are open again.", joined: "You joined the bloc.", declined: "You declined the invitation.", left: "You left the bloc." },
};
export const statecraftTexts = live(englishStatecraftTexts, statecraftTextsFr);
export type StatecraftTexts = Full<typeof englishStatecraftTexts>;
export type AccordRefusalReason = AccordRefusal["reason"];
