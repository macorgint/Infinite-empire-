import { adoptInstitution, proclaimAge, type ProclaimRefusal } from "@/core/ages";
import {
  adoptTradition, backLocalHeir, courtInSecret, dissolveUnion, endAffair, exposeAffair, exposeChild, foundConfederation, grantHolding, grantTitle, legitimise, pressClaim, reconcileBranches, revokeHolding,
  setInheritance, setWill, startIntegration, supportBranch, takeMeasure, tendUnion, withLineage,
  type AffairRefusal, type BranchRefusal, type ClaimRefusal, type HoldingRefusal, type HouseholdRefusal, type TitleRefusal, type UnionCare, type UnionRefusal,
} from "@/core/lineage";
import { weekOf } from "@/core/calendar";
import type { AgeId, Campaign, CharacterId, HouseId, InheritanceId, InstitutionId, KingdomId, MarriageWill, MeasureId, NoticeTopic, ProvinceId, TitleId, TraditionId } from "@/core/types";

/** Ordres de la version 15 : âges, foyer, titres, secrets, maisons nobles et couronnes étrangères. */
export type LineageAct =
  | { kind: "proclaimAge"; institution: InstitutionId }
  | { kind: "adoptInstitution"; age: AgeId; institution: InstitutionId }
  | { kind: "measure"; id: MeasureId }
  | { kind: "tradition"; id: TraditionId }
  | { kind: "inheritance"; id: InheritanceId }
  | { kind: "will"; id: CharacterId; will: MarriageWill }
  | { kind: "grantTitle"; id: CharacterId; title: TitleId }
  | { kind: "supportBranch"; id: CharacterId }
  | { kind: "reconcile"; a: CharacterId; b: CharacterId }
  | { kind: "courtInSecret"; id: CharacterId; otherId: CharacterId }
  | { kind: "endAffair"; id: string }
  | { kind: "revealAffair"; id: string }
  | { kind: "revealChild"; id: CharacterId }
  | { kind: "legitimise"; id: CharacterId }
  | { kind: "grantHolding"; houseId: HouseId; landId: ProvinceId }
  | { kind: "revokeHolding"; houseId: HouseId; landId: ProvinceId }
  | { kind: "pressClaim"; openingId: string; id: CharacterId }
  | { kind: "backHeir"; openingId: string }
  | { kind: "confederation"; kingdomId: KingdomId }
  | { kind: "integration"; id: string }
  | { kind: "tendUnion"; id: string; care: UnionCare }
  | { kind: "dissolveUnion"; id: string }
  | { kind: "quiet"; topic: NoticeTopic; quiet: boolean };

type PlainRefusal = HouseholdRefusal | TitleRefusal | BranchRefusal | AffairRefusal | HoldingRefusal | ClaimRefusal | UnionRefusal;
export type LineageRefusal = { reason: "lineage"; area: "age"; refusal: ProclaimRefusal } | { reason: "lineage"; area: "house"; refusal: PlainRefusal };
type LineageResult = { ok: true; campaign: Campaign } | { ok: false; refusal: LineageRefusal };

const KINDS: ReadonlySet<string> = new Set([
  "proclaimAge", "adoptInstitution", "measure", "tradition", "inheritance", "will", "grantTitle", "supportBranch", "reconcile", "courtInSecret", "endAffair", "revealAffair", "revealChild", "legitimise", "grantHolding", "revokeHolding",
  "pressClaim", "backHeir", "confederation", "integration", "tendUnion", "dissolveUnion", "quiet",
] satisfies LineageAct["kind"][]);
export const isLineage = (act: { kind: string }): act is LineageAct => KINDS.has(act.kind);

export function performLineage(campaign: Campaign, act: LineageAct): LineageResult {
  const done = (next: Campaign): LineageResult => ({ ok: true, campaign: next });
  const told = (result: { ok: true; campaign: Campaign } | { ok: false; refusal: PlainRefusal }): LineageResult => (result.ok ? done(result.campaign) : { ok: false, refusal: { reason: "lineage", area: "house", refusal: result.refusal } });
  const week = weekOf(campaign.day);
  switch (act.kind) {
    case "proclaimAge": {
      const result = proclaimAge(campaign, act.institution);
      return result.ok ? done(result.campaign) : { ok: false, refusal: { reason: "lineage", area: "age", refusal: result.refusal } };
    }
    case "adoptInstitution": return done(adoptInstitution(campaign, act.age, act.institution));
    case "measure": return told(takeMeasure(campaign, act.id));
    case "tradition": return told(adoptTradition(campaign, act.id));
    case "inheritance": return told(setInheritance(campaign, act.id));
    case "will": return done(setWill(campaign, act.id, act.will));
    case "grantTitle": return told(grantTitle(campaign, act.id, act.title));
    case "supportBranch": return told(supportBranch(campaign, act.id));
    case "reconcile": return told(reconcileBranches(campaign, act.a, act.b));
    case "courtInSecret": return told(courtInSecret(campaign, act.id, act.otherId));
    case "endAffair": return done(endAffair(campaign, act.id));
    case "revealAffair": return done(exposeAffair(campaign, act.id, week, true));
    case "revealChild": return done(exposeChild(campaign, act.id, week, true));
    case "legitimise": return told(legitimise(campaign, act.id));
    case "grantHolding": return told(grantHolding(campaign, act.houseId, act.landId));
    case "revokeHolding": return done(revokeHolding(campaign, act.houseId, act.landId));
    case "pressClaim": return told(pressClaim(campaign, act.openingId, act.id));
    case "backHeir": return told(backLocalHeir(campaign, act.openingId));
    case "confederation": return told(foundConfederation(campaign, act.kingdomId));
    case "integration": return told(startIntegration(campaign, act.id));
    case "tendUnion": return told(tendUnion(campaign, act.id, act.care));
    case "dissolveUnion": return done(dissolveUnion(campaign, act.id));
    case "quiet": return done(withLineage(campaign, { quiet: act.quiet ? [...new Set([...campaign.lineage.quiet, act.topic])] : campaign.lineage.quiet.filter((topic) => topic !== act.topic) }));
  }
}
