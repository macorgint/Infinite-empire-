/**
 * Pyramide de tuiles : chaque niveau double la finesse du précédent. La carte affiche toujours
 * le niveau dont les pixels correspondent à ceux de l'écran.
 */
export const TILES = {
  /** Côté d'une tuile du niveau 0, en unités du monde ; divisé par deux à chaque niveau. */
  baseSize: 2048,
  levels: 5,
  /** Côté de la texture, en pixels : une puissance de deux. */
  texture: 512,
  /** Bord caché de chaque côté de la texture, en pixels : évite les coutures. */
  gutter: 4,
  /** Pixels de texture par pixel d'écran, au minimum : écran ordinaire, puis écran dense. */
  sharpness: { standard: 1, dense: 0.7 },
  /** Tuiles gardées en mémoire en plus de celles qui sont visibles. */
  spare: 20,
  /** Temps de dessin accordé par image, en millisecondes. */
  budget: 6,
  /** Durée du fondu d'une tuile, en millisecondes. */
  fade: 180,
} as const;

/** Zoom à partir duquel chaque niveau de détail apparaît (ou disparaît, pour `regionMax`). */
export const DETAIL = {
  regionMax: 0.42,
  province: 0.26,
  settlement: 0.26,
  majorLandmark: 0.36,
  minorLandmark: 0.72,
  /** Une case se choisit et s'inspecte à partir d'ici ; plus loin, on choisit une province. */
  tile: 0.6,
  /** Dans le plan des ressources, chaque gisement a son symbole à partir d'ici. */
  deposit: 0.4,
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

export const MAP_FONT = "Marcellus";
