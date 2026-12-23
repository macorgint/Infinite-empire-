import * as Phaser from "phaser";
import { IMAGE_ASSETS } from "../assets/manifest";
import { SCENE_KEYS } from "./sceneKeys";

/** Charge les assets déclarés dans le manifeste, puis lance le monde. */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.preload);
  }

  preload(): void {
    this.load.setPath("/assets/");
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      console.error(`Asset introuvable : ${file.key} (${file.src})`);
    });
    for (const asset of IMAGE_ASSETS) {
      this.load.image(asset.key, asset.path);
    }
  }

  create(): void {
    this.scene.start(SCENE_KEYS.world);
  }
}
