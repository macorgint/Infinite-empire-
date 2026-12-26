"use client";

import { Why } from "@/components/realm/parts";
import { checkFounding, checkTile, citiesOf, judgeSite, memsesId, workAt } from "@/core/cities";
import { landOf } from "@/core/realm";
import { soilFor } from "@/core/summat";
import type { ProvinceId } from "@/core/types";
import { SITE_COLORS, SUMM_COLORS } from "@/game/map/civicPlan";
import { t } from "@/i18n";
import { describeFounding } from "@/i18n/describeCivic";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

const { summat, cities } = t.living;

/** Ce que la case vaut pour le Summ, puis pour une ville : la note, ses raisons et ce que l'on peut y bâtir. */
export function SummGround({ tile, landId }: { tile: number; landId: ProvinceId }) {
  const { campaign } = useCampaign();
  const { site, select } = useGameUi();
  const { playerId } = campaign.realm;
  const ground = soilFor(campaign, tile);
  const isOwn = landOf(campaign.realm, landId).ownerId === playerId;
  const work = workAt(campaign, tile);
  const near = isOwn && !work ? [memsesId(campaign), ...citiesOf(campaign, playerId).map(({ id }) => id)].find((id) => checkTile(campaign, id, "summField", tile) === null) : undefined;
  const place = judgeSite(campaign, tile);
  const refusal = isOwn ? checkFounding(campaign, playerId, tile) : null;
  return (
    <>
      <section className="panel-section">
        <h3>{summat.suit.title}</h3>
        <p className="site-verdict"><i style={{ background: SUMM_COLORS[ground.rating] }} /><strong>{summat.ratings[ground.rating]}</strong><span>{ground.score} / 100</span></p>
        <Why label={summat.field.why} items={ground.factors.map(({ id, points }) => ({ id, label: summat.factors[id], points }))} />
        {work ? <button type="button" className="text-button" onClick={() => select({ kind: "work", id: work.id })}>{cities.works[work.type].name}</button>
          : ground.rating === "unsuitable" ? <p className="note">{summat.suit.none}</p>
          : near ? <button type="button" className="action" onClick={() => site({ purpose: "work", cityId: near, work: "summField", tile })}>{cities.city.build}{t.colon}{cities.works.summField.name}</button>
          : isOwn && <p className="note">{summat.suit.far}</p>}
      </section>
      {isOwn && !work && (
        <section className="panel-section">
          <h3>{cities.found.suitability}</h3>
          <p className="site-verdict"><i style={{ background: SITE_COLORS[place.rating] }} /><strong>{cities.ratings[place.rating]}</strong><span>{place.score} / 100</span></p>
          {refusal && (refusal.reason === "occupied" || refusal.reason === "tooClose" || refusal.reason === "unsuitable" || refusal.reason === "ground") ? <p className="note">{describeFounding(refusal)}</p>
            : <button type="button" className="action" onClick={() => site({ purpose: "city", landId, tile })}>{cities.found.action}</button>}
        </section>
      )}
    </>
  );
}
