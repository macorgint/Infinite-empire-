"use client";

import { Rich } from "@/components/text/Rich";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import type { CityId } from "@/core/types";
import { paintCityModel, type PaintedCity } from "@/game/city/paint";
import { planCityModel } from "@/game/city/plan";
import { cityViewTexts as text } from "@/i18n/cityViewTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useSettings } from "@/state/settings";

interface CityModelProps {
  cityId: CityId;
  /** Bâtiment montré du doigt, ici ou dans la liste. */
  selected?: string | null;
  district?: string | null;
  onSelect?: (id: string | null) => void;
  nameOf?: (id: string) => string;
  variant?: "full" | "portrait";
}

const TRAFFIC = 14;

/** La maquette de la ville : dessinée une fois par état, puis seulement parcourue de quelques lueurs. */
export function CityModel({ cityId, selected = null, district = null, onSelect, nameOf, variant = "full" }: CityModelProps) {
  const { campaign } = useCampaign();
  const { quality, motion } = useSettings();
  const frame = useRef<HTMLDivElement>(null);
  const base = useRef<HTMLCanvasElement>(null);
  const lights = useRef<HTMLCanvasElement>(null);
  const painted = useRef<PaintedCity>({ hits: [], lanes: [] });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);
  const plan = planCityModel(campaign, cityId);
  // Le temps passe sans changer la ville : seul ce résumé décide d'un nouveau dessin.
  const stamp = JSON.stringify(plan);
  const drawn = useMemo(() => JSON.parse(stamp) as typeof plan, [stamp]);

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const watch = new ResizeObserver(() => setSize({ width: element.clientWidth, height: element.clientHeight }));
    watch.observe(element);
    return () => watch.disconnect();
  }, []);

  const density = typeof window === "undefined" ? 1 : quality === "light" ? 1 : Math.min(2, window.devicePixelRatio || 1);
  useEffect(() => {
    const canvas = base.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || size.width === 0) return;
    canvas.width = Math.round(size.width * density);
    canvas.height = Math.round(size.height * density);
    context.setTransform(density, 0, 0, density, 0, 0);
    painted.current = paintCityModel(context, size.width, size.height, drawn, { selected, district });
  }, [drawn, size, density, selected, district]);

  // Des lueurs suivent les avenues, dix fois par seconde, et s'arrêtent quand la page se cache.
  const moves = motion && quality !== "light" && variant === "full" && drawn.stage >= 3 && !drawn.isRising;
  useEffect(() => {
    const canvas = lights.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || size.width === 0) return;
    canvas.width = size.width;
    canvas.height = size.height;
    if (!moves) return;
    let step = 0;
    const timer = setInterval(() => {
      if (document.hidden) return;
      step += 0.012;
      context.clearRect(0, 0, size.width, size.height);
      const { lanes } = painted.current;
      if (lanes.length === 0) return;
      for (let rank = 0; rank < TRAFFIC; rank++) {
        const [from, to] = lanes[rank % lanes.length]!;
        const way = (step * (0.6 + (rank % 5) * 0.14) + rank * 0.37) % 1;
        const share = rank % 2 ? 1 - way : way;
        context.fillStyle = rank % 3 ? "rgba(255, 226, 150, 0.95)" : "rgba(143, 245, 230, 0.95)";
        context.beginPath();
        context.arc(from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share - 2, 2.1, 0, Math.PI * 2);
        context.fill();
      }
    }, 100);
    return () => clearInterval(timer);
  }, [moves, size]);

  const find = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const [x, y] = [event.clientX - box.left, event.clientY - box.top];
    const hit = painted.current.hits.find((place) => x >= place.x && x <= place.x + place.w && y >= place.y && y <= place.y + place.h);
    return hit ? { id: hit.id, x, y } : null;
  };
  return (
    <div
      ref={frame} className="city-model" data-variant={variant} data-pointed={hover !== null}
      onPointerMove={onSelect && ((event) => { const next = find(event); setHover((before) => (before?.id === next?.id ? before : next)); })}
      onPointerLeave={onSelect && (() => setHover(null))}
      onPointerUp={onSelect && ((event) => onSelect(find(event)?.id ?? null))}
    >
      <canvas ref={base} role="img" aria-label={text.model.label(drawn.name, text.stages[drawn.stage].name, drawn.structures.length)} />
      <canvas ref={lights} aria-hidden="true" />
      {hover && nameOf && <span className="city-model-tip" style={{ left: hover.x, top: hover.y }}><Rich text={nameOf(hover.id)} plain /></span>}
    </div>
  );
}
