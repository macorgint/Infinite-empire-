"use client";

import { Rich } from "@/components/text/Rich";
import { AgeEmblem } from "@/components/ages/AgeEmblem";
import { currentAge, outlook } from "@/core/ages";
import { ageTexts } from "@/i18n/ageTexts";
import { Icon } from "@/components/ui/Icon";
import { unreadCount } from "@/core/journal";
import { stageTexts } from "@/i18n/stageTexts";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { NAV_GROUPS } from "./navigation";
import { RulerBadge } from "./RulerBadge";

/** L'âge présent, toujours en vue, avec un signe quand le suivant est prêt. */
function AgeBadge() {
  const { campaign } = useCampaign();
  const { navigate } = useGameUi();
  const { id } = currentAge(campaign);
  const { next, progress, ready } = outlook(campaign);
  const { name } = ageTexts.ages[id];
  return (
    <button type="button" className="age-badge" data-ready={ready} title={next ? `${name}. ${ageTexts.next}${t.colon}${ageTexts.ages[next].name}, ${progress}${t.percent}` : name} onClick={() => navigate("ages")}>
      <AgeEmblem age={id} size={34} /><span><Rich text={name} plain /></span>
    </button>
  );
}

export function SideNav() {
  const { view, navigate } = useGameUi();
  const unread = unreadCount(useCampaign().campaign.journal);
  return (
    <div className="sidenav">
      <RulerBadge />
      <AgeBadge />
      <nav aria-label={t.nav.label}>
        <ul>
          {NAV_GROUPS.map(({ id, views }) => (
            <li key={id}>
              <button
                type="button"
                className="nav-button"
                aria-current={views.includes(view) ? "page" : undefined}
                onClick={() => navigate(views[0])}
              >
                <Icon name={views[0]} size={25} />
                <span>{stageTexts.nav.groups[id]}</span>
                {id === "chronicle" && unread > 0 && <em className="nav-count" aria-label={t.living.journal.unread(unread)}>{unread}</em>}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
