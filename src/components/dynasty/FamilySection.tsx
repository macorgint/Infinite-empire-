"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import {
  DOWRIES, INVITATION_COST, affinity, ageAt, characterOf, checkInvitation, familyTree, heirOf, kinshipOf, layoutTree, type TreeLayout,
} from "@/core/dynasty";
import type { Character } from "@/core/types";
import { t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { describeOrigin, nameOf } from "@/i18n/describeDynasty";
import { useGameUi } from "@/state/GameUiProvider";
import { AttributeList } from "./AttributeList";
import { CharacterPortrait } from "./CharacterPortrait";
import { TraitList } from "./TraitList";
import { useDynasty } from "./useDynasty";

const { family: text } = t.dynasty;

export function FamilySection() {
  const [scope, setScope] = useState<"near" | "whole">("near");
  const { dynasty } = useDynasty();
  const layout = useMemo(() => layoutTree(familyTree(dynasty, scope)), [dynasty, scope]);
  return (
    <>
      <section>
        <div className="tree-head">
          <h3>{text.title}</h3>
          <div className="filters" role="group" aria-label={text.scope}>
            {(["near", "whole"] as const).map((id) => (
              <button key={id} type="button" aria-pressed={id === scope} onClick={() => setScope(id)}>
                {text[id]}
              </button>
            ))}
          </div>
        </div>
        <p className="note">{text.hint}</p>
        <Tree key={scope} layout={layout} />
      </section>
      <Marriage />
    </>
  );
}

/** Taille d'une case de l'arbre, en pixels. */
const CELL = { width: 124, height: 208, card: 156 } as const;

/** Arbre dessiné : des traits en dessous, une fiche par personne au-dessus. */
function Tree({ layout }: { layout: TreeLayout }) {
  const { dynasty, week, ruler } = useDynasty();
  const { openPerson } = useGameUi();
  const frame = useRef<HTMLDivElement>(null);
  const heir = heirOf(dynasty);
  const { width, height, people, unions, descents } = layout;
  const home = people.find(({ person }) => person.id === ruler.id);
  const homeX = (home?.x ?? 0) * CELL.width;
  const homeY = (home?.y ?? 0) * CELL.height;

  // L'arbre s'ouvre sur le souverain, même quand la maison est devenue grande.
  useEffect(() => {
    const view = frame.current;
    if (view) view.scrollTo({ left: homeX - view.clientWidth / 2, top: homeY - 40 });
  }, [homeX, homeY]);

  const at = (y: number) => y * CELL.height + CELL.card / 2;
  return (
    <div ref={frame} className="tree" tabIndex={0} role="group" aria-label={text.title}>
      <div className="tree-canvas" style={{ width: width * CELL.width, height: height * CELL.height - (CELL.height - CELL.card) }}>
        <svg width="100%" height="100%" aria-hidden="true">
          {unions.map(({ x, y, until }) => (
            <path key={`${x}-${y}`} className="tree-union" d={`M${x * CELL.width} ${at(y)}H${until * CELL.width}`} />
          ))}
          {descents.map(({ x, y, childX, adopted }) => {
            const middle = y * CELL.height + CELL.card + (CELL.height - CELL.card) / 2;
            return (
              <path
                key={`${childX}-${y}`} className="tree-descent" data-adopted={adopted}
                d={`M${x * CELL.width} ${at(y)}V${middle}H${childX * CELL.width}V${(y + 1) * CELL.height}`}
              />
            );
          })}
        </svg>
        {people.map(({ person, x, y }) => {
          const name = nameOf(dynasty, person);
          const kinship = kinshipOf(dynasty, person);
          return (
            <button
              key={person.id} type="button" className="tree-card" aria-label={t.dynasty.open(name)}
              data-ruler={person.id === ruler.id} data-reigned={kinship === "formerRuler" || dynasty.reigns.some(({ rulerId }) => rulerId === person.id)}
              data-deceased={person.deathWeek !== null} style={{ left: x * CELL.width, top: y * CELL.height }} onClick={() => openPerson(person.id)}
            >
              <CharacterPortrait dynasty={dynasty} person={person} week={week} />
              <strong>{name}</strong>
              <span>{person.deathWeek === null ? t.dynasty.years(ageAt(person, week)) : t.dynasty.deceased}</span>
              {heir?.id === person.id && <em>{t.dynasty.heir}</em>}
              {dynasty.regentId === person.id && <em>{t.dynasty.regent}</em>}
            </button>
          );
        })}
      </div>
    </div>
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
            {refusal && <p className="order-refusal">{refusal.reason === "resources" ? text.needs(describeAmounts(refusal.missing)) : text.refusals[refusal.reason]}</p>}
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
          <h4>{suitor.name}</h4>
          <p>{t.dynasty.age(ageAt(suitor, week))}</p>
        </div>
      </header>
      <p className="lore">{describeOrigin(dynasty, suitor)}</p>
      <p><strong>{text.brings}:</strong> {brings.join(", ") || text.nothing}</p>
      <p><strong>{text.affinity}:</strong> {text.affinities[match > 0 ? "good" : match < 0 ? "bad" : "even"]}</p>
      {suitor.gender === ruler.gender && <p className="note">{text.noChildren}</p>}
      <TraitList traits={suitor.traits} />
      <AttributeList attributes={suitor.attributes} />
      <button type="button" className="action" onClick={() => command({ kind: "marry", id: suitor.id })}>{text.accept(suitor.name)}</button>
    </li>
  );
}
