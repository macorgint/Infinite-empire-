import { buildWork, charterTown, foundCity, pauseWork, removeWork, renameCity, setScale, upgradeWork, workById, type FoundingRefusal, type WorkRefusalV11 } from "@/core/cities";
import { abandonRoad, repairRoad, upgradeRoad, type RoadRefusal } from "@/core/roads";
import {
  answerAffair, answerDelegation, checkScale, setDomestic, setPolicy, setQuota, setReserve, setStance, type AffairRefusal, type DelegationAnswer, type DelegationRefusal, type PolicyRefusal, type ScaleRefusal,
} from "@/core/summat";
import { assignCaravan, canUse, commissionCaravan, moveDepot, recallConvoy, repairCaravan, setCaravanMode, upgradeCaravan, type FleetRefusal, type RouteOrder } from "@/core/trade";
import type { Campaign, CaravanMode, CityId, NetworkStance, PlantScale, RoadUpgradeId, SettlementId, SummatPolicy, TransportId, WorkId } from "@/core/types";

/** Ordres de la version 11 : villes, ouvrages, routes, caravanes et industrie du Summat. */
export type CivicAct =
  | { kind: "foundCity"; tile: number; name: string }
  | { kind: "charterTown"; id: SettlementId }
  | { kind: "renameCity"; id: CityId; name: string }
  | { kind: "buildWork"; cityId: CityId; type: WorkId; tile: number | null }
  | { kind: "upgradeWork"; id: string }
  | { kind: "removeWork"; id: string }
  | { kind: "pauseWork"; id: string }
  | { kind: "scaleWork"; id: string; scale: PlantScale }
  | { kind: "upgradeRoad"; id: string; upgrade: RoadUpgradeId }
  | { kind: "repairRoad"; id: string }
  | { kind: "abandonRoad"; id: string }
  | { kind: "commissionCaravan"; transport: TransportId; depotId: SettlementId }
  | { kind: "assignCaravan"; id: string; routeId: string | null }
  | { kind: "caravanMode"; id: string; mode: CaravanMode }
  | { kind: "moveDepot"; id: string; depotId: SettlementId }
  | { kind: "repairCaravan"; id: string }
  | { kind: "upgradeCaravan"; id: string }
  | { kind: "recallConvoy"; routeId: string }
  | { kind: "summatPolicy"; policy: SummatPolicy }
  | { kind: "summatStance"; stance: NetworkStance }
  | { kind: "summatDomestic"; on: boolean }
  | { kind: "summatQuota"; quota: number }
  | { kind: "crystalReserve"; use: "research" | "industry"; amount: number }
  | { kind: "answerDelegation"; id: string; answer: DelegationAnswer; carrier?: Pick<RouteOrder, "transport" | "guard" | "merchantId"> }
  | { kind: "answerAffair"; id: string; choice: string };

export type CivicRefusal =
  | { reason: "civic"; area: "founding"; refusal: FoundingRefusal }
  | { reason: "civic"; area: "work"; refusal: WorkRefusalV11 }
  | { reason: "civic"; area: "road"; refusal: RoadRefusal }
  | { reason: "civic"; area: "fleet"; refusal: FleetRefusal }
  | { reason: "civic"; area: "scale"; refusal: ScaleRefusal }
  | { reason: "civic"; area: "policy"; refusal: PolicyRefusal }
  | { reason: "civic"; area: "delegation"; refusal: DelegationRefusal }
  | { reason: "civic"; area: "affair"; refusal: AffairRefusal };
type CivicResult = { ok: true; campaign: Campaign } | { ok: false; refusal: CivicRefusal };
type Raw<R> = { ok: true; campaign: Campaign } | { ok: false; refusal: R };

const KINDS: readonly string[] = [
  "foundCity", "charterTown", "renameCity", "buildWork", "upgradeWork", "removeWork", "pauseWork", "scaleWork", "upgradeRoad", "repairRoad", "abandonRoad", "commissionCaravan", "assignCaravan", "caravanMode", "moveDepot", "repairCaravan",
  "upgradeCaravan", "recallConvoy", "summatPolicy", "summatStance", "summatDomestic", "summatQuota", "crystalReserve", "answerDelegation", "answerAffair",
] satisfies CivicAct["kind"][];
export const isCivic = (act: { kind: string }): act is CivicAct => KINDS.includes(act.kind);

export function performCivic(campaign: Campaign, act: CivicAct): CivicResult {
  const done = (next: Campaign): CivicResult => ({ ok: true, campaign: next });
  const told = <R>(area: CivicRefusal["area"], result: Raw<R>): CivicResult => (result.ok ? { ok: true, campaign: result.campaign } : { ok: false, refusal: { reason: "civic", area, refusal: result.refusal } as CivicRefusal });
  const { playerId } = campaign.realm;
  // Un ordre ne touche que ce qui appartient à l'empire.
  const isOwn = (id: string) => { const work = workById(campaign, id); return work !== undefined && campaign.realm.lands[work.landId]?.ownerId === playerId; };
  switch (act.kind) {
    case "foundCity": return told("founding", foundCity(campaign, playerId, act.tile, act.name));
    case "charterTown": return told("founding", charterTown(campaign, playerId, act.id));
    case "renameCity": return done(renameCity(campaign, act.id, act.name));
    case "buildWork": return told("work", buildWork(campaign, act.cityId, act.type, act.tile));
    case "upgradeWork": return isOwn(act.id) ? told("work", upgradeWork(campaign, act.id)) : done(campaign);
    case "removeWork": return done(isOwn(act.id) ? removeWork(campaign, act.id) : campaign);
    case "pauseWork": return done(isOwn(act.id) ? pauseWork(campaign, act.id) : campaign);
    case "scaleWork": {
      const work = workById(campaign, act.id);
      if (!work || !isOwn(act.id)) return done(campaign);
      const refusal = checkScale(campaign, work.type, act.scale);
      return refusal ? { ok: false, refusal: { reason: "civic", area: "scale", refusal } } : done(setScale(campaign, act.id, act.scale));
    }
    case "upgradeRoad": return told("road", upgradeRoad(campaign, act.id, act.upgrade));
    case "repairRoad": return told("road", repairRoad(campaign, act.id));
    case "abandonRoad": return done(abandonRoad(campaign, act.id));
    case "commissionCaravan": return told("fleet", commissionCaravan(campaign, act.transport, act.depotId, canUse(campaign, act.transport)));
    case "assignCaravan": return told("fleet", assignCaravan(campaign, act.id, act.routeId));
    case "caravanMode": return done(setCaravanMode(campaign, act.id, act.mode));
    case "moveDepot": return done(moveDepot(campaign, act.id, act.depotId));
    case "repairCaravan": return told("fleet", repairCaravan(campaign, act.id));
    case "upgradeCaravan": return told("fleet", upgradeCaravan(campaign, act.id));
    case "recallConvoy": return told("fleet", recallConvoy(campaign, act.routeId));
    case "summatPolicy": return told("policy", setPolicy(campaign, act.policy));
    case "summatStance": return done(setStance(campaign, act.stance));
    case "summatDomestic": return done(setDomestic(campaign, act.on));
    case "summatQuota": return done(setQuota(campaign, act.quota));
    case "crystalReserve": return done(setReserve(campaign, act.use, act.amount));
    case "answerDelegation": return told("delegation", answerDelegation(campaign, act.id, act.answer, act.carrier));
    case "answerAffair": return told("affair", answerAffair(campaign, act.id, act.choice));
  }
}
