"use client";

import { Rich } from "@/components/text/Rich";
import { Icon } from "@/components/ui/Icon";
import {
  DOWRIES, INVITATION_COST, affinity, ageAt, characterOf, checkInvitation,
} from "@/core/dynasty";
import type { Character } from "@/core/types";
import { t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { describeOrigin, nameOf } from "@/i18n/describeDynasty";
import { AttributeList } from "./AttributeList";
import { CharacterPortrait } from "./CharacterPortrait";
import { GenderTag } from "./GenderTag";
import { FamilyTree } from "./FamilyTree";
import { TraitList } from "./TraitList";
import { useDynasty } from "./useDynasty";

const { family: text } = t.dynasty;

export function FamilySection() {
  return (
    <>
      <FamilyTree />
      <Marriage />
    </>
  );
}

function Marriage() {
  const { campaign, dynasty, ruler, command } = useDynasty();
  const { suitors } = dynasty;
  if (ruler.spouse) {
    const partner = characterOf(dynasty, ruler.spouse);
    const isFertile = partner.gender !== ruler.gender;
    return (
      <section>
        <h3>{text.marriage}</h3>
        <p>
          {text.married(nameOf(dynasty, partner))} {isFertile ? text.children : text.noChildren}
        </p>
      </section>
    );
  }
  const refusal = checkInvitation(campaign);
  return (
    <section>
      <h3>{text.marriage}</h3>
      {suitors.length > 0 ? (
        <>
          <ul className="suitors">
            {suitors.map((id) => <Suitor key={id} suitor={characterOf(dynasty, id)} />)}
          </ul>
          <button type="button" className="text-button" onClick={() => command({ kind: "decline" })}>{text.decline}</button>
        </>
      ) : (
        <>
          <p>{text.inviteHelp} {t.dynasty.court.appointCost(describeAmounts(INVITATION_COST))}</p>
          <div className="order">
            <button type="button" className="action" aria-disabled={refusal !== null} onClick={() => command({ kind: "invite" })}>
              <Icon name="court" size={20} />
              {text.invite}
            </button>
            {refusal && <p className="order-refusal"><Rich text={refusal.reason === "resources" ? text.needs(describeAmounts(refusal.missing)) : text.refusals[refusal.reason]} /></p>}
          </div>
        </>
      )}
    </section>
  );
}

function Suitor({ suitor }: { suitor: Character }) {
  const { dynasty, week, ruler, command } = useDynasty();
  const { gain, standing } = DOWRIES[suitor.origin]!;
  const { decision } = t.dynasty;
  const brings = [
    ...(Object.keys(gain).length > 0 ? [describeAmounts(gain)] : []),
    ...(standing.legitimacy ? [decision.legitimacy(`+${standing.legitimacy}`)] : []),
    ...(standing.prestige ? [decision.prestige(`+${standing.prestige}`)] : []),
    ...(standing.reputation ? [decision.reputation(`+${standing.reputation}`)] : []),
  ];
  const match = affinity(ruler.traits, suitor.traits);
  return (
    <li className="suitor">
      <header>
        <span className="person-portrait"><CharacterPortrait dynasty={dynasty} person={suitor} week={week} /></span>
        <div>
          <h4><Rich text={suitor.name} plain /></h4>
          <p><GenderTag person={suitor} /></p>
          <p><Rich text={t.dynasty.age(ageAt(suitor, week))} /></p>
        </div>
      </header>
      <p className="lore"><Rich text={describeOrigin(dynasty, suitor)} /></p>
      <p><strong>{text.brings}{t.colon}</strong>{brings.join(", ") || text.nothing}</p>
      <p><strong>{text.affinity}{t.colon}</strong>{text.affinities[match > 0 ? "good" : match < 0 ? "bad" : "even"]}</p>
      {suitor.gender === ruler.gender && <p className="note"><Rich text={text.noChildren} /></p>}
      <TraitList traits={suitor.traits} />
      <AttributeList attributes={suitor.attributes} />
      <button type="button" className="action" onClick={() => command({ kind: "marry", id: suitor.id })}>{text.accept(suitor.name)}</button>
    </li>
  );
}
