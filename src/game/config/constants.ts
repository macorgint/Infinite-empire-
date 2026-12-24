import type { OwnershipStatus } from "@/core/types";

/** Dimensions du décor d'ensemble, en pixels : des puissances de deux, pour un dézoom net. */
export const OVERVIEW_TEXTURE = { width: 4096, height: 2048 } as const;

/** Tuiles détaillées, peintes à la demande autour de la zone visible. */
export const CHUNK = {
  /** Côté d'une tuile, en unités du monde. */
  size: 768,
  /** Côté de la texture, en pixels. */
  texture: 1024,
  /** Débord sur les tuiles voisines, en unités du monde : cache les raccords. */
  overlap: 4,
  /** En dessous de ce zoom, le décor d'ensemble suffit. */
  minZoom: 0.5,
  /** Tuiles gardées en mémoire en plus de celles qui sont visibles. */
  spare: 8,
  /** Temps de dessin accordé par image, en millisecondes. */
  budget: 7,
} as const;

/** Zoom à partir duquel chaque niveau de détail apparaît (ou disparaît, pour `regionMax`). */
export const DETAIL = {
  regionMax: 0.42,
  province: 0.26,
  settlement: 0.26,
  majorLandmark: 0.36,
  minorLandmark: 0.72,
} as const;

export const CAMERA = {
  minZoom: 0.12,
  maxZoom: 2.2,
  initialZoom: 0.7,
  /** Facteur appliqué par un cran de molette ou un clic sur + et −. */
  zoomFactor: 1.25,
  /** Zoom minimal quand l'interface demande de montrer un lieu. */
  focusZoom: 0.9,
} as const;

/** Au-delà, un appui devient un déplacement de la carte (en pixels CSS). */
export const DRAG_THRESHOLD = 7;

export const COLORS = {
  background: 0x14182f,
  navy: 0x101d38,
  gold: 0xc9a45c,
  goldBright: 0xf0d38a,
  cream: 0xf6ead0,
} as const;

/** Couleurs d'allégeance : garder identiques aux variables CSS de `styles/tokens.css`. */
export const OWNERSHIP_COLORS: Record<OwnershipStatus, string> = {
  imperial: "#e0a93a",
  vassal: "#1fa39b",
  foreign: "#4468b8",
  hostile: "#b3392a",
  unclaimed: "#cbbd9d",
};

export const MAP_FONT = "Marcellus";
