import { FIRST_AGE, inferAges, isSoundAges } from "@/core/ages";
import { completeHouses } from "@/core/families/houses";
import { NO_LINEAGE, beginLineage, isSoundLineage, unpackCourts, unpackPeople, unpackThrones } from "@/core/lineage";
import { weekOf } from "@/core/calendar";
import type { Campaign } from "@/core/types";

/*
 * Vers la version 15. Personne ne change de nom, de parent ni de droit : l'âge se déduit de ce que l'empire est déjà,
 * les familles royales étrangères prennent place derrière leurs souverains, et les maisons qui manquent arrivent à la cour.
 */
export const foreseeLineage = (saved: Campaign): Campaign => ({ ...saved, ...(saved.dynasty?.characters && { dynasty: unpackPeople(saved.dynasty) }), ...(saved.realm?.kingdoms && { realm: unpackThrones(saved.realm) }), ages: saved.ages ?? FIRST_AGE, lineage: saved.lineage ? unpackCourts(saved.lineage) : NO_LINEAGE });

/** Dit quelles sections nouvelles sont abîmées. Elles se refont à partir du reste de la partie, qui n'est pas touché. */
export function mendLineage(campaign: Campaign): { campaign: Campaign; lostAges: boolean; lostLineage: boolean } {
  if (!campaign.realm || !campaign.dynasty?.characters || !campaign.families?.houses) return { campaign, lostAges: false, lostLineage: false };
  const lostAges = !isSoundAges(campaign.ages, campaign);
  const lostLineage = !isSoundLineage(campaign.lineage, campaign);
  return { campaign: { ...campaign, ...(lostAges && { ages: FIRST_AGE }), ...(lostLineage && { lineage: NO_LINEAGE }) }, lostAges, lostLineage };
}

/** Installe les lignées, puis reconnaît l'âge que l'empire a déjà mérité. */
export function deepen(campaign: Campaign, { ages, lineage }: { ages: boolean; lineage: boolean }): Campaign {
  const rooted = lineage ? beginLineage(completeHouses(campaign, weekOf(campaign.day))) : campaign;
  return ages ? inferAges(rooted) : rooted;
}
