"use client";

import { Icon } from "@/components/ui/Icon";
import { characterOf, checkChoice, decisionRule, governorOf } from "@/core/dynasty";
import type { Character, PendingDecision } from "@/core/types";
import { t } from "@/i18n";
import { describeChoiceRefusal, describeDecision, describeDecisionChoice } from "@/i18n/describeDynasty";
import { useGameUi } from "@/state/GameUiProvider";
import { CourtScene } from "./CourtScene";
import { Dialog } from "./Dialog";
import { useDynasty } from "./useDynasty";

const { decision: text } = t.dynasty;

/** Décision royale qui attend une réponse. */
export function DecisionDialog() {
  const { campaign, dynasty, week } = useDynasty();
  const { postponedEvent, personId, briefingOpen } = useGameUi();
  const { decision } = dynasty;
  if (!decision || campaign.economy.event || dynasty.succession || postponedEvent === week || personId || briefingOpen) return null;
  return <DecisionCard key={`${decision.id}-${decision.week}`} decision={decision} />;
}

function DecisionCard({ decision }: { decision: PendingDecision }) {
  const { campaign, dynasty, week, command } = useDynasty();
  const { postponeEvent } = useGameUi();
  const { id, cast } = decision;
  const { category, tone, choices } = decisionRule(id);
  const { title, text: story, labelOf } = describeDecision(dynasty, id, cast);
  const people = [...new Set<Character>([governorOf(dynasty), ...Object.values(cast).map((person) => characterOf(dynasty, person))])];
  return (
    <Dialog className="decision" labelledBy="decision-title" onClose={() => postponeEvent(week)}>
      <CourtScene people={people} tone={tone} />
      <div className="event-body">
        <header data-category={category}>
          <span className="seal"><Icon name={category} size={22} /></span>
          <h2 id="decision-title" data-tone={tone}>{title}</h2>
        </header>
        <p>{story}</p>
        <ul className="event-choices" aria-label={text.choices}>
          {choices.map((choice) => {
            const refusal = checkChoice(campaign, choice);
            const { effects, gamble, hidden, temper } = describeDecisionChoice(dynasty, cast, choice);
            return (
              <li key={choice.id}>
                <button type="button" aria-disabled={refusal !== null} onClick={() => command({ kind: "decide", id, choice: choice.id })}>
                  <strong>{labelOf(choice.id)}</strong>
                  {effects.length > 0 && <span>{effects.join(". ")}</span>}
                  {gamble && (
                    <>
                      <span className="odds">{gamble.chance}</span>
                      <span>{text.win}{t.colon}{gamble.win.join(", ")}</span>
                      <span className="risk">{text.lose}{t.colon}{gamble.lose.join(", ")}</span>
                    </>
                  )}
                  {hidden && <span className="veil">{hidden}</span>}
                  {temper && <span className="temper" data-tone={temper.tone}>{temper.text}</span>}
                  {refusal && <em>{describeChoiceRefusal(dynasty, refusal)}</em>}
                </button>
              </li>
            );
          })}
        </ul>
        <button type="button" className="event-later" onClick={() => postponeEvent(week)}>{text.later}</button>
      </div>
    </Dialog>
  );
}
