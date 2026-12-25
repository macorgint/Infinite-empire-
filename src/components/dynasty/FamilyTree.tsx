"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { Pick } from "@/components/realm/parts";
import { ageAt, ancestorsTree, descendantsTree, familyTree, flipTree, heirOf, kinshipOf, layoutTree, lineToHeir, successionOrder, type TreeLayout } from "@/core/dynasty";
import { ROYAL_HOUSE, allHouses, houseOfPerson } from "@/core/families";
import type { CharacterId, HouseId } from "@/core/types";
import { t } from "@/i18n";
import { nameOf } from "@/i18n/describeDynasty";
import { useGameUi } from "@/state/GameUiProvider";
import { CharacterPortrait } from "./CharacterPortrait";
import { useDynasty } from "./useDynasty";

const { tree: text, house: houseName } = t.living.family;

type Mode = keyof typeof text.modes;
const MODES: readonly Mode[] = ["near", "whole", "ancestors", "descendants"];
/** Taille d'une case de l'arbre, en pixels. */
const CELL = { width: 124, height: 216, card: 156 } as const;
const ZOOMS = [0.4, 0.55, 0.7, 0.85, 1, 1.2, 1.45] as const;
const RANKS_SHOWN = 6;

/** Arbre de famille : maisons, ascendants, descendants, branches que l'on ouvre, zoom et déplacement. */
export function FamilyTree() {
  const { campaign, dynasty, ruler } = useDynasty();
  const { treeFocus, showInTree } = useGameUi();
  const [mode, setMode] = useState<Mode>("near");
  const [closed, setClosed] = useState<ReadonlySet<CharacterId>>(new Set());
  const focus = (treeFocus ? dynasty.characters[treeFocus] : undefined) ?? ruler;
  const own = houseOfPerson(campaign, focus.id);
  const isRoyal = !own || own.id === ROYAL_HOUSE;
  const house = own ?? campaign.families.houses[ROYAL_HOUSE]!;
  // La famille proche n'a de sens que pour le souverain : une autre personne ouvre sa descendance ou sa maison.
  const shown: Mode = mode === "near" && (!isRoyal || focus.id !== ruler.id) ? "whole" : mode;

  const layout = useMemo(() => {
    if (shown === "ancestors") return flipTree(layoutTree(ancestorsTree(dynasty, focus, closed)));
    if (shown === "descendants") return layoutTree(descendantsTree(dynasty, focus, Infinity, closed));
    if (isRoyal) return layoutTree(familyTree(dynasty, shown, closed));
    return layoutTree(descendantsTree(dynasty, dynasty.characters[house.founderId] ?? focus, Infinity, closed));
  }, [dynasty, focus, shown, closed, isRoyal, house.founderId]);

  const toggle = (id: CharacterId) => setClosed((before) => {
    const next = new Set(before);
    if (!next.delete(id)) next.add(id);
    return next;
  });
  const chooseHouse = (id: HouseId) => {
    showInTree(id === ROYAL_HOUSE ? null : campaign.families.houses[id]!.headId);
    setMode("whole");
  };
  return (
    <section>
      <div className="tree-head">
        <h3>{t.dynasty.family.title}</h3>
        <Pick label={text.house} value={house.id} options={allHouses(campaign.families).map(({ id, name }) => [id, houseName(name)] as const)} onPick={chooseHouse} />
      </div>
      <div className="filters" role="group" aria-label={text.show}>
        {MODES.map((id) => (
          <button key={id} type="button" aria-pressed={id === shown} disabled={id === "near" && (!isRoyal || focus.id !== ruler.id)} onClick={() => setMode(id)}>
            {id === "ancestors" || id === "descendants" ? `${text.modes[id]} ${text.of} ${focus.name}` : text.modes[id]}
          </button>
        ))}
      </div>
      <p className="note">{text.hint}</p>
      <Canvas key={`${shown}-${focus.id}`} layout={layout} focusId={focus.id} onToggle={toggle} />
      <ul className="tree-legend">
        {(["line", "union", "adopted", "dead"] as const).map((id) => <li key={id} data-mark={id}>{text.legend[id]}</li>)}
        {closed.size > 0 && <li><button type="button" className="text-button" onClick={() => setClosed(new Set())}>{text.expandAll}</button></li>}
        {focus.id !== ruler.id && <li><button type="button" className="text-button" onClick={() => { showInTree(null); setMode("near"); }}>{text.centre}</button></li>}
      </ul>
    </section>
  );
}

/** Le dessin lui-même : des traits en dessous, une fiche par personne au-dessus. */
function Canvas({ layout, focusId, onToggle }: { layout: TreeLayout; focusId: CharacterId; onToggle: (id: CharacterId) => void }) {
  const { dynasty, week, ruler } = useDynasty();
  const { openPerson } = useGameUi();
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  const [zoom, setZoom] = useState(4);
  const scale = ZOOMS[zoom]!;
  const { width, height, people, unions, descents } = layout;
  const home = people.find(({ person }) => person.id === focusId) ?? people[0];
  const homeX = (home?.x ?? 0) * CELL.width;
  const homeY = (home?.y ?? 0) * CELL.height;
  const heir = heirOf(dynasty);
  const line = useMemo(() => lineToHeir(dynasty, ruler.id, heir), [dynasty, ruler.id, heir]);
  const ranks = useMemo(() => new Map(successionOrder(dynasty).slice(0, RANKS_SHOWN).map(({ id }, index) => [id, index + 1])), [dynasty]);

  // L'arbre s'ouvre sur la personne choisie et y reste quand l'échelle change.
  useEffect(() => {
    const view = frame.current;
    if (view) view.scrollTo({ left: homeX * scale - view.clientWidth / 2 + 16, top: homeY * scale - 60 });
  }, [homeX, homeY, scale]);

  const step = (by: number) => setZoom((before) => Math.min(ZOOMS.length - 1, Math.max(0, before + by)));
  const onWheel = (event: WheelEvent) => {
    if (event.ctrlKey || event.metaKey) step(event.deltaY > 0 ? -1 : 1);
  };
  const onDown = (event: PointerEvent) => {
    const view = frame.current;
    // Au doigt, le défilement du navigateur suffit déjà.
    if (!view || event.pointerType !== "mouse" || event.button !== 0) return;
    drag.current = { x: event.clientX, y: event.clientY, left: view.scrollLeft, top: view.scrollTop, moved: false };
  };
  const onMove = (event: PointerEvent) => {
    const [view, from] = [frame.current, drag.current];
    if (!view || !from) return;
    if (event.buttons === 0) return void (drag.current = null);
    const [dx, dy] = [event.clientX - from.x, event.clientY - from.y];
    if (Math.abs(dx) + Math.abs(dy) > 6) from.moved = true;
    if (from.moved) view.scrollTo({ left: from.left - dx, top: from.top - dy });
  };
  const open = (id: CharacterId) => {
    // La fin d'un déplacement n'est pas un choix.
    if (!drag.current?.moved) openPerson(id);
    drag.current = null;
  };

  const at = (y: number) => y * CELL.height + CELL.card / 2;
  return (
    <div className="tree-frame">
      <div className="tree-tools" role="group" aria-label={text.show}>
        <button type="button" className="round-button" aria-label={text.zoomIn} disabled={zoom === ZOOMS.length - 1} onClick={() => step(1)}><Icon name="plus" size={20} /></button>
        <button type="button" className="round-button" aria-label={text.zoomOut} disabled={zoom === 0} onClick={() => step(-1)}><Icon name="minus" size={20} /></button>
      </div>
      <div ref={frame} className="tree" tabIndex={0} role="group" aria-label={t.dynasty.family.title} onWheel={onWheel} onPointerDown={onDown} onPointerMove={onMove}>
        <div className="tree-canvas" style={{ width: width * CELL.width, height: height * CELL.height - (CELL.height - CELL.card) + 24, zoom: scale }}>
          <svg width="100%" height="100%" aria-hidden="true">
            {unions.map(({ x, y, until }) => <path key={`${x}-${y}`} className="tree-union" d={`M${x * CELL.width} ${at(y)}H${until * CELL.width}`} />)}
            {descents.map(({ x, y, childX, adopted, parentId, childId }) => {
              const middle = y * CELL.height + CELL.card + (CELL.height - CELL.card) / 2 + 6;
              return (
                <path
                  key={`${parentId}-${childId}-${childX}`} className="tree-descent" data-adopted={adopted} data-line={line.has(parentId) && line.has(childId)}
                  d={`M${x * CELL.width} ${at(y)}V${middle}H${childX * CELL.width}V${(y + 1) * CELL.height}`}
                />
              );
            })}
          </svg>
          {people.map(({ person, x, y, hidden, canClose }) => {
            const name = nameOf(dynasty, person);
            const rank = ranks.get(person.id);
            return (
              <div key={`${person.id}-${x}`} className="tree-spot" style={{ left: x * CELL.width, top: y * CELL.height }}>
                <button
                  type="button" className="tree-card" aria-label={t.dynasty.open(name)} title={t.dynasty.kinships[kinshipOf(dynasty, person)]} data-focus={person.id === focusId && person.id !== ruler.id}
                  data-ruler={person.id === ruler.id} data-reigned={dynasty.reigns.some(({ rulerId }) => rulerId === person.id)} data-line={line.has(person.id)} data-deceased={person.deathWeek !== null} onClick={() => open(person.id)}
                >
                  <CharacterPortrait dynasty={dynasty} person={person} week={week} />
                  <strong>{name}</strong>
                  <span>{person.deathWeek === null ? t.dynasty.years(ageAt(person, week)) : t.dynasty.deceased}</span>
                  {heir?.id === person.id ? <em>{t.dynasty.heir}</em> : dynasty.regentId === person.id && <em>{t.dynasty.regent}</em>}
                  {rank && <b className="tree-rank" title={text.rank(rank)}>{rank}</b>}
                </button>
                {(hidden > 0 || canClose) && (
                  <button type="button" className="tree-toggle" aria-label={hidden > 0 ? text.expand(name, hidden) : text.collapse(name)} aria-expanded={hidden === 0} onClick={() => onToggle(person.id)}>
                    {hidden > 0 ? `+${hidden}` : "−"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
