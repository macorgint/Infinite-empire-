"use client";

import { Rich } from "@/components/text/Rich";
import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { useWidth } from "./useWidth";

export interface Series {
  id: string;
  label: string;
  /** Couleur de la marque ; les textes gardent l'encre du parchemin. */
  color: string;
}

export interface Point {
  /** Date écrite en toutes lettres. */
  label: string;
  values: readonly number[];
}

interface HistoryChartProps {
  title: string;
  kind: "bars" | "line";
  series: readonly Series[];
  points: readonly Point[];
  format: (value: number) => string;
  height?: number;
  /** Une petite courbe se passe d'axe gradué. */
  compact?: boolean;
}

const niceStep = (span: number) => {
  const power = 10 ** Math.floor(Math.log10(span));
  return [1, 2, 5, 10].map((factor) => factor * power).find((step) => span / step <= 3) ?? span;
};

/** Barres ou courbe au fil des semaines. La semaine lue se choisit au doigt, à la souris ou aux flèches. */
export function HistoryChart({ title, kind, series, points, format, height = 190, compact = false }: HistoryChartProps) {
  const { ref, width } = useWidth<HTMLDivElement>(560);
  const [chosen, setChosen] = useState<number | null>(null);
  const read = points[Math.min(chosen ?? points.length - 1, points.length - 1)]!;
  const index = points.indexOf(read);

  const all = points.flatMap(({ values }) => values);
  const low = kind === "bars" ? 0 : compact ? Math.min(...all) * 0.96 : 0;
  const top = Math.max(...all, low + 0.01);
  const step = niceStep(top - low || 1);
  const high = compact ? top * 1.04 : Math.ceil(top / step) * step || step;
  const left = compact ? 4 : 52;
  const bottom = compact ? 4 : 8;
  const plotWidth = width - left - 6;
  const plotHeight = height - bottom - 8;
  const slot = plotWidth / points.length;
  const x = (position: number) => left + slot * (position + 0.5);
  const y = (value: number) => 8 + plotHeight * (1 - (value - low) / (high - low));
  const ticks = compact ? [] : Array.from({ length: Math.round(high / step) + 1 }, (_, tick) => tick * step);

  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const position = Math.floor((event.clientX - box.left - left) / slot);
    setChosen(Math.max(0, Math.min(points.length - 1, position)));
  };
  const move = (event: KeyboardEvent) => {
    const direction = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (direction === 0) return;
    event.preventDefault();
    setChosen(Math.max(0, Math.min(points.length - 1, index + direction)));
  };

  const thickness = Math.min(16, Math.max(2, (slot - 6) / series.length - 2));
  return (
    <figure className="chart" data-compact={compact}>
      <figcaption>
        {!compact && <strong><Rich text={title} plain /></strong>}
        <span className="chart-reading" aria-live="polite">
          <span><Rich text={read.label} plain /></span>
          {series.map(({ id, label, color }, item) => (
            <span key={id}>
              {!compact && <i style={{ background: color }} data-shape={kind} />}
              {!compact && label} <b>{format(read.values[item]!)}</b>
            </span>
          ))}
        </span>
      </figcaption>
      <div ref={ref} className="chart-plot" tabIndex={0} role="group" aria-label={title} onKeyDown={move}>
        <svg width={width} height={height} aria-hidden="true" onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setChosen(null)}>
          {ticks.map((tick) => (
            <g key={tick}>
              <path d={`M${left} ${y(tick)}H${width - 6}`} className="chart-grid" />
              <text x={left - 8} y={y(tick) + 4} textAnchor="end">{format(tick)}</text>
            </g>
          ))}
          {!compact && <rect x={x(index) - slot / 2} y={8} width={slot} height={plotHeight} className="chart-focus" />}
          {kind === "bars" &&
            points.map(({ label, values }, position) =>
              values.map((value, item) => {
                const from = x(position) - (series.length * (thickness + 2) - 2) / 2 + item * (thickness + 2);
                const size = Math.max(value > 0 ? 2 : 0, y(low) - y(value));
                const radius = Math.min(4, thickness / 2, size);
                return (
                  <path
                    key={`${label}-${series[item]!.id}`}
                    fill={series[item]!.color}
                    d={`M${from} ${y(low)}v${-(size - radius)}q0-${radius} ${radius}-${radius}h${thickness - radius * 2}q${radius} 0 ${radius} ${radius}v${size - radius}Z`}
                  />
                );
              }),
            )}
          {kind === "line" &&
            series.map(({ id, color }, item) => (
              <g key={id}>
                <path
                  d={points.map(({ values }, position) => `${position === 0 ? "M" : "L"}${x(position)} ${y(values[item]!)}`).join("")}
                  stroke={color} strokeWidth="2" fill="none" strokeLinejoin="round" strokeLinecap="round"
                />
                <circle cx={x(index)} cy={y(read.values[item]!)} r="4.5" fill={color} className="chart-dot" />
              </g>
            ))}
        </svg>
      </div>
    </figure>
  );
}
