/** Emprise d'un nom, centrée sur `x`, `y`, en pixels CSS. */
export interface LabelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LabelCandidate {
  /** Positions possibles, de la meilleure à la moins bonne. */
  boxes: readonly LabelBox[];
  /** Le plus grand passe d'abord. */
  priority: number;
  /** Reçoit la position retenue, ou -1 si le nom doit rester caché. */
  place(choice: number): void;
}

const overlaps = (a: LabelBox, b: LabelBox) =>
  Math.abs(a.x - b.x) * 2 < a.width + b.width && Math.abs(a.y - b.y) * 2 < a.height + b.height;

/**
 * Affiche les noms du plus important au moins important et cache ceux qui en
 * recouvriraient un autre. Le résultat ne dépend que du zoom, pas de la position de la vue.
 */
export function layoutLabels(candidates: readonly LabelCandidate[], obstacles: readonly LabelBox[]): void {
  const taken = [...obstacles];
  for (const { boxes, place } of [...candidates].sort((a, b) => b.priority - a.priority)) {
    const choice = boxes.findIndex((box) => !taken.some((other) => overlaps(box, other)));
    if (choice !== -1) taken.push(boxes[choice]!);
    place(choice);
  }
}
