export interface ImageAsset {
  key: string;
  /** Chemin relatif à `public/assets/`. */
  path: string;
}

/**
 * Toutes les images à charger au démarrage sont déclarées ici, par exemple :
 * { key: "terrain-herbe", path: "tilesets/terrain/herbe.png" }
 */
export const IMAGE_ASSETS: readonly ImageAsset[] = [];
