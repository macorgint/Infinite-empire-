import type { Character, CharacterId, Dynasty } from "@/core/types";
import { characterOf, childrenOf, everyone, rulerOf } from "./query";

/** Une personne de la maison, ses conjoints et sa descendance. */
export interface TreeNode {
  person: Character;
  partners: readonly Character[];
  children: readonly TreeNode[];
}

/** Conjoint actuel, conjoints disparus et autre parent de chaque enfant. */
function partnersOf(dynasty: Dynasty, { id, spouse }: Character): readonly Character[] {
  const ids = new Set<CharacterId>(spouse ? [spouse] : []);
  for (const other of everyone(dynasty)) if (other.spouse === id) ids.add(other.id);
  for (const child of childrenOf(dynasty, id)) child.parents.forEach((parent) => parent !== id && ids.add(parent));
  return [...ids].map((other) => characterOf(dynasty, other));
}

function nodeOf(dynasty: Dynasty, person: Character, depth: number): TreeNode {
  return {
    person,
    partners: partnersOf(dynasty, person),
    children: depth === 0 ? [] : childrenOf(dynasty, person.id).map((child) => nodeOf(dynasty, child, depth - 1)),
  };
}

const royalParent = (dynasty: Dynasty, { parents }: Character): Character | undefined => {
  const people = parents.map((id) => characterOf(dynasty, id));
  return people.find(({ royal }) => royal) ?? people[0];
};

/**
 * Arbre de la famille. `near` part du parent du souverain et descend de trois générations ;
 * `whole` remonte jusqu'à l'origine de la maison.
 */
export function familyTree(dynasty: Dynasty, scope: "near" | "whole"): TreeNode {
  let root = rulerOf(dynasty);
  for (let parent = royalParent(dynasty, root); parent; parent = scope === "whole" ? royalParent(dynasty, parent) : undefined) root = parent;
  return nodeOf(dynasty, root, scope === "whole" ? Infinity : 3);
}

/** Place de chaque personne et liens à tracer, en unités de fiche : le dessin choisit leur taille. */
export interface TreeLayout {
  width: number;
  height: number;
  people: readonly { person: Character; x: number; y: number }[];
  unions: readonly { x: number; y: number; until: number }[];
  descents: readonly { x: number; y: number; childX: number; adopted: boolean }[];
}

/** Dispose l'arbre sans jamais superposer deux fiches : chaque branche réserve sa largeur. */
export function layoutTree(root: TreeNode): TreeLayout {
  const people: { person: Character; x: number; y: number }[] = [];
  const unions: { x: number; y: number; until: number }[] = [];
  const descents: { x: number; y: number; childX: number; adopted: boolean }[] = [];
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
    const { person, partners, children } = node;
    const couple = 1 + partners.length;
    const start = left + (widthOf(node) - couple) / 2;
    const x = start + 0.5;
    people.push({ person, x, y });
    partners.forEach((partner, index) => people.push({ person: partner, x: x + index + 1, y }));
    if (partners.length > 0) unions.push({ x, y, until: x + partners.length });
    const childrenWidth = children.reduce((sum, child) => sum + widthOf(child), 0);
    let cursor = left + (widthOf(node) - childrenWidth) / 2;
    for (const child of children) {
      const childX = place(child, cursor, y + 1);
      const other = partners.findIndex(({ id }) => child.person.parents.includes(id));
      // L'enfant descend du trait qui unit ses parents, ou directement de son seul parent.
      descents.push({ x: other >= 0 ? x + other + 0.5 : x, y, childX, adopted: child.person.adopted });
      cursor += widthOf(child);
    }
    return x;
  };
  place(root, 0, 0);
  return { width: widthOf(root), height, people, unions, descents };
}
