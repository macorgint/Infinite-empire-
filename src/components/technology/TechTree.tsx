"use client";

import { Rich } from "@/components/text/Rich";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Icon } from "@/components/ui/Icon";
import { usePan } from "@/components/ui/usePan";
import { TECH_BRANCHES, costOfTech, knows, layoutTechs, pathTo, statusOfTech } from "@/core/research";
import type { TechBranch, TechId } from "@/core/types";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { TechDetail } from "./TechDetail";
import { BranchSign, TechGlyph } from "./TechGlyph";

const text = t.living.technology;
/** Mesures du dessin, en pixels. */
const CELL = { width: 236, height: 104, left: 176, top: 44, card: { width: 196, height: 84 } } as const;
const ZOOMS = [0.45, 0.6, 0.75, 0.9, 1, 1.2] as const;
const AGES = [1, 2, 3, 4, 5] as const;

/** L'arbre des techniques : dix bandes, cinq âges, et les chemins déjà parcourus. */
export function TechTree() {
  const { campaign } = useCampaign();
  const { wantedTech } = useGameUi();
  const { research } = campaign;
  const [branch, setBranch] = useState<TechBranch | null>(null);
  const [selected, setSelected] = useState<TechId | null>(wantedTech ?? research.current);
  const [zoom, setZoom] = useState(3);
  const { frame, handlers, unlessDragged } = usePan();
  const detail = useRef<HTMLDivElement>(null);
  const layout = useMemo(() => layoutTechs(branch ? [branch] : TECH_BRANCHES), [branch]);
  const path = useMemo(() => new Set(selected ? pathTo(campaign, selected) : []), [campaign, selected]);

  // Seul un choix du joueur amène la fiche sous ses yeux : l'écran s'ouvre sur l'arbre.
  const isChosen = useRef(wantedTech !== null);
  useEffect(() => {
    if (isChosen.current) detail.current?.scrollIntoView({ block: "nearest" });
  }, [selected]);
  const choose = (id: TechId) => {
    isChosen.current = true;
    setSelected(id);
  };

  const width = CELL.left + CELL.width * AGES.length;
  const height = CELL.top + layout.rows * CELL.height + 10;
  const right = (column: number) => CELL.left + column * CELL.width + CELL.card.width;
  const middle = (row: number) => CELL.top + row * CELL.height + CELL.height / 2;
  return (
    <div className="stack">
      <div className="filters branch-filters" role="group" aria-label={text.showBranch}>
        <button type="button" aria-pressed={branch === null} onClick={() => setBranch(null)}>{text.allBranches}</button>
        {TECH_BRANCHES.map((id) => (
          <button key={id} type="button" aria-pressed={branch === id} title={text.branches[id].text} onClick={() => setBranch(id)}><BranchSign branch={id} size={20} />{text.branches[id].name}</button>
        ))}
      </div>
      <p className="note">{text.intro} {text.hint}</p>
      <div className="tree-frame">
        <div className="tree-tools" role="group" aria-label={text.showBranch}>
          <button type="button" className="round-button" aria-label={t.living.family.tree.zoomIn} disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom(zoom + 1)}><Icon name="plus" size={20} /></button>
          <button type="button" className="round-button" aria-label={t.living.family.tree.zoomOut} disabled={zoom === 0} onClick={() => setZoom(zoom - 1)}><Icon name="minus" size={20} /></button>
        </div>
        <div ref={frame} className="tech-tree" tabIndex={0} role="group" aria-label={text.tabs.tree} {...handlers}>
          <div className="tech-canvas" style={{ width, height, zoom: ZOOMS[zoom] }}>
            {AGES.map((age, column) => <span key={age} className="tech-age" style={{ left: CELL.left + column * CELL.width, width: CELL.card.width }}>{text.ages[age]}</span>)}
            {layout.bands.map((band) => (
              <div key={band.branch} className="tech-band" data-branch={band.branch} style={{ top: CELL.top + band.row * CELL.height, height: band.rows * CELL.height }}>
                <span><BranchSign branch={band.branch} size={32} />{text.branches[band.branch].name}</span>
              </div>
            ))}
            <svg width={width} height={height} aria-hidden="true">
              {layout.links.map(({ from, to, x, y, untilX, untilY, crosses }) => {
                const [startX, startY, endX, endY] = [right(x), middle(y), CELL.left + untilX * CELL.width, middle(untilY)];
                const bend = Math.max(18, (endX - startX) / 2);
                return (
                  <path
                    key={`${from}-${to}`} className="tech-link" data-crosses={crosses} data-known={knows(research, from)} data-path={path.has(to) && (path.has(from) || knows(research, from))}
                    d={`M${startX} ${startY}C${startX + bend} ${startY} ${endX - bend} ${endY} ${endX} ${endY}`}
                  />
                );
              })}
            </svg>
            {layout.nodes.map(({ tech, column, row }) => {
              const status = statusOfTech(campaign, tech.id);
              const place = research.queue.indexOf(tech.id);
              const share = status === "done" ? 1 : (research.progress[tech.id] ?? 0) / costOfTech(tech.id);
              return (
                <button
                  key={tech.id} type="button" className="tech-node" data-branch={tech.branch} data-status={status} data-selected={tech.id === selected}
                  style={{ left: CELL.left + column * CELL.width, top: CELL.top + row * CELL.height + (CELL.height - CELL.card.height) / 2, ...CELL.card, "--share": `${share * 100}%` } as CSSProperties}
                  aria-label={`${text.technologies[tech.id].name}, ${text.statuses[status]}`} aria-pressed={tech.id === selected}
                  onClick={() => unlessDragged(() => choose(tech.id))}
                >
                  <TechGlyph tech={tech} />
                  <span><strong><Rich text={text.technologies[tech.id].name} plain /></strong><small>{status === "locked" && <Icon name="lock" size={13} />}{text.statuses[status]}</small></span>
                  {place >= 0 && <i className="tech-place">{place + 1}</i>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div ref={detail}>{selected && <TechDetail id={selected} onSelect={choose} />}</div>
    </div>
  );
}
