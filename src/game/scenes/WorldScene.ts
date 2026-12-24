import * as Phaser from "phaser";
import type { Point, ProvinceId, Selection, SettlementType } from "@/core/types";
import { PROVINCES, SETTLEMENTS, findProvince, findSettlement } from "@/data/mock/world";
import { gameEvents } from "../bridge/gameEvents";
import { CAMERA, COLORS, DRAG_THRESHOLD, WORLD } from "../config/constants";
import { CameraController } from "../map/CameraController";
import { BOAT_ROUTES } from "../map/geography";
import { paintMap } from "../map/paintMap";
import { paintBoat, paintSettlement } from "../map/settlementArt";
import { SettlementMarker, settlementTexture } from "../map/SettlementMarker";
import { createTerrain } from "../map/terrain";
import { createTerritories, type Territories } from "../map/territories";
import { SCENE_KEYS } from "./sceneKeys";

const TEXTURES = { map: "world-map", boat: "boat" } as const;
const CAPITAL = SETTLEMENTS.find((settlement) => settlement.type === "capital");
const HOME: Point = CAPITAL?.position ?? { x: 0, y: 0 };

/**
 * Carte du monde provisoire : décor fixe, villes, provinces et caméra.
 * La scène signale les choix du joueur mais ne contient aucune règle de jeu.
 */
export class WorldScene extends Phaser.Scene {
  private view!: CameraController;
  private territories!: Territories;
  private provinceHighlight!: Phaser.GameObjects.Graphics;
  private markers: SettlementMarker[] = [];
  private selection: Selection | null = null;
  private hoveredProvince: ProvinceId | null = null;

  constructor() {
    super(SCENE_KEYS.world);
  }

  create(): void {
    const pixelRatio: number = this.registry.get("pixelRatio") ?? 1;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.drawMap();
    this.provinceHighlight = this.add.graphics();
    this.markers = this.createMarkers(pixelRatio);
    if (!reducedMotion) this.launchBoats();

    this.view = new CameraController(this, pixelRatio, reducedMotion, (zoom) => {
      this.markers.forEach((marker) => marker.setZoom(zoom));
      gameEvents.emit("camera:changed", { zoom });
    });
    this.setupInput(pixelRatio);
    this.connectInterface();

    this.view.moveTo({ ...HOME, zoom: CAMERA.initialZoom });
    gameEvents.emit("game:ready");
  }

  private drawMap(): void {
    const terrain = createTerrain();
    this.territories = createTerritories(PROVINCES, terrain);
    const canvas = paintMap({
      terrain,
      territories: this.territories,
      provinces: PROVINCES,
      settlements: SETTLEMENTS,
    });
    this.addTexture(TEXTURES.map, () => canvas);
    this.add
      .image(0, 0, TEXTURES.map)
      .setOrigin(0)
      .setDisplaySize(WORLD.width, WORLD.height);
  }

  private addTexture(key: string, paint: () => HTMLCanvasElement): void {
    if (!this.textures.exists(key)) this.textures.addCanvas(key, paint());
  }

  private createMarkers(pixelRatio: number): SettlementMarker[] {
    const types = new Set<SettlementType>(SETTLEMENTS.map((settlement) => settlement.type));
    types.forEach((type) => this.addTexture(settlementTexture(type), () => paintSettlement(type)));
    return [...SETTLEMENTS]
      .sort((a, b) => a.position.y - b.position.y)
      .map((settlement) => {
        const status = findProvince(settlement.provinceId)?.ownership.status ?? "imperial";
        return new SettlementMarker(this, settlement, status, pixelRatio);
      });
  }

  /** Petites voiles qui parcourent le fleuve et la côte. */
  private launchBoats(): void {
    this.addTexture(TEXTURES.boat, paintBoat);
    BOAT_ROUTES.forEach((route, index) => {
      const spline = new Phaser.Curves.Spline(route.flatMap(({ x, y }) => [x, y]));
      const boat = this.add.image(0, 0, TEXTURES.boat).setScale(0.36);
      let previousX = route[0]?.x ?? 0;
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 75_000 + index * 20_000,
        ease: "Sine.easeInOut",
        yoyo: true,
        repeat: -1,
        onUpdate: (tween) => {
          const { x, y } = spline.getPoint(tween.getValue() ?? 0);
          if (Math.abs(x - previousX) > 0.02) boat.setFlipX(x < previousX);
          boat.setPosition(x, y - 8);
          previousX = x;
        },
      });
    });
  }

  private setupInput(pixelRatio: number): void {
    const threshold = DRAG_THRESHOLD * pixelRatio;
    const canvas = this.game.canvas;
    let dragging = false;
    let pinchDistance = 0;
    // Le second pointeur tactile sert à pincer pour zoomer.
    this.input.addPointer(1);

    // Ignore les gestes commencés sur l'interface HTML.
    const isActive = (pointer: Phaser.Input.Pointer) =>
      pointer.isDown && pointer.downElement === canvas;

    this.input.on(Phaser.Input.Events.POINTER_DOWN, () => {
      const { pointer1, pointer2 } = this.input;
      if (isActive(pointer1) && isActive(pointer2)) {
        dragging = true;
        pinchDistance = Phaser.Math.Distance.BetweenPoints(pointer1, pointer2);
      } else {
        dragging = false;
        pinchDistance = 0;
      }
    });

    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      const { pointer1, pointer2 } = this.input;
      if (pinchDistance > 0 && isActive(pointer1) && isActive(pointer2)) {
        const distance = Phaser.Math.Distance.BetweenPoints(pointer1, pointer2);
        const middle = { x: (pointer1.x + pointer2.x) / 2, y: (pointer1.y + pointer2.y) / 2 };
        this.view.zoomAt(middle, (this.view.zoom * distance) / pinchDistance);
        pinchDistance = distance;
        return;
      }
      if (!isActive(pointer)) {
        if (!pointer.wasTouch) this.updateHover(pointer);
        return;
      }
      if (!dragging && pointer.getDistance() < threshold) return;
      dragging = true;
      this.input.setDefaultCursor("grabbing");
      this.view.panBy(pointer.x - pointer.prevPosition.x, pointer.y - pointer.prevPosition.y);
    });

    this.input.on(Phaser.Input.Events.POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      const isClick = !dragging && pointer.downElement === canvas && pointer.leftButtonReleased();
      if (isClick || (!dragging && pointer.wasTouch && pointer.downElement === canvas)) {
        gameEvents.emit("map:selected", { selection: this.pick(pointer) });
      }
      const { pointer1, pointer2 } = this.input;
      pinchDistance = 0;
      if (!isActive(pointer1) && !isActive(pointer2)) dragging = false;
      if (!pointer.wasTouch) this.updateHover(pointer);
    });
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, () => {
      dragging = false;
      pinchDistance = 0;
      this.setHover(null);
    });
    this.input.on(Phaser.Input.Events.GAME_OUT, () => this.setHover(null));

    this.input.on(
      Phaser.Input.Events.POINTER_WHEEL,
      (pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
        // Proportionnel au défilement : régulier à la molette comme au pavé tactile.
        const notches = Phaser.Math.Clamp(-dy / 100, -1, 1);
        this.view.zoomAt(pointer, this.view.zoom * CAMERA.zoomFactor ** notches);
      },
    );
  }

  /** La ville la plus proche du pointeur, sinon la province, sinon rien (mer). */
  private pick(pointer: Point): Selection | null {
    const world = this.view.toWorld(pointer);
    let nearest: { id: string; distance: number } | null = null;
    for (const marker of this.markers) {
      const distance = marker.hitDistance(world, this.view.zoom);
      if (distance !== null && distance < (nearest?.distance ?? Infinity)) {
        nearest = { id: marker.settlement.id, distance };
      }
    }
    if (nearest) return { kind: "settlement", id: nearest.id };
    const provinceId = this.territories.provinceAt(world.x, world.y);
    return provinceId ? { kind: "province", id: provinceId } : null;
  }

  private updateHover(pointer: Point): void {
    this.setHover(this.pick(pointer));
  }

  private setHover(target: Selection | null): void {
    this.input.setDefaultCursor(target ? "pointer" : "grab");
    this.markers.forEach((marker) =>
      marker.setState({ hovered: target?.kind === "settlement" && target.id === marker.settlement.id }),
    );
    const province = target?.kind === "province" ? target.id : null;
    if (province === this.hoveredProvince) return;
    this.hoveredProvince = province;
    this.drawProvinceHighlight();
  }

  private showSelection(selection: Selection | null): void {
    this.selection = selection;
    this.markers.forEach((marker) =>
      marker.setState({
        selected: selection?.kind === "settlement" && selection.id === marker.settlement.id,
      }),
    );
    this.drawProvinceHighlight();
    if (selection?.kind === "settlement") {
      const settlement = findSettlement(selection.id);
      if (settlement) this.view.reveal(settlement.position);
    }
  }

  private drawProvinceHighlight(): void {
    const selected = this.selection?.kind === "province" ? this.selection.id : null;
    this.provinceHighlight.clear();
    if (this.hoveredProvince && this.hoveredProvince !== selected) {
      this.outlineProvince(this.hoveredProvince, 0.08, 2.5, 0.75);
    }
    if (selected) this.outlineProvince(selected, 0.28, 6, 1);
  }

  private outlineProvince(id: ProvinceId, fill: number, width: number, alpha: number): void {
    const points = this.territories.outlines.get(id) ?? [];
    for (const outline of points) {
      const vectors = outline.map(({ x, y }) => new Phaser.Math.Vector2(x, y));
      this.provinceHighlight
        .fillStyle(COLORS.goldBright, fill)
        .fillPoints(vectors, true)
        .lineStyle(width + 3, COLORS.navy, alpha * 0.55)
        .strokePoints(vectors, true)
        .lineStyle(width, COLORS.goldBright, alpha)
        .strokePoints(vectors, true);
    }
  }

  private focusOn({ kind, id }: Selection): void {
    const target = kind === "settlement" ? findSettlement(id)?.position : findProvince(id)?.label;
    if (!target) return;
    this.view.focusOn(target, Math.max(this.view.zoom, CAMERA.focusZoom), 800);
  }

  private connectInterface(): void {
    const onResize = () => this.view.refresh();
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    const unsubscribers = [
      gameEvents.on("camera:zoom", ({ direction }) => this.view.zoomStep(direction)),
      gameEvents.on("camera:reset", () =>
        this.view.glideTo({ ...HOME, zoom: CAMERA.initialZoom }),
      ),
      gameEvents.on("selection:changed", ({ selection }) => this.showSelection(selection)),
      gameEvents.on("map:inset", ({ right }) => this.view.setInset(right)),
      gameEvents.on("map:focus", ({ selection }) => this.focusOn(selection)),
    ];

    const cleanup = () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
    // À la destruction du jeu, Phaser émet DESTROY sans passer par SHUTDOWN.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup);
  }
}
