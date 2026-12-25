import { useRef, type PointerEvent } from "react";

/** Déplacement d'un grand dessin à la souris. Au doigt, le défilement du navigateur suffit déjà. */
export function usePan() {
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  const onPointerDown = (event: PointerEvent) => {
    const view = frame.current;
    if (!view || event.pointerType !== "mouse" || event.button !== 0) return;
    drag.current = { x: event.clientX, y: event.clientY, left: view.scrollLeft, top: view.scrollTop, moved: false };
  };
  const onPointerMove = (event: PointerEvent) => {
    const [view, from] = [frame.current, drag.current];
    if (!view || !from) return;
    if (event.buttons === 0) return void (drag.current = null);
    const [dx, dy] = [event.clientX - from.x, event.clientY - from.y];
    if (Math.abs(dx) + Math.abs(dy) > 6) from.moved = true;
    if (from.moved) view.scrollTo({ left: from.left - dx, top: from.top - dy });
  };
  /** La fin d'un déplacement n'est pas un choix : l'action n'a lieu que si rien n'a bougé. */
  const unlessDragged = (action: () => void) => {
    if (!drag.current?.moved) action();
    drag.current = null;
  };
  return { frame, handlers: { onPointerDown, onPointerMove }, unlessDragged };
}
