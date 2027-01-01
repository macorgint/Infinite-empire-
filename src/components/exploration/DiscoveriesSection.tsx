"use client";

import { Rich } from "@/components/text/Rich";
import { discoveryKindOrder, siteValue } from "@/core/exploration";
import type { Discovery } from "@/core/types";
import { tileId } from "@/core/world/hex";
import { t } from "@/i18n";
import { describeBoons } from "@/i18n/capitalTexts";
import { siteName } from "@/i18n/describeLiving";
import { landName } from "@/i18n/describeRealm";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

const text = t.living.exploration;

/** Tout ce que les expéditions ont trouvé, rangé par nature, avec ce que chaque lieu apporte encore. */
export function DiscoveriesSection({ onStudy }: { onStudy: () => void }) {
  const { campaign } = useCampaign();
  const { discoveries } = campaign.exploration;
  if (discoveries.length === 0) return <p className="note"><Rich text={text.noDiscoveries} /></p>;
  return (
    <div className="stack">
      {discoveryKindOrder.map((kind) => {
        const found = discoveries.filter(({ siteId }) => siteValue(campaign.atlas.sites[siteId]!).kind === kind).toReversed();
        return found.length === 0 ? null : (
          <section key={kind} className="tablet-inset">
            <h3>{text.kinds[kind]} ({found.length})</h3>
            <ul className="finds">{found.map((discovery) => <Find key={discovery.siteId} discovery={discovery} onStudy={onStudy} />)}</ul>
          </section>
        );
      })}
    </div>
  );
}

function Find({ discovery: { siteId, day, by, studied }, onStudy }: { discovery: Discovery; onStudy: () => void }) {
  const { campaign: { atlas, dynasty, realm } } = useCampaign();
  const { showOnMap } = useGameUi();
  const site = atlas.sites[siteId]!;
  const value = siteValue(site);
  const person = by ? dynasty.characters[by] : undefined;
  return (
    <li className="find">
      <button type="button" className="text-button" onClick={() => showOnMap({ kind: "tile", id: tileId(site.tile) })}>{siteName(site)}</button>
      <small>{landName(realm, site.provinceId)}. {person ? text.discoveredBy(person.name, day + 1) : text.foundOn(day + 1)}</small>
      {value.studied && (studied !== null
        ? <p className="effect">{text.studied}. {describeBoons(value.studied.boons).join(". ")}</p>
        : <p>{text.notStudied}. {describeBoons(value.studied.boons).join(". ")} <button type="button" className="text-button" onClick={onStudy}>{text.studyIt}</button></p>)}
    </li>
  );
}
