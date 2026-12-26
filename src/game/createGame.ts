import * as Phaser from "phaser";
import type { World } from "@/core/types";
import type { Quality } from "@/state/settings";
import { COLORS } from "./config/constants";
import { PreloadScene } from "./scenes/PreloadScene";
import { WorldScene } from "./scenes/WorldScene";

/** Finesse du dessin selon le réglage du joueur. Au-delà de 2, le gain ne se voit que sur de très bons écrans. */
const MAX_PIXEL_RATIO: Readonly<Record<Quality, number>> = { light: 1, standard: 2, high: 3 };
export interface GameOptions { quality: Quality; motion: boolean }

export interface GameHandle {
  /** Suspend le rendu quand la carte est cachée par une autre vue. */
  setActive(active: boolean): void;
  destroy(): void;
}

export function createGame(parent: HTMLElement, world: World, { quality, motion }: GameOptions): GameHandle {
  const pixelRatio = Math.min(MAX_PIXEL_RATIO[quality], Math.max(1, window.devicePixelRatio));
  const measure = () => ({
    width: Math.max(1, Math.round(parent.clientWidth * pixelRatio)),
    height: Math.max(1, Math.round(parent.clientHeight * pixelRatio)),
  });

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: COLORS.background,
    // Rendu à la densité réelle de l'écran : la carte reste nette sur tablette.
    scale: { mode: Phaser.Scale.NONE, zoom: 1 / pixelRatio, ...measure() },
    render: { mipmapFilter: "LINEAR_MIPMAP_LINEAR" },
    // Une petite machine garde des images régulières plutôt que nombreuses.
    ...(quality === "light" && { fps: { limit: 30 } }),
    // Aucun son pour le moment : évite les avertissements d'autoplay.
    audio: { noAudio: true },
    callbacks: { preBoot: (instance) => instance.registry.set({ pixelRatio, world, motion }) },
    scene: [PreloadScene, WorldScene],
  });

  const observer = new ResizeObserver(() => {
    if (!game.isBooted) return;
    const { width, height } = measure();
    if (width !== game.scale.width || height !== game.scale.height) game.scale.resize(width, height);
  });
  observer.observe(parent);

  return {
    setActive(active) {
      if (!game.isRunning) return;
      if (active) game.loop.wake();
      else game.loop.sleep();
    },
    destroy() {
      observer.disconnect();
      game.destroy(true);
    },
  };
}
