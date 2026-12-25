import type { TechBranch, TechId, Technology } from "@/core/types";
import { TECHNOLOGIES, TECH_BRANCHES, technology } from "./technologies";

export interface TechLayout {
  /** Lignes occupées, en tout. */
  rows: number;
  bands: readonly { branch: TechBranch; row: number; rows: number }[];
  nodes: readonly { tech: Technology; column: number; row: number }[];
  /** Chaque prérequis, d'une technique à la suivante. */
  links: readonly { from: TechId; to: TechId; x: number; y: number; untilX: number; untilY: number; crosses: boolean }[];
}

/** Place chaque technique : une bande par branche, une colonne par âge. */
export function layoutTechs(shown: readonly TechBranch[] = TECH_BRANCHES): TechLayout {
  let row = 0;
  const bands = shown.map((branch) => {
    const rows = Math.max(...TECHNOLOGIES.filter((tech) => tech.branch === branch).map(({ lane }) => lane)) + 1;
    const band = { branch, row, rows };
    row += rows;
    return band;
  });
  const rowOf = new Map(bands.map((band) => [band.branch, band]));
  const nodes = TECHNOLOGIES.flatMap((tech) => {
    const band = rowOf.get(tech.branch);
    return band ? [{ tech, column: tech.tier - 1, row: band.row + tech.lane }] : [];
  });
  const placed = new Map(nodes.map((node) => [node.tech.id, node]));
  const links = nodes.flatMap(({ tech, column, row: y }) =>
    tech.requires.flatMap((id) => {
      const origin = placed.get(id);
      return origin ? [{ from: id, to: tech.id, x: origin.column, y: origin.row, untilX: column, untilY: y, crosses: technology(id).branch !== tech.branch }] : [];
    }),
  );
  return { rows: row, bands, nodes, links };
}
