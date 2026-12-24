export const COLORS = {
  background: 0x14110d,
  tileLight: 0x3b3a2a,
  tileDark: 0x343325,
  tileEdge: 0x56513a,
  accent: 0xd3a74f,
} as const;

/** Losanges isométriques au format 2:1. */
export const TILE = { width: 128, height: 64 } as const;

export const PLACEHOLDER_GRID_SIZE = 12;

export const CAMERA = { minZoom: 0.5, maxZoom: 2, zoomStep: 0.25 } as const;
