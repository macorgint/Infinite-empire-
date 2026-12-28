"use client";

import { Rich } from "@/components/text/Rich";
import { MEASURES_OF_CLAIM, measuresOf } from "@/core/lineage";
import { Icon } from "@/components/ui/Icon";
import { ageAt, characterOf, epithetOf, kinshipOf, openingLegitimacy } from "@/core/dynasty";
import type { PendingSuccession } from "@/core/types";
import { t } from "@/i18n";
import { lineageTexts } from "@/i18n/lineageTexts";
import { describeReign, fill, nameOf } from "@/i18n/describeDynasty";
import { useGameUi } from "@/state/GameUiProvider";
import { CharacterPortrait } from "./CharacterPortrait";
import { GenderTag } from "./GenderTag";
import { CourtScene } from "./CourtScene";
import { Dialog } from "./Dialog";
import { TraitList } from "./TraitList";
import { useDynasty } from "./useDynasty";

const { crisis: text, paths } = t.dynasty;

/** Fin d'un règne : son bilan, puis le choix de qui portera la couronne. */
export function SuccessionDialog() {
  const { campaign, dynasty, week } = useDynasty();
  const { postponedEvent, personId, briefingOpen } = useGameUi();
  const { succession } = dynasty;
  if (!succession || campaign.economy.event || postponedEvent === week || personId || briefingOpen) return null;
  return <SuccessionCard succession={succession} />;
}

function SuccessionCard({ succession: { cause, crisis, options } }: { succession: PendingSuccession }) {
  const { campaign, dynasty, week, ruler, reign, command } = useDynasty();
  const { postponeEvent } = useGameUi();
  const name = nameOf(dynasty, ruler);
  const epithet = t.dynasty.epithets[epithetOf(reign, week)];
  return (
    <Dialog className="succession-dialog" labelledBy="succession-title" onClose={() => postponeEvent(week)}>
      <CourtScene people={[ruler]} tone="bad" />
      <div className="event-body">
        <header data-category="court">
          <span className="seal"><Icon name="dynasty" size={22} /></span>
          <h2 id="succession-title">{text.title}</h2>
        </header>
        <p><Rich text={cause === "death" ? text.death(name, ageAt(ruler, week)) : text.abdication(name)} /></p>
        <blockquote className="eulogy">
          <h3>{name} {epithet.name}</h3>
          <p><Rich text={describeReign(campaign, reign).join(" ")} /></p>
        </blockquote>
        <p><strong><Rich text={crisis ? text.trouble : text.calm} plain /></strong> {text.kept}</p>
        <ul className="pretenders">
          {options.map((option) => {
            const person = characterOf(dynasty, option.characterId);
            const { title, text: story, consequence } = paths[option.path];
            const values = { name: nameOf(dynasty, person), regent: option.regentId ? nameOf(dynasty, characterOf(dynasty, option.regentId)) : "" };
            return (
              <li key={option.characterId}>
                <header>
                  <span className="person-portrait"><CharacterPortrait dynasty={dynasty} person={person} week={week} /></span>
                  <div>
                    <h3><Rich text={title} plain /></h3>
                    <p>{values.name}, {t.dynasty.kinships[kinshipOf(dynasty, person)].toLowerCase()}, {t.dynasty.years(ageAt(person, week))}</p>
                    <p><GenderTag person={person} /></p>
                  </div>
                </header>
                <p>{fill(story, values)} {consequence}</p>
                {person.traits.length > 0 && <TraitList traits={person.traits} />}
                <p className="opening"><Rich text={text.starts(openingLegitimacy(campaign, option, week))} /></p>
                {person.royal && <details className="disclosure"><summary>{lineageTexts.profile.measuresTitle}</summary><p className="note"><Rich text={lineageTexts.profile.backingHelp} /></p><dl className="lines">{MEASURES_OF_CLAIM.map((id) => <div key={id}><dt>{lineageTexts.claimMeasures[id].name}</dt><dd><Rich text={Math.round(measuresOf(campaign, person)[id])} /></dd></div>)}</dl></details>}
                <button type="button" className="action" onClick={() => command({ kind: "crown", id: option.characterId })}>{text.crown(values.name)}</button>
              </li>
            );
          })}
        </ul>
        <button type="button" className="event-later" onClick={() => postponeEvent(week)}>{text.later}</button>
      </div>
    </Dialog>
  );
}
