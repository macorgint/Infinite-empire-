import { rulesOf } from "@/core/difficulty";
import type { Campaign } from "@/core/types";
import { collectIncome, governAll, growManpower } from "./ai";
import { finishRecruits } from "./armies";
import { dropEmptyArmies } from "./combat";
import { finishMissions } from "./conquest";
import { expireOffers } from "./diplomacy";
import { editRealm, withRealm } from "./edit";
import { drawRealmEvent } from "./events";
import { advanceFactions } from "./factions";
import { advanceLands, driftServants, settlePosts } from "./governance";
import { feedArmies, marchArmies } from "./movement";
import { closeEmptyWars } from "./peace";
import { ageSovereigns } from "./people";
import { foreignKingdoms, standingKingdoms, thisWeek } from "./query";
import { fadeRelations } from "./relations";
import { advanceSieges, resolveBattles, seizeFreeLands } from "./sieges";
import { expireTreaties } from "./treaties";
import { driftWeariness } from "./weariness";
import { advanceCouncil } from "@/core/council/council";
import { watchOwnThrone } from "./court";
import { settleLanes } from "./lanes";
import { advanceLearning } from "./learning";
import { WEEKS_PER_SEASON } from "@/core/calendar";

const WARS_KEPT = 20;

/**
 * Fait passer une semaine dans tout le monde connu, juste après l'économie et la dynastie du joueur.
 * L'ordre est fixe, et chaque étape ne passe qu'une fois : `realm.week` garde la dernière semaine jouée.
 */
export function advanceRealm(campaign: Campaign): Campaign {
  const week = thisWeek(campaign);
  if (campaign.realm.week >= week) return campaign;
  let next = settlePosts(editRealm(campaign, { week }));
  // 2. Royaumes étrangers : cours, revenus et hommes.
  next = watchOwnThrone(ageSovereigns(next));
  for (const { id } of foreignKingdoms(next.realm)) next = collectIncome(next, id);
  next = withRealm(next, standingKingdoms(next.realm).reduce((realm, { id }) => growManpower(realm, next, id), next.realm));
  // 3. Relations : les souvenirs s'effacent, les traités et les offres arrivent à terme.
  next = expireOffers(expireTreaties(withRealm(next, fadeRelations(next.realm, rulesOf(next).diplomacy))));
  next = advanceLearning(advanceCouncil(settleLanes(next)));
  // 4. Décisions des souverains, avec les mêmes ordres que le joueur.
  next = governAll(next);
  next = finishRecruits(next);
  // 5. Marches et ravitaillement.
  const march = marchArmies(next);
  next = march.campaign;
  // 6. Batailles, prises et sièges.
  next = seizeFreeLands(resolveBattles(next, march.arrived));
  next = dropEmptyArmies(feedArmies(advanceSieges(next)));
  next = closeEmptyWars(withRealm(next, driftWeariness(next.realm)));
  // 7. Provinces : humeur, intégration, travaux et ralliements.
  next = finishMissions(advanceLands(next));
  if (week % WEEKS_PER_SEASON === 0) next = driftServants(next);
  // 8. Politique du royaume et événements.
  next = drawRealmEvent(advanceFactions(next));
  // 9. Ce que l'on garde en mémoire.
  const { wars } = next.realm;
  const old = wars.filter(({ end }) => end !== null);
  return old.length > WARS_KEPT ? editRealm(next, { wars: wars.filter((war) => war.end === null || old.indexOf(war) >= old.length - WARS_KEPT) }) : next;
}
