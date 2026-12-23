import * as Phaser from "phaser";
import { COLORS } from "./config/constants";
import { PreloadScene } from "./scenes/PreloadScene";
import { WorldScene } from "./scenes/WorldScene";

export function createGame(parent: HTMLElement): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: COLORS.background,
    scale: { mode: Phaser.Scale.RESIZE, width: "100%", height: "100%" },
    // Aucun son pour le moment : évite les avertissements d'autoplay.
    audio: { noAudio: true },
    scene: [PreloadScene, WorldScene],
  });
}
