"use client";

import { Rich } from "@/components/text/Rich";
import { CourtScene } from "@/components/dynasty/CourtScene";
import { Dialog } from "@/components/dynasty/Dialog";
import { useRealm } from "@/components/realm/useRealm";
import { Icon, type IconName } from "@/components/ui/Icon";
import { governorOf } from "@/core/dynasty";
import { missingFor } from "@/core/economy";
import { rulerOfKingdom } from "@/core/realm";
import { choicesOf, currentTale, taleRule } from "@/core/story";
import type { Character, StoryCategory, Tale } from "@/core/types";
import { t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { describeContext, describeTale, describeTaleChoice } from "@/i18n/describeStory";
import { storyTexts as text } from "@/i18n/storyTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

const ICONS: Readonly<Record<StoryCategory, IconName>> = { economic: "economy", population: "people", political: "government", dynastic: "dynasty", diplomatic: "diplomacy", military: "military", scientific: "technology", summat: "crystals" };

/** Récit qui attend une réponse, après toutes les autres questions. */
export function StoryDialog() {
  const { campaign, week } = useRealm();
  const { postponedEvent, personId, briefingOpen, advisorOpen } = useGameUi();
  const tale = currentTale(campaign);
  if (!tale || campaign.economy.event || campaign.dynasty.succession || campaign.dynasty.decision || campaign.realm.event || postponedEvent === week || personId || briefingOpen || advisorOpen) return null;
  return <TaleCard key={`${tale.id}-${tale.stage}`} tale={tale} />;
}

function TaleCard({ tale }: { tale: Tale }) {
  const { campaign, week } = useRealm();
  const { act } = useCampaign();
  const { postponeEvent } = useGameUi();
  const { dynasty, stocks, families } = campaign;
  const { title, heading, text: story, part, category, labelOf, earlier } = describeTale(campaign, tale);
  const { cast } = tale;
  // Les vrais acteurs du récit : la personne citée, sinon le chef de la maison, puis le souverain étranger.
  const head = cast.houseId ? families.houses[cast.houseId]?.headId : null;
  const actor = dynasty.characters[cast.characterId ?? head ?? ""];
  const ruler = governorOf(dynasty);
  const people: readonly Character[] = [ruler, ...(actor && actor.id !== ruler.id ? [actor] : []), ...(cast.kingdomId ? [rulerOfKingdom(campaign, cast.kingdomId)] : [])];
  const facts = describeContext(campaign, tale);
  return (
    <Dialog className="decision tale" labelledBy="tale-title" onClose={() => postponeEvent(week)}>
      <CourtScene people={people} />
      <div className="event-body">
        <header data-category="court">
          <span className="seal"><Icon name={ICONS[taleRule(tale.kind).category]} size={22} /></span>
          <div><p className="tale-part">{title}. {category}. {part}</p><h2 id="tale-title"><Rich text={heading} plain /></h2></div>
        </header>
        <p className="tale-story"><Rich text={story} /></p>
        {earlier.length > 0 && <p className="tale-earlier"><b>{text.earlier}.</b> {earlier.at(-1)}</p>}
        {facts.length > 0 && <ul className="tale-facts" aria-label={text.facts}>{facts.map((fact) => <li key={fact}><Rich text={fact} /></li>)}</ul>}
        <ul className="event-choices" aria-label={text.choices}>
          {choicesOf(tale).map((choice) => {
            const missing = missingFor(stocks, choice.cost ?? {});
            const { now, later, gamble } = describeTaleChoice(campaign, tale, choice);
            return (
              <li key={choice.id}>
                <button type="button" aria-disabled={missing !== null} onClick={() => act({ kind: "answerTale", id: tale.id, choice: choice.id })}>
                  <strong><Rich text={labelOf(choice.id)} plain /></strong>
                  {now.length > 0 && <span><b>{text.now}.</b> {now.join(". ")}</span>}
                  {gamble && <span className="odds"><Rich text={gamble.chance} plain /></span>}
                  {gamble && <span>{text.win}{t.colon}{gamble.win}</span>}
                  {gamble && <span className="risk">{text.lose}{t.colon}{gamble.lose}</span>}
                  {later.length > 0 && <span className="veil"><b>{text.later}.</b> {later.join(". ")}</span>}
                  {missing && <em><Rich text={t.realm.missing(describeAmounts(missing))} plain /></em>}
                </button>
              </li>
            );
          })}
        </ul>
        <button type="button" className="event-later" onClick={() => postponeEvent(week)}>{text.postpone}</button>
      </div>
    </Dialog>
  );
}
