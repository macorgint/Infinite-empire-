import { ageDefinition, adoptInstitution, outlook, proclaimAge } from "@/core/ages";
import { missingFor } from "@/core/economy";
import { greatHouses } from "@/core/families";
import { TITLE_IDS, UNION_CARE_IDS, activeUnions, confederationNeeds, foundConfederation, grantHolding, grantTitle, grantableLands, holderOfTitle, integrationNeeds, judgeClaim, CLAIM_ACCEPTED, pressClaim, startIntegration, takeMeasure, tendUnion } from "@/core/lineage";
import type { Campaign } from "@/core/types";
import { heirOf } from "@/core/dynasty";

const kept = (result: { ok: true; campaign: Campaign } | { ok: false }, before: Campaign): Campaign => (result.ok ? result.campaign : before);
const spare = ({ stocks }: Campaign, gold: number, influence: number) => stocks.gold >= gold + 400 && stocks.influence >= influence + 20;

/** Une semaine de règne sur les âges et les lignées, avec les seuls ordres du joueur. */
export function ruleLineage(start: Campaign): Campaign {
  let campaign = start;
  const { next, ready } = outlook(campaign);
  if (next && ready) campaign = kept(proclaimAge(campaign, ageDefinition(next).institutions[0]!), campaign);
  for (const { id, institution } of campaign.ages.log) if (!institution && ageDefinition(id).institutions[0]) campaign = adoptInstitution(campaign, id, ageDefinition(id).institutions[0]!);
  // Un âge à portée passe avant le reste : on garde de quoi le proclamer.
  if (next && ready && missingFor(campaign.stocks, ageDefinition(next).cost)) return campaign;
  if (spare(campaign, 200, 10)) campaign = kept(takeMeasure(campaign, "allowance"), campaign);
  if (spare(campaign, 700, 20)) campaign = kept(takeMeasure(campaign, "residence"), campaign);
  const heir = heirOf(campaign.dynasty);
  if (heir && spare(campaign, 300, 30) && !holderOfTitle(campaign, TITLE_IDS[0]!)) campaign = kept(grantTitle(campaign, heir.id, "crownHeir"), campaign);
  const loyal = greatHouses(campaign.families).find(({ stance, holdings = [] }) => stance >= 30 && holdings.length === 0);
  const land = loyal && grantableLands(campaign, loyal.id)[0];
  if (loyal && land && spare(campaign, 0, 40)) campaign = kept(grantHolding(campaign, loyal.id, land.id), campaign);
  for (const opening of campaign.lineage.openings) {
    const best = opening.claimants.map((id) => ({ id, score: judgeClaim(campaign, opening, id).score })).toSorted((a, b) => b.score - a.score)[0];
    if (best && best.score >= CLAIM_ACCEPTED) campaign = kept(pressClaim(campaign, opening.id, best.id), campaign);
  }
  for (const union of activeUnions(campaign)) {
    if (union.acceptance < 60) for (const care of UNION_CARE_IDS) campaign = kept(tendUnion(campaign, union.id, care), campaign);
    if (integrationNeeds(campaign, union).every(({ isMet }) => isMet)) campaign = kept(startIntegration(campaign, union.id), campaign);
  }
  const allied = campaign.lineage.marriages.find(({ kingdomId, isRoyal }) => isRoyal && confederationNeeds(campaign, kingdomId).every(({ isMet }) => isMet));
  return allied ? kept(foundConfederation(campaign, allied.kingdomId), campaign) : campaign;
}
