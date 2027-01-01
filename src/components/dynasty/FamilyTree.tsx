"use client";

import { Rich } from "@/components/text/Rich";
import { agreed } from "@/i18n/language";
import { useEffect, useMemo, useState, type WheelEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { usePan } from "@/components/ui/usePan";
import { Pick } from "@/components/realm/parts";
import { ageAt, ancestorsTree, descendantsTree, familyTree, flipTree, generationOf, heirOf, kinshipOf, layoutTree, lineToHeir, pruneTree, successionOrder, type TreeLayout, type TreeNode } from "@/core/dynasty";
import { ROYAL_HOUSE, allHouses, houseOfPerson } from "@/core/families";
import { lifeOf } from "@/core/lineage";
import type { Campaign, Character, CharacterId, HouseId } from "@/core/types";
import { t } from "@/i18n";
import { nameOf } from "@/i18n/describeDynasty";
import { lineageTexts } from "@/i18n/lineageTexts";
import { useGameUi } from "@/state/GameUiProvider";
import { CharacterPortrait } from "./CharacterPortrait";
import { useDynasty } from "./useDynasty";

const { tree: text } = t.living.family;
const houseName = (name: string) => t.living.family.house(name);

type Mode = keyof typeof text.modes;
const MODES: readonly Mode[] = ["near", "whole", "ancestors", "descendants"];
/** Taille d'une case de l'arbre, en pixels. */
const CELL = { width: 124, height: 216, card: 156 } as const;
const ZOOMS = [0.4, 0.55, 0.7, 0.85, 1, 1.2, 1.45] as const;
const RANKS_SHOWN = 6;

type Sieve = keyof typeof lineageTexts.tree.filters;
/** Personnes qu'un filtre met en avant ; nul quand il montre tout le monde. */
function sieveFor(campaign: Campaign, sieve: Sieve, rulerId: CharacterId): ((person: Character) => boolean) | null {
  if (sieve === "all") return null;
  const { dynasty } = campaign;
  const heirs = new Set(sieve === "heirs" ? successionOrder(dynasty).slice(0, 8).map(({ id }) => id) : []);
  const present = sieve === "present" ? generationOf(dynasty, dynasty.characters[rulerId]!) : 0;
  const isMarried = ({ id, spouse, deathWeek }: Character) => deathWeek === null && spouse !== null && dynasty.characters[spouse]?.deathWeek === null && id !== spouse;
  const isNoble = ({ id }: Character) => { const house = houseOfPerson(campaign, id); return house !== null && house.kind !== "royal"; };
  switch (sieve) {
    case "present": return (person) => (person.royal ? generationOf(dynasty, person) === present : person.spouse !== null && dynasty.characters[person.spouse]?.royal === true && generationOf(dynasty, dynasty.characters[person.spouse]!) === present);
    case "living": return ({ deathWeek }) => deathWeek === null;
    case "gone": return ({ deathWeek }) => deathWeek !== null;
    case "heirs": return ({ id }) => id === rulerId || heirs.has(id);
    case "married": return isMarried;
    case "houses": return (person) => isNoble(person) || (person.spouse !== null && dynasty.characters[person.spouse] !== undefined && isNoble(dynasty.characters[person.spouse]!));
  }
}

/** Arbre de famille : maisons, ascendants, descendants, branches que l'on ouvre, zoom et déplacement. */
export function FamilyTree() {
  const { campaign, dynasty, ruler } = useDynasty();
  const { treeFocus, showInTree } = useGameUi();
  const [mode, setMode] = useState<Mode>("near");
  const [closed, setClosed] = useState<ReadonlySet<CharacterId>>(new Set());
  const [sieve, setSieve] = useState<Sieve>("all");
  const focus = (treeFocus ? dynasty.characters[treeFocus] : undefined) ?? ruler;
  const own = houseOfPerson(campaign, focus.id);
  const isRoyal = !own || own.id === ROYAL_HOUSE;
  const house = own ?? campaign.families.houses[ROYAL_HOUSE]!;
  // La famille proche n'a de sens que pour le souverain : une autre personne ouvre sa descendance ou sa maison.
  const shown: Mode = mode === "near" && (!isRoyal || focus.id !== ruler.id) ? "whole" : mode;

  const isWanted = useMemo(() => sieveFor(campaign, sieve, ruler.id), [campaign, sieve, ruler.id]);
  const layout = useMemo(() => {
    const kept = (tree: TreeNode) => (isWanted ? pruneTree(tree, isWanted) ?? { ...tree, children: [] } : tree);
    if (shown === "ancestors") return flipTree(layoutTree(kept(ancestorsTree(dynasty, focus, closed))));
    if (shown === "descendants") return layoutTree(kept(descendantsTree(dynasty, focus, Infinity, closed)));
    if (isRoyal) return layoutTree(kept(familyTree(dynasty, shown, closed)));
    return layoutTree(kept(descendantsTree(dynasty, dynasty.characters[house.founderId] ?? focus, Infinity, closed)));
  }, [dynasty, focus, shown, closed, isRoyal, house.founderId, isWanted]);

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
            {id === "ancestors" || id === "descendants" ? agreed(`${text.modes[id]} ${text.of} ${focus.name}`) : text.modes[id]}
          </button>
        ))}
      </div>
      <div className="tree-sieve"><p className="note"><Rich text={text.hint} /></p><Pick label={lineageTexts.tree.label} value={sieve} options={Object.entries(lineageTexts.tree.filters)} onPick={(id) => setSieve(id as Sieve)} /></div>
      <Canvas key={`${shown}-${focus.id}-${sieve}`} isWanted={isWanted} layout={layout} focusId={focus.id} onToggle={toggle} />
      <ul className="tree-legend">
        {(["line", "union", "adopted", "dead"] as const).map((id) => <li key={id} data-mark={id}><Rich text={text.legend[id]} /></li>)}
        <li data-mark="natural"><Rich text={lineageTexts.tree.natural} /></li>
        {closed.size > 0 && <li><button type="button" className="text-button" onClick={() => setClosed(new Set())}>{text.expandAll}</button></li>}
        {focus.id !== ruler.id && <li><button type="button" className="text-button" onClick={() => { showInTree(null); setMode("near"); }}>{text.centre}</button></li>}
      </ul>
    </section>
  );
}

/** Le dessin lui-même : des traits en dessous, une fiche par personne au-dessus. */
function Canvas({ layout, focusId, isWanted, onToggle }: { isWanted: ((person: Character) => boolean) | null; layout: TreeLayout; focusId: CharacterId; onToggle: (id: CharacterId) => void }) {
  const { campaign, dynasty, week, ruler } = useDynasty();
  const { openPerson } = useGameUi();
  const { frame, handlers, unlessDragged } = usePan();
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
  }, [frame, homeX, homeY, scale]);

  const step = (by: number) => setZoom((before) => Math.min(ZOOMS.length - 1, Math.max(0, before + by)));
  const onWheel = (event: WheelEvent) => {
    if (event.ctrlKey || event.metaKey) step(event.deltaY > 0 ? -1 : 1);
  };
  const at = (y: number) => y * CELL.height + CELL.card / 2;
  return (
    <div className="tree-frame">
      <div className="tree-tools" role="group" aria-label={text.show}>
        <button type="button" className="round-button" aria-label={text.zoomIn} disabled={zoom === ZOOMS.length - 1} onClick={() => step(1)}><Icon name="plus" size={20} /></button>
        <button type="button" className="round-button" aria-label={text.zoomOut} disabled={zoom === 0} onClick={() => step(-1)}><Icon name="minus" size={20} /></button>
      </div>
      <div ref={frame} className="tree" tabIndex={0} role="group" aria-label={t.dynasty.family.title} onWheel={onWheel} {...handlers}>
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
                  type="button" className="tree-card" aria-label={t.dynasty.open(name)} title={`${t.dynasty.kinships[kinshipOf(dynasty, person)]}. ${t.dynasty.gender(person.gender)}`} data-focus={person.id === focusId && person.id !== ruler.id}
                  data-ruler={person.id === ruler.id} data-reigned={dynasty.reigns.some(({ rulerId }) => rulerId === person.id)} data-line={line.has(person.id)} data-deceased={person.deathWeek !== null} data-muted={isWanted !== null && !isWanted(person)} data-natural={person.royal ? undefined : lifeOf(campaign, person).birth === "natural"} onClick={() => unlessDragged(() => openPerson(person.id))}
                >
                  <CharacterPortrait dynasty={dynasty} person={person} week={week} />
                  <strong><Rich text={name} plain /></strong>
                  <span>{t.dynasty.genders[person.gender]}, {person.deathWeek === null ? t.dynasty.years(ageAt(person, week)) : t.dynasty.deceased.toLowerCase()}</span>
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
