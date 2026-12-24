/** Dimensions de la carte, en unités du monde. Le rapport 2:1 donne une texture en puissance de deux. */
export const WORLD = { width: 2560, height: 1280 } as const;

/** Pixels de texture par unité du monde (4096 × 2048 au total). */
export const MAP_TEXTURE_SCALE = 1.6;

export const CAMERA = {
  minZoom: 0.45,
  maxZoom: 2.2,
  initialZoom: 0.7,
  /** Facteur appliqué par un cran de molette ou un clic sur + et −. */
  zoomFactor: 1.25,
  /** Zoom minimal quand l'interface demande de montrer un lieu. */
  focusZoom: 1.1,
} as const;

/** Au-delà, un appui devient un déplacement de la carte (en pixels CSS). */
export const DRAG_THRESHOLD = 7;

export const COLORS = {
  background: 0x14284a,
  navy: 0x101d38,
  gold: 0xc9a45c,
  goldBright: 0xf0d38a,
  cream: 0xf6ead0,
} as const;

/** Couleurs d'allégeance : garder identiques aux variables CSS `--imperial`, `--vassal`, `--rival`. */
export const OWNERSHIP_COLORS = {
  imperial: "#c8952f",
  vassal: "#1f8f8a",
  rival: "#a8442c",
} as const;

export const MAP_FONT = "Marcellus";
