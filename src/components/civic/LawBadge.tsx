"use client";

import { Rich } from "@/components/text/Rich";
import { Icon } from "@/components/ui/Icon";
import { isForbidden, isSummGood, lawOf, summatAccess } from "@/core/summat";
import type { GoodId, KingdomId, SummatLaw } from "@/core/types";
import { LAW_COLORS } from "@/game/map/mapPlan";
import { t } from "@/i18n";
import { kingdomName } from "@/i18n/describeRealm";
import { useCampaign } from "@/state/CampaignProvider";

const text = t.living.summat;

export const LawBadge = ({ law }: { law: SummatLaw }) => <span className="law-badge" data-law={law}><i style={{ background: LAW_COLORS[law] }} />{text.laws[law].name}</span>;

/** La loi du pays de destination, dite avant toute confirmation dès qu'une cargaison porte du Summ ou du Summat. */
export function LawNotice({ kingdomId, goods }: { kingdomId: KingdomId | null; goods: readonly (GoodId | null | undefined)[] }) {
  const { campaign } = useCampaign();
  if (kingdomId === null || kingdomId === campaign.realm.playerId || !goods.some((good) => good && isSummGood(good))) return null;
  const law = lawOf(campaign, kingdomId);
  return (
    <div className="law-notice" data-forbidden={isForbidden(law)} role="status">
      <Icon name={isForbidden(law) ? "alert" : "court"} size={20} />
      <p><strong><Rich text={kingdomName(campaign.realm, kingdomId)} plain /></strong> <LawBadge law={law} /><span>{text.laws[law].text} {text.access[summatAccess(campaign, kingdomId)]}</span></p>
    </div>
  );
}
