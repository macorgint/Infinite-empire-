import { siteAtCapital } from "@/core/trade";
import type { Campaign, CaravanRoute, RouteStatus } from "@/core/types";
import { grandTexts } from "@/i18n/grandTexts";
import { stageTexts } from "@/i18n/stageTexts";

/** Le nom choisi par le joueur, sinon ses deux bouts. */
export const routeName = (campaign: Campaign, { name, originId, siteId }: Pick<CaravanRoute, "name" | "originId" | "siteId">): string =>
  name ?? stageTexts.route.between(campaign.atlas.sites[originId ?? siteAtCapital(campaign)]!.name, campaign.atlas.sites[siteId]!.name);

export function StatusBadge({ status }: { status: RouteStatus }) {
  return <span className="route-status" data-status={status}>{grandTexts.routes.statuses[status].name}</span>;
}
