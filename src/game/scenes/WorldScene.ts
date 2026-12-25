import * as Phaser from "phaser";
import type { CultureId, Landmark, Point, ProvinceId, Selection, Settlement, TileId, World } from "@/core/types";
import { createWorldIndex, type WorldIndex } from "@/core/world";
import { TILE_COUNT, centerOf, cornersOf, tileAt, tileId, tileIndex } from "@/core/world/hex";
import { isPass } from "@/core/world/tiles";
import { landmarkName, regionName } from "@/i18n/worldNames";
import { gameEvents } from "../bridge/gameEvents";
import { powerColor } from "../config/allegiance";
import { CAMERA, COLORS, DETAIL, DRAG_THRESHOLD } from "../config/constants";
import type { Anchor } from "../map/ArmyToken";
import { CameraController } from "../map/CameraController";
import { FogLayer } from "../map/FogLayer";
import type { LivePlan } from "../map/livePlan";
import { TravellerLayer } from "../map/TravellerLayer";
import { DepositLayer } from "../map/DepositLayer";
import { LANDMARK_REACH, paintLandmark } from "../map/landmarkArt";
import { layoutLabels } from "../map/labelLayout";
import { MapLabel, type LabelStyle } from "../map/MapLabel";
import { MapPainter } from "../map/MapPainter";
import type { MapPlan, RealmPlan } from "../map/mapPlan";
import { PlanOverlay } from "../map/PlanOverlay";
import { paintCapital, paintSettlement, paintSkiff, type CapitalLook } from "../map/settlementArt";
import { CAPITAL_TEXTURE, SettlementMarker } from "../map/SettlementMarker";
import { createTerritories, type Territories } from "../map/territories";
import { TileLayer } from "../map/TileLayer";
import { SCENE_KEYS } from "./sceneKeys";

const SKIFF_TEXTURE = "skiff";
const MAX_SKIFFS = 6;
/** Rayon de clic autour d'un lieu remarquable, en pixels CSS. */
const LANDMARK_TOUCH_RADIUS = 20;

const MAJOR_LANDMARKS = new Set<Landmark["kind"]>(["range", "canyon", "duneSea", "lake", "volcano", "mesa", "basin"]);
/** Ces lieux couvrent des provinces entières : seul leur nom est cliquable. */
const WIDE_LANDMARKS = new Set<Landmark["kind"]>(["range", "canyon", "duneSea", "mesa", "basin"]);
/** Place laissée au dessin au-dessus du nom, en unités du monde. */
const LABEL_BELOW: Partial<Record<Landmark["kind"], number>> = {
  volcano: 90, oasis: 20, spring: 10, reservoir: 24, ruins: 18, crystalField: 20, monolith: 16, site: 14, crater: 46,
};

/** Une ville plus proche que cela du nom de la province partagerait sa place avec l'armée, en unités du monde. */
const NEAR_TOWN = 190;
/** Écart entre la plaque d'une ville et l'enseigne d'une armée, en pixels CSS. */
const ARMY_GAP = 18;

interface LandmarkLabel {
  landmark: Landmark;
  label: MapLabel;
  /** Dessin du lieu, s'il n'est pas peint avec le sol. */
  art: Phaser.GameObjects.Image | null;
}

/** Coupe un long nom en deux lignes : « Highlands / of Ressim », « The Golden / Expanse ». */
const splitName = (name: string) =>
  name.includes(" of ") ? name.replace(" of ", "\nof ") : name.replace(/ (?=\S+$)/, "\n");

/**
 * Carte stratégique d'un monde généré : décor, territoires, villes, noms et caméra.
 * La scène lit le monde sans le modifier et ne contient aucune règle de jeu.
 */
export class WorldScene extends Phaser.Scene {
  private world!: World;
  private index!: WorldIndex;
  private view!: CameraController;
  private painter!: MapPainter;
  private tiles!: TileLayer;
  private overlay!: PlanOverlay;
  private deposits!: DepositLayer;
  /** Lieux que le joueur n'a pas encore découverts. */
  private hiddenLandmarks: ReadonlySet<string> = new Set();
  /** Noms des royaumes : ils suivent leur capitale et disparaissent avec eux. */
  private realmLabels = new Map<string, MapLabel>();
  private fog!: FogLayer;
  private travellers!: TravellerLayer;
  private live: LivePlan | null = null;
  private provinceLabels = new Map<MapLabel, ProvinceId>();
  private pixelRatio = 1;
  private labels: MapLabel[] = [];
  private regionLabels: ReadonlySet<MapLabel> = new Set();
  /** Les plans du terrain nomment les régions ; les plans politiques, les royaumes. */
  private showsRegions = false;
  private landmarkLabels: LandmarkLabel[] = [];
  /** Zoom pour lequel les noms ont été disposés. */
  private labelZoom = 0;
  private territories!: Territories;
  private provinceHighlight!: Phaser.GameObjects.Graphics;
  private markers: SettlementMarker[] = [];
  /** Dernier aspect dessiné de la capitale. */
  private capitalLook = "";
  private selection: Selection | null = null;
  private hoveredProvince: ProvinceId | null = null;
  private hoveredTile: TileId | null = null;

  constructor() {
    super(SCENE_KEYS.world);
  }

  create(): void {
    this.world = this.registry.get("world");
    this.index = createWorldIndex(this.world);
    const pixelRatio: number = this.registry.get("pixelRatio") ?? 1;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const { width, height } = this.world;

    this.territories = createTerritories(this.world);
    this.pixelRatio = pixelRatio;
    this.painter = new MapPainter(this.world, this.territories, pixelRatio);
    this.tiles = new TileLayer(this, this.painter, this.world, pixelRatio, reducedMotion, () => gameEvents.emit("game:ready"));
    this.provinceHighlight = this.add.graphics().setDepth(3);
    this.markers = this.createMarkers(pixelRatio);
    const { biome } = this.world.tiles;
    this.overlay = new PlanOverlay(this, {
      province: (id) => this.index.province(id)?.label,
      settlement: (id) => this.index.settlement(id)?.position,
      camp: (id) => this.campOf(id),
      passes: Array.from({ length: TILE_COUNT }, (_, tile) => tile).filter((tile) => this.world.provinces[this.world.tiles.province[tile]!] && isPass(biome, tile)).map(centerOf),
    }, pixelRatio);
    this.deposits = new DepositLayer(this, (id) => this.index.province(id)?.label, (tile) => this.index.settlementAt(tile) !== undefined);
    this.fog = new FogLayer(this, this.world, reducedMotion);
    this.travellers = new TravellerLayer(this, pixelRatio, reducedMotion);
    this.createLabels(pixelRatio);
    if (!reducedMotion) this.launchSkiffs();

    this.view = new CameraController(this, { width, height }, pixelRatio, reducedMotion, (zoom) => {
      this.applyZoom(zoom);
      gameEvents.emit("camera:changed", { zoom });
    });
    this.setupInput(pixelRatio);
    this.connectInterface();

    this.view.moveTo({ ...this.index.capital.position, zoom: CAMERA.initialZoom });
    // L'interface peut envoyer le plan avant la première tuile : la carte ne naît pas sans frontières.
    gameEvents.emit("game:started");
  }

  /** Reçoit l'état politique du moment : frontières, villes prises, armées et sièges. */
  private showPlan(plan: MapPlan): void {
    this.painter.setPlan(plan);
    this.tiles.refreshPlan();
    for (const marker of this.markers) marker.setColor(plan.flags[marker.settlement.provinceId] ?? "#cbbd9d");
    this.labels = this.labels.filter((label) => ![...this.realmLabels.values()].includes(label));
    this.realmLabels.forEach((label) => label.destroy());
    this.showsRegions = plan.mode === "terrain" || plan.mode === "resources" || plan.mode === "economic";
    // Une cité libre porte déjà le nom de son royaume sur sa plaque.
    const named = this.showsRegions ? [] : plan.realms.filter(({ status }) => status !== "independent");
    this.realmLabels = new Map(named.flatMap((realm) => {
      const position = this.heartOf(realm);
      return position ? [[realm.id, new MapLabel(this, { text: splitName(realm.name), style: "power", position, priority: 90, minZoom: 0, maxZoom: DETAIL.regionMax }, this.pixelRatio)] as const] : [];
    }));
    this.labels.push(...this.realmLabels.values());
    this.hiddenLandmarks = plan.hiddenLandmarks;
    this.overlay.show(plan, this.view.zoom);
    this.deposits.show(plan, this.view.zoom);
    this.labelZoom = 0;
    this.applyZoom(this.view.zoom);
  }

  /** Brouillard et voyageurs du jour. Les noms ne se redisposent que si une terre sort de l'ombre. */
  private showLive(plan: LivePlan): void {
    const before = this.live;
    this.live = plan;
    this.fog.show(plan.sight);
    this.travellers.show(plan.travellers, plan.places);
    const isSame = before !== null && before.hiddenTowns.size === plan.hiddenTowns.size && before.hiddenLands.size === plan.hiddenLands.size && before.sight.every((state, tile) => (state === "unknown") === (plan.sight[tile] === "unknown"));
    if (isSame) return;
    for (const marker of this.markers) marker.hidden = plan.hiddenTowns.has(marker.settlement.id);
    this.labelZoom = 0;
    this.applyZoom(this.view.zoom);
  }

  private isUnknownAt(point: Point): boolean {
    return this.live?.sight[tileAt(point.x, point.y)] === "unknown";
  }

  override update(): void {
    this.tiles.update(this.view.visibleArea, this.view.zoom);
  }

  /** Province où écrire le nom d'un royaume : la plus proche du milieu de ses terres, à l'écart de sa capitale si possible. */
  private heartOf({ lands, seat }: RealmPlan): Point | undefined {
    const places = lands.flatMap((id) => {
      const province = this.live?.hiddenLands.has(id) ? undefined : this.index.province(id);
      return province ? [{ id, label: province.label, area: province.area }] : [];
    });
    const total = places.reduce((sum, { area }) => sum + area, 0);
    const middle = { x: 0, y: 0 };
    for (const { label, area } of places) {
      middle.x += (label.x * area) / total;
      middle.y += (label.y * area) / total;
    }
    const cost = ({ id, label }: (typeof places)[number]) => Phaser.Math.Distance.BetweenPoints(label, middle) + (id === seat ? 700 : 0);
    return places.sort((a, b) => cost(a) - cost(b))[0]?.label;
  }

  /** Une armée se pose sous le nom de sa province, ou au pied de la ville quand elle en occupe le milieu. */
  private campOf(id: ProvinceId): Anchor | undefined {
    const position = this.index.province(id)?.label;
    if (!position) return undefined;
    const town = this.markers.find(({ settlement }) => settlement.provinceId === id && Phaser.Math.Distance.BetweenPoints(settlement.position, position) < NEAR_TOWN);
    return town ? { position: town.settlement.position, drop: (zoom) => Math.max(ARMY_GAP + 8, town.foot(zoom) + ARMY_GAP) } : { position, drop: null };
  }

  private addTexture(key: string, paint: () => HTMLCanvasElement): void {
    if (!this.textures.exists(key)) this.textures.addCanvas(key, paint());
  }

  private createMarkers(pixelRatio: number): SettlementMarker[] {
    const { settlements, powers } = this.world;
    // De loin, seuls les sièges des empires restent affichés : les cités libres viendront en approchant.
    const seats = new Set(powers.filter(({ kind }) => kind !== "local").map(({ capitalId }) => capitalId));
    const textureOf = ({ id, type, provinceId }: Settlement): string => {
      if (type === "capital") {
        this.addTexture(CAPITAL_TEXTURE, () => paintCapital({ level: 1, buildings: [] }));
        return CAPITAL_TEXTURE;
      }
      // Une ville garde l'architecture du peuple qui l'a bâtie, même conquise.
      const culture: CultureId = this.index.power(this.index.province(provinceId)?.ownership.powerId ?? null)?.culture ?? "sunthrone";
      const isSeat = seats.has(id);
      const key = `settlement-${isSeat ? "seat" : type}-${culture}`;
      this.addTexture(key, () => paintSettlement(type, culture, isSeat));
      return key;
    };
    return [...settlements]
      .sort((a, b) => a.position.y - b.position.y)
      .map((settlement) => {
        const ownership = this.index.province(settlement.provinceId)?.ownership;
        const color = powerColor(this.index.power(ownership?.powerId ?? null), ownership?.status ?? "neutral");
        return new SettlementMarker(this, settlement, textureOf(settlement), color, seats.has(settlement.id), pixelRatio);
      });
  }

  /** Redessine Memses quand un bâtiment est achevé ou que la ville s'étend. */
  private updateCapital(look: CapitalLook): void {
    const signature = [look.level, ...look.buildings.map(({ type, level }) => `${type}${level}`)].join();
    if (signature === this.capitalLook) return;
    this.capitalLook = signature;
        const canvas = paintCapital(look);
    const texture = this.textures.get(CAPITAL_TEXTURE);
    if (texture instanceof Phaser.Textures.CanvasTexture) {
      texture.context.resetTransform();
      texture.context.clearRect(0, 0, canvas.width, canvas.height);
      texture.draw(0, 0, canvas);
    }
  }

  private createLabels(pixelRatio: number): void {
    const add = (options: ConstructorParameters<typeof MapLabel>[1]) => {
      const label = new MapLabel(this, options, pixelRatio);
      this.labels.push(label);
      return label;
    };
    this.regionLabels = new Set(this.world.regions.map((region) =>
      add({ text: splitName(regionName(region)), style: "region", position: region.label, priority: 60, minZoom: 0, maxZoom: DETAIL.regionMax })));
    for (const { id, name, label, area } of this.world.provinces) {
      // La capitale porte le même nom que sa province : une seule plaque suffit.
      if (id === this.index.capital.provinceId && name === this.index.capital.name) continue;
      const added = add({ text: name, style: "province", position: label, priority: 40 + area / 20, minZoom: DETAIL.regionMax, maxZoom: Infinity });
      this.provinceLabels.set(added, id);
    }
    this.landmarkLabels = this.world.landmarks.map((landmark) => {
      const isMajor = MAJOR_LANDMARKS.has(landmark.kind);
      const isWater = landmark.kind === "lake" || landmark.kind === "spring" || landmark.kind === "oasis";
      const style: LabelStyle = isWater ? "water" : isMajor ? "major" : "minor";
      const label = add({
        text: landmarkName(landmark),
        style,
        position: landmark.position,
        priority: (isMajor ? 30 : 10) + landmark.radius / 100,
        minZoom: isMajor ? DETAIL.majorLandmark : DETAIL.minorLandmark,
        maxZoom: Infinity,
        below: LABEL_BELOW[landmark.kind],
      });
      const key = `landmark-${landmark.kind}`;
      const canvas = this.textures.exists(key) ? null : paintLandmark(landmark.kind);
      if (canvas) this.textures.addCanvas(key, canvas);
      const { x, y } = landmark.position;
      const art = this.textures.exists(key) ? this.add.image(x, y, key).setDisplaySize(LANDMARK_REACH * 2, LANDMARK_REACH * 2).setDepth(3.5) : null;
      return { landmark, label, art };
    });
  }

  private applyZoom(zoom: number): void {
    this.markers.forEach((marker) => marker.setZoom(zoom));
    this.labels.forEach((label) => label.setZoom(zoom));
    this.overlay.setZoom(zoom);
    this.deposits.setZoom(zoom);
    this.travellers.setZoom(zoom);
    for (const { landmark, art } of this.landmarkLabels) art?.setVisible(zoom >= DETAIL.majorLandmark && !this.isSecret(landmark));
    // Redisposer les noms à chaque image ferait clignoter la carte pendant un zoom.
    if (Math.abs(zoom / (this.labelZoom || 1e-6) - 1) < 0.03) return;
    this.labelZoom = zoom;
    this.drawProvinceHighlight();
    const secret = new Set(this.landmarkLabels.filter(({ landmark }) => this.isSecret(landmark)).map(({ label }) => label));
    for (const [label, id] of this.provinceLabels) if (this.live?.hiddenLands.has(id)) secret.add(label);
    const inRange = this.labels.filter((label) => {
      const isInRange = label.isInRange(zoom) && !secret.has(label) && (this.showsRegions || !this.regionLabels.has(label));
      if (!isInRange) label.hide();
      return isInRange;
    });
    const shownMarkers = this.markers.filter((marker) => {
      if (!marker.shown) marker.setLabelVisible(false);
      return marker.shown;
    });
    layoutLabels(
      [
        ...shownMarkers.map((marker) => ({
          boxes: [marker.labelBox(zoom)],
          priority: marker.settlement.type === "capital" ? 100 : marker.isSeat ? 80 : 50,
          // Memses garde toujours son nom : c'est le repère de toute la carte.
          place: (choice: number) => marker.setLabelVisible(choice !== -1 || marker.settlement.type === "capital"),
        })),
        ...inRange.map((label) => ({
          boxes: label.boxes(zoom),
          priority: label.priority,
          place: (choice: number) => label.place(choice, zoom),
        })),
      ],
      [...shownMarkers.filter((marker) => marker.isArtShown).map((marker) => marker.artBox(zoom)), ...this.overlay.obstacles(zoom), ...this.deposits.obstacles(zoom)],
    );
  }

  private isSecret(landmark: Landmark): boolean {
    return this.hiddenLandmarks.has(landmark.id) || this.isUnknownAt(landmark.position);
  }

  /** Glisseurs qui suivent les routes de caravanes les plus proches de la capitale. */
  private launchSkiffs(): void {
    this.addTexture(SKIFF_TEXTURE, paintSkiff);
    const home = this.index.capital.position;
    const remoteness = (route: readonly Point[]) =>
      Math.min(...route.map(({ x, y }) => Phaser.Math.Distance.Between(x, y, home.x, home.y)));
    const routes = [...this.world.roads]
      .filter((route) => route.length > 3)
      .sort((a, b) => remoteness(a) - remoteness(b))
      .slice(0, MAX_SKIFFS);
    routes.forEach((route) => {
      const spline = new Phaser.Curves.Spline(route.flatMap(({ x, y }) => [x, y]));
      const skiff = this.add.image(0, 0, SKIFF_TEXTURE).setScale(0.42).setDepth(4);
      let previousX = route[0]?.x ?? 0;
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: spline.getLength() * 70,
        ease: "Sine.easeInOut",
        yoyo: true,
        repeat: -1,
        onUpdate: (tween) => {
          const { x, y } = spline.getPoint(tween.getValue() ?? 0);
          if (Math.abs(x - previousX) > 0.02) skiff.setFlipX(x < previousX);
          skiff.setPosition(x, y - 8).setVisible(this.view.zoom >= DETAIL.majorLandmark);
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
      this.setTile(null);
      this.view.panBy(pointer.x - pointer.prevPosition.x, pointer.y - pointer.prevPosition.y);
    });

    this.input.on(Phaser.Input.Events.POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      const isClick = !dragging && pointer.downElement === canvas && pointer.leftButtonReleased();
      if (isClick || (!dragging && pointer.wasTouch && pointer.downElement === canvas)) {
        const link = this.travellers.pick(this.view.toWorld(pointer));
        if (link) gameEvents.emit("map:opened", { link });
        else gameEvents.emit("map:selected", { selection: this.choose(pointer) });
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
      this.setTile(null);
    });
    this.input.on(Phaser.Input.Events.GAME_OUT, () => {
      this.setHover(null);
      this.setTile(null);
    });

    this.input.on(
      Phaser.Input.Events.POINTER_WHEEL,
      (pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
        // Proportionnel au défilement : régulier à la molette comme au pavé tactile.
        const notches = Phaser.Math.Clamp(-dy / 100, -1, 1);
        this.view.zoomAt(pointer, this.view.zoom * CAMERA.zoomFactor ** notches);
      },
    );
  }

  /** Un second clic sur la même case passe de la case à sa province. */
  private choose(pointer: Point): Selection | null {
    const target = this.pick(pointer);
    if (target?.kind === "tile" && this.isUnknownAt(this.view.toWorld(pointer))) return target;
    if (target?.kind !== "tile" || this.selection?.kind !== "tile" || this.selection.id !== target.id) return target;
    const province = this.index.provinceOf(target);
    return province ? { kind: "province", id: province.id } : target;
  }

  /** La ville la plus proche du pointeur, sinon un gisement, un lieu, puis la case de près ou la province de loin. */
  private pick(pointer: Point): Selection | null {
    const world = this.view.toWorld(pointer);
    const camp = this.overlay.provinceOfArmy(world, this.view.zoom);
    if (camp) return { kind: "province", id: camp };
    let nearest: { id: string; distance: number } | null = null;
    for (const marker of this.markers) {
      const distance = marker.hitDistance(world, this.view.zoom);
      if (distance !== null && distance < (nearest?.distance ?? Infinity)) {
        nearest = { id: marker.settlement.id, distance };
      }
    }
    if (nearest) return { kind: "settlement", id: nearest.id };
    // Sous le brouillard, une case ne dit que sa place.
    if (this.isUnknownAt(world)) return { kind: "tile", id: tileId(tileAt(world.x, world.y)) };
    const deposit = this.deposits.pick(world, this.view.zoom);
    if (deposit) return "tile" in deposit ? { kind: "tile", id: deposit.tile } : { kind: "province", id: deposit.province };
    const landmark = this.pickLandmark(world);
    if (landmark) return { kind: "landmark", id: landmark.id };
    if (this.view.zoom >= DETAIL.tile) {
      const tile = this.index.tileAt(world.x, world.y);
      return tile && tile.biome !== "veil" ? { kind: "tile", id: tile.id } : null;
    }
    const province = this.index.provinceAt(world.x, world.y);
    return province ? { kind: "province", id: province.id } : null;
  }

  private pickLandmark(point: Point): Landmark | undefined {
    const { zoom } = this.view;
    return this.landmarkLabels.find(({ landmark, label }) => {
      if (!label.isInRange(zoom) || this.isSecret(landmark)) return false;
      if (label.contains(point, zoom)) return true;
      // De près, un lac se lit case par case.
      if (WIDE_LANDMARKS.has(landmark.kind) || (landmark.kind === "lake" && zoom >= DETAIL.tile)) return false;
      const reach = Math.max(LANDMARK_TOUCH_RADIUS / zoom, landmark.kind === "lake" ? landmark.radius * 0.8 : 0);
      return Phaser.Math.Distance.BetweenPoints(point, landmark.position) <= reach;
    })?.landmark;
  }

  private updateHover(pointer: Point): void {
    this.setHover(this.pick(pointer));
    const { x, y } = this.view.toWorld(pointer);
    const tile = this.view.zoom >= DETAIL.tile ? this.index.tileAt(x, y) : null;
    this.setTile(tile && (tile.biome !== "veil" || this.isUnknownAt({ x, y })) ? tile.id : null, pointer);
  }

  /** Souligne la case survolée et prévient l'interface, qui en donne le résumé. */
  private setTile(tile: TileId | null, pointer?: Point): void {
    if (tile === null ? this.hoveredTile !== null : pointer !== undefined) {
      gameEvents.emit("map:hovered", tile !== null && pointer ? { tile, x: pointer.x / this.pixelRatio, y: pointer.y / this.pixelRatio } : null);
    }
    if (tile === this.hoveredTile) return;
    this.hoveredTile = tile;
    this.drawProvinceHighlight();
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
    if (selection && selection.kind !== "province") {
      const position = this.positionOf(selection);
      if (position) this.view.reveal(position);
    }
  }

  private drawProvinceHighlight(): void {
    const { selection } = this;
    // Au-dessus du brouillard quand la case visée est encore cachée.
    const focused = selection?.kind === "tile" ? selection.id : this.hoveredTile;
    this.provinceHighlight.setDepth(focused && this.live?.sight[tileIndex(focused)] === "unknown" ? 5.6 : 3);
    const place = selection ? (this.index.provinceOf(selection)?.id ?? null) : null;
    const selected = place && this.live?.hiddenLands.has(place) ? null : place;
    this.provinceHighlight.clear();
    if (this.hoveredProvince && this.hoveredProvince !== selected) {
      this.outlineProvince(this.hoveredProvince, 0.08, 2, 0.75);
    }
    // Pour une ville ou un lieu, la province n'est que soulignée.
    if (selected) this.outlineProvince(selected, selection?.kind === "province" ? 0.13 : 0.04, selection?.kind === "tile" ? 2.2 : 3.5, selection?.kind === "tile" ? 0.7 : 1);
    const chosen = selection?.kind === "tile" ? selection.id : null;
    if (this.hoveredTile && this.hoveredTile !== chosen) this.outlineTile(this.hoveredTile, 0.1, 1.6);
    if (chosen) this.outlineTile(chosen, 0.2, 3.4);
  }

  private outlineTile(id: TileId, fill: number, width: number): void {
    const vectors = cornersOf(tileIndex(id)).map(({ x, y }) => new Phaser.Math.Vector2(x, y));
    const unit = 1 / this.view.zoom;
    this.provinceHighlight
      .fillStyle(COLORS.cream, fill)
      .fillPoints(vectors, true)
      .lineStyle((width + 2.4) * unit, COLORS.navy, 0.75)
      .strokePoints(vectors, true, true)
      .lineStyle(width * unit, COLORS.cream, 1)
      .strokePoints(vectors, true, true);
  }

  /** `width` est en pixels CSS : le contour garde la même épaisseur à tous les zooms. */
  private outlineProvince(id: ProvinceId, fill: number, width: number, alpha: number): void {
    const unit = 1 / this.view.zoom;
    for (const { points } of this.territories.provinces.get(id) ?? []) {
      const vectors = points.map(({ x, y }) => new Phaser.Math.Vector2(x, y));
      this.provinceHighlight
        .fillStyle(COLORS.goldBright, fill)
        .fillPoints(vectors, true)
        .lineStyle((width + 2.5) * unit, COLORS.navy, alpha * 0.55)
        .strokePoints(vectors, true)
        .lineStyle(width * unit, COLORS.goldBright, alpha)
        .strokePoints(vectors, true);
    }
  }

  private positionOf({ kind, id }: Selection): Point | undefined {
    if (kind === "province") return this.index.province(id)?.label;
    if (kind === "tile") return this.index.tile(id)?.center;
    return (kind === "settlement" ? this.index.settlement(id) : this.index.landmark(id))?.position;
  }

  private focusOn(selection: Selection): void {
    const target = this.positionOf(selection);
    if (!target) return;
    this.view.focusOn(target, Math.max(this.view.zoom, CAMERA.focusZoom), 800);
  }

  private connectInterface(): void {
    const onResize = () => this.view.refresh();
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    const unsubscribers = [
      gameEvents.on("camera:zoom", ({ direction }) => this.view.zoomStep(direction)),
      gameEvents.on("camera:reset", () =>
        this.view.glideTo({ ...this.index.capital.position, zoom: CAMERA.initialZoom }),
      ),
      gameEvents.on("selection:changed", ({ selection }) => this.showSelection(selection)),
      gameEvents.on("map:inset", ({ right }) => this.view.setInset(right)),
      gameEvents.on("plan:changed", ({ plan }) => this.showPlan(plan)),
      gameEvents.on("live:changed", ({ plan }) => this.showLive(plan)),
      gameEvents.on("capital:changed", (look) => this.updateCapital(look)),
      gameEvents.on("map:focus", ({ selection }) => this.focusOn(selection)),
    ];

    const cleanup = () => {
      this.tiles.destroy();
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
    // À la destruction du jeu, Phaser émet DESTROY sans passer par SHUTDOWN.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup);
  }
}
