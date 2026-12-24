import * as Phaser from "phaser";
import { gameEvents } from "../bridge/gameEvents";
import { CAMERA, COLORS, PLACEHOLDER_GRID_SIZE, TILE } from "../config/constants";
import { SCENE_KEYS } from "./sceneKeys";

/**
 * Scène de démonstration : une grille isométrique provisoire et une caméra.
 * Elle valide le rendu, l'animation et les entrées, sans mécanique de jeu.
 */
export class WorldScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.world);
  }

  create(): void {
    this.drawPlaceholderGrid();
    this.addPlaceholderMarker();
    this.setupCamera();
    gameEvents.emit("game:ready");
  }

  private drawPlaceholderGrid(): void {
    const graphics = this.add.graphics();
    graphics.lineStyle(1, COLORS.tileEdge, 0.6);

    for (let row = 0; row < PLACEHOLDER_GRID_SIZE; row++) {
      for (let column = 0; column < PLACEHOLDER_GRID_SIZE; column++) {
        const x = (column - row) * (TILE.width / 2);
        const y = (column + row + 1 - PLACEHOLDER_GRID_SIZE) * (TILE.height / 2);
        const corners = [
          new Phaser.Math.Vector2(x, y - TILE.height / 2),
          new Phaser.Math.Vector2(x + TILE.width / 2, y),
          new Phaser.Math.Vector2(x, y + TILE.height / 2),
          new Phaser.Math.Vector2(x - TILE.width / 2, y),
        ];
        graphics.fillStyle((row + column) % 2 === 0 ? COLORS.tileLight : COLORS.tileDark);
        graphics.fillPoints(corners, true);
        graphics.strokePoints(corners, true);
      }
    }
  }

  private addPlaceholderMarker(): void {
    const marker = this.add
      .polygon(0, -28, [0, -22, 16, 0, 0, 22, -16, 0], COLORS.accent)
      .setOrigin(0);

    this.tweens.add({
      targets: marker,
      y: marker.y - 12,
      duration: 1400,
      ease: "Sine.easeInOut",
      yoyo: true,
      repeat: -1,
    });
  }

  private setupCamera(): void {
    const camera = this.cameras.main;
    camera.centerOn(0, 0);

    const setZoom = (zoom: number) => {
      camera.setZoom(Phaser.Math.Clamp(zoom, CAMERA.minZoom, CAMERA.maxZoom));
      gameEvents.emit("camera:changed", { zoom: camera.zoom });
    };
    const zoomBy = (direction: number) => setZoom(camera.zoom + direction * CAMERA.zoomStep);

    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      // Ignore les glissements commencés sur l'interface HTML.
      if (!pointer.isDown || pointer.downElement !== this.game.canvas) return;
      camera.scrollX -= (pointer.x - pointer.prevPosition.x) / camera.zoom;
      camera.scrollY -= (pointer.y - pointer.prevPosition.y) / camera.zoom;
    });
    this.input.on(
      Phaser.Input.Events.POINTER_WHEEL,
      (_pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
        if (dy !== 0) zoomBy(-Math.sign(dy));
      },
    );

    // Garde le même point du monde au centre quand la fenêtre change de taille.
    const onResize = (
      gameSize: Phaser.Structs.Size,
      _baseSize: Phaser.Structs.Size,
      _displaySize: Phaser.Structs.Size,
      previousWidth: number,
      previousHeight: number,
    ) => {
      camera.scrollX -= (gameSize.width - previousWidth) / 2;
      camera.scrollY -= (gameSize.height - previousHeight) / 2;
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);

    const unsubscribers = [
      gameEvents.on("camera:zoom", ({ direction }) => zoomBy(direction)),
      gameEvents.on("camera:reset", () => {
        camera.centerOn(0, 0);
        setZoom(1);
      }),
    ];

    const cleanup = () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
    // À la destruction du jeu, Phaser émet DESTROY sans passer par SHUTDOWN.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup);

    setZoom(1);
  }
}
