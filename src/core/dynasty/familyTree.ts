import type { Character, CharacterId, Dynasty } from "@/core/types";
import { characterOf, childrenOf, everyone, rulerOf } from "./query";

/** Une personne de la maison, ses conjoints et sa descendance. */
export interface TreeNode {
  person: Character;
  partners: readonly Character[];
  children: readonly TreeNode[];
  /** Descendants cachés par une branche fermée. */
  hidden: number;
}

/** Conjoint actuel, conjoints disparus et autre parent de chaque enfant. */
function partnersOf(dynasty: Dynasty, { id, spouse }: Character): readonly Character[] {
  const ids = new Set<CharacterId>(spouse ? [spouse] : []);
  for (const other of everyone(dynasty)) if (other.spouse === id) ids.add(other.id);
  for (const child of childrenOf(dynasty, id)) child.parents.forEach((parent) => parent !== id && ids.add(parent));
  return [...ids].map((other) => characterOf(dynasty, other));
}

const NONE: ReadonlySet<CharacterId> = new Set();

const countBelow = (dynasty: Dynasty, id: CharacterId): number => childrenOf(dynasty, id).reduce((sum, child) => sum + 1 + countBelow(dynasty, child.id), 0);

/** Une personne et sa descendance. Une branche fermée garde le compte de ce qu'elle cache. */
export function descendantsTree(dynasty: Dynasty, person: Character, depth = Infinity, closed: ReadonlySet<CharacterId> = NONE): TreeNode {
  const isClosed = depth === 0 || closed.has(person.id);
  return {
    person,
    partners: partnersOf(dynasty, person),
    children: isClosed ? [] : childrenOf(dynasty, person.id).map((child) => descendantsTree(dynasty, child, depth - 1, closed)),
    hidden: isClosed ? countBelow(dynasty, person.id) : 0,
  };
}

/** Une personne et tous ses ascendants connus : ici, les « enfants » d'un nœud sont ses parents. */
export function ancestorsTree(dynasty: Dynasty, person: Character, closed: ReadonlySet<CharacterId> = NONE): TreeNode {
  const isClosed = closed.has(person.id);
  return {
    person, partners: [], hidden: isClosed ? person.parents.length : 0,
    children: isClosed ? [] : person.parents.map((id) => ancestorsTree(dynasty, characterOf(dynasty, id), closed)),
  };
}

/** Ne garde que les personnes voulues et les ascendants qui mènent à elles. Nul quand la branche n'en compte aucune. */
export function pruneTree(node: TreeNode, isWanted: (person: Character) => boolean): TreeNode | null {
  const children = node.children.flatMap((child) => pruneTree(child, isWanted) ?? []);
  const isKept = children.length > 0 || isWanted(node.person) || node.partners.some(isWanted);
  return isKept ? { ...node, children } : null;
}

const royalParent = (dynasty: Dynasty, { parents }: Character): Character | undefined => {
  const people = parents.map((id) => characterOf(dynasty, id));
  return people.find(({ royal }) => royal) ?? people[0];
};

/**
 * Arbre de la famille. `near` part du parent du souverain et descend de trois générations ;
 * `whole` remonte jusqu'à l'origine de la maison.
 */
export function familyTree(dynasty: Dynasty, scope: "near" | "whole", closed: ReadonlySet<CharacterId> = NONE): TreeNode {
  let root = rulerOf(dynasty);
  for (let parent = royalParent(dynasty, root); parent; parent = scope === "whole" ? royalParent(dynasty, parent) : undefined) root = parent;
  return descendantsTree(dynasty, root, scope === "whole" ? Infinity : 3, closed);
}

/** Rang d'une génération dans la maison : le souverain, ses frères, ses sœurs et leurs cousins ont le même. */
export function generationOf(dynasty: Dynasty, person: Character): number {
  let rank = 0;
  for (let parent = royalParent(dynasty, person); parent; parent = royalParent(dynasty, parent)) rank++;
  return rank;
}

/** Place de chaque personne et liens à tracer, en unités de fiche : le dessin choisit leur taille. */
export interface TreeLayout {
  width: number;
  height: number;
  people: readonly { person: Character; x: number; y: number; hidden: number; canClose: boolean }[];
  unions: readonly { x: number; y: number; until: number }[];
  descents: readonly { x: number; y: number; childX: number; adopted: boolean; parentId: CharacterId; childId: CharacterId }[];
}

/** Dispose l'arbre sans jamais superposer deux fiches : chaque branche réserve sa largeur. */
export function layoutTree(root: TreeNode): TreeLayout {
  const people: { person: Character; x: number; y: number; hidden: number; canClose: boolean }[] = [];
  const unions: { x: number; y: number; until: number }[] = [];
  const descents: { x: number; y: number; childX: number; adopted: boolean; parentId: CharacterId; childId: CharacterId }[] = [];
  const widths = new Map<TreeNode, number>();
  const widthOf = (node: TreeNode): number => {
    const known = widths.get(node);
    if (known !== undefined) return known;
    const width = Math.max(1 + node.partners.length, node.children.reduce((sum, child) => sum + widthOf(child), 0));
    widths.set(node, width);
    return width;
  };
  let height = 0;
  /** Place une branche à partir de `left` et renvoie le centre de la personne. */
  const place = (node: TreeNode, left: number, y: number): number => {
    height = Math.max(height, y + 1);
    const { person, partners, children, hidden } = node;
    const couple = 1 + partners.length;
    const start = left + (widthOf(node) - couple) / 2;
    const x = start + 0.5;
    people.push({ person, x, y, hidden, canClose: children.length > 0 });
    partners.forEach((partner, index) => people.push({ person: partner, x: x + index + 1, y, hidden: 0, canClose: false }));
    if (partners.length > 0) unions.push({ x, y, until: x + partners.length });
    const childrenWidth = children.reduce((sum, child) => sum + widthOf(child), 0);
    let cursor = left + (widthOf(node) - childrenWidth) / 2;
    for (const child of children) {
      const childX = place(child, cursor, y + 1);
      const other = partners.findIndex(({ id }) => child.person.parents.includes(id));
      // L'enfant descend du trait qui unit ses parents, ou directement de son seul parent.
      descents.push({ x: other >= 0 ? x + other + 0.5 : x, y, childX, adopted: child.person.adopted, parentId: person.id, childId: child.person.id });
      cursor += widthOf(child);
    }
    return x;
  };
  place(root, 0, 0);
  return { width: widthOf(root), height, people, unions, descents };
}

/** Retourne un arbre d'ascendants : les plus anciens montent en haut, la personne reste en bas. */
export function flipTree({ width, height, people, unions, descents }: TreeLayout): TreeLayout {
  const last = height - 1;
  return {
    width, height, people: people.map((entry) => ({ ...entry, y: last - entry.y })), unions,
    descents: descents.map((link) => ({ ...link, x: link.childX, y: last - link.y - 1, childX: link.x, parentId: link.childId, childId: link.parentId })),
  };
}

/** Chemin de parenté du souverain à son héritier : la ligne principale de la succession. */
export function lineToHeir(dynasty: Dynasty, rulerId: CharacterId, heir: Character | null): ReadonlySet<CharacterId> {
  if (!heir) return NONE;
  const climb = (person: Character): readonly CharacterId[] | null => {
    if (person.id === rulerId) return [person.id];
    for (const id of person.parents) {
      const path = dynasty.characters[id] && climb(characterOf(dynasty, id));
      if (path) return [...path, person.id];
    }
    return null;
  };
  return new Set(climb(heir) ?? [heir.id]);
}
