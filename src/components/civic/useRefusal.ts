import { describeCivic } from "@/i18n/describeCivic";
import { describeLivingRefusal } from "@/i18n/describeLiving";
import { useCampaign } from "@/state/CampaignProvider";
import { performCivic, type CivicAct } from "@/state/civicActs";

/** Raison d'un refus, demandée à la règle elle-même : l'écran ne la devine jamais. */
export function useRefusal() {
  const { campaign } = useCampaign();
  return (act: CivicAct): string | null => { const result = performCivic(campaign, act); return result.ok ? null : describeCivic(result.refusal, describeLivingRefusal); };
}
