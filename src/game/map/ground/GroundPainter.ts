import { BIOME, BIOMES } from "@/core/world/biomes";
import { COLUMNS, HEX_RADIUS, HEX_STEP, HEX_WIDTH, ROWS, neighborOf, xOf, yOf } from "@/core/world/hex";
import { HALF_WIDTH, hashTile, prepareFields, type GroundFields, type GroundSource, type Spine } from "./fields";
import { fractal, noise, ridges, visibility } from "./noise";
import { BIOME_COLORS } from "./palette";

export interface GroundArea {
  /** Coin haut gauche, en unités du monde. */
  x: number;
  y: number;
  /** Unités du monde par pixel. */
  step: number;
  width: number;
  height: number;
}

/** Demi-largeur du fondu entre deux cases, en unités du monde. */
const BLEND = 15;
/** Débordement irrégulier des limites, pour que le fondu ne suive pas une règle. */
const WARP = 11;
/** Portée des ombres portées. */
const SHADOW = 46;
const SHADOW_STEPS = 7;

const NORMAL_X = [1, 0.5, -0.5, -1, -0.5, 0.5];
const NORMAL_Y = [0, -Math.sqrt(3) / 2, -Math.sqrt(3) / 2, 0, Math.sqrt(3) / 2, Math.sqrt(3) / 2];
const COLOR = BIOMES.map((biome) => BIOME_COLORS[biome]);
const { veil: VEIL, sea: SEA, lake: LAKE, deepDesert, dunes: DUNES, rocky, highlands: MESA, mountains, volcanic, oasis, fertile, salt, canyon, basin, coast, crystal, steppe } = BIOME;

const clamp01 = (value: number) => (value < 0 ? 0 : value > 1 ? 1 : value);
const ease = (from: number, to: number, value: number) => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/**
 * Peint le sol pixel par pixel. Chaque case a son milieu, ses couleurs et son relief ; les limites
 * se fondent sur une bande étroite et irrégulière. Le relief est d'abord posé comme une carte de
 * hauteurs, puis éclairé depuis le nord-ouest : l'image reste nette à toutes les échelles.
 */
export class GroundPainter {
  private readonly fields: GroundFields;
  private readonly offset: number;

  // Résultat du dernier point calculé.
  private red = 0;
  private green = 0;
  private blue = 0;
  private height = 0;
  /** Part de lumière qui ne dépend pas du relief : l'eau et la lave ne prennent pas d'ombre. */
  private glow = 0;

  constructor(private readonly source: GroundSource) {
    this.fields = prepareFields(source);
    this.offset = source.offset;
  }

  paint({ x: left, y: top, step, width, height }: GroundArea): Uint8ClampedArray<ArrayBuffer> {
    // Une marge au nord-ouest garde les reliefs qui jettent leur ombre dans la tuile.
    const pad = Math.min(200, Math.ceil(SHADOW / step) + 1);
    const columns = width + pad + 1;
    const rows = height + pad + 1;
    const heights = new Float32Array(columns * rows);
    const colors = new Float32Array(width * height * 4);
    for (let row = 0; row < rows; row++) {
      const y = top + (row - pad + 0.5) * step;
      for (let column = 0; column < columns; column++) {
        this.sample(left + (column - pad + 0.5) * step, y, step);
        heights[row * columns + column] = this.height;
        const px = column - pad;
        const py = row - pad;
        if (px < 0 || py < 0 || px >= width || py >= height) continue;
        const at = (py * width + px) * 4;
        colors[at] = this.red;
        colors[at + 1] = this.green;
        colors[at + 2] = this.blue;
        colors[at + 3] = this.glow;
      }
    }

    const pixels = new Uint8ClampedArray(width * height * 4);
    const marches = Array.from({ length: SHADOW_STEPS }, (_, index) => Math.max(1, Math.round((SHADOW * ((index + 1) / SHADOW_STEPS) ** 1.4) / step)))
      .filter((distance, index, all) => distance <= pad && all.indexOf(distance) === index);
    for (let py = 0; py < height; py++) {
      for (let px = 0; px < width; px++) {
        const cell = (py + pad) * columns + px + pad;
        const here = heights[cell]!;
        const slopeX = (heights[cell + 1]! - heights[cell - 1]!) / (2 * step);
        const slopeY = (heights[cell + columns]! - heights[cell - columns]!) / (2 * step);
        const facing = (slopeX * 0.9 + slopeY) * 0.62;
        const lit = facing > 0 ? facing / (1 + facing * 0.9) : facing / (1 - facing * 0.55);
        let shade = 0;
        for (const distance of marches) {
          const above = heights[cell - distance * columns - distance]! - here;
          const rise = distance * step * 0.86;
          if (above > rise) shade = Math.max(shade, Math.min(1, (above - rise) / (5 + rise * 0.3)));
        }
        const at = (py * width + px) * 4;
        const matte = 1 - colors[at + 3]!;
        const light = (lit * (lit > 0 ? 0.62 : 0.78) - shade * 0.3) * matte;
        // Une ombre tire vers le violet et une lumière vers l'or : le relief garde la couleur du désert.
        const dark = light < 0 ? Math.min(0.66, -light) : 0;
        const bright = light > 0 ? light : 0;
        pixels[at] = colors[at]! * (1 - dark) + 34 * dark + (255 - colors[at]!) * bright * 0.86;
        pixels[at + 1] = colors[at + 1]! * (1 - dark) + 18 * dark + (242 - colors[at + 1]!) * bright * 0.8;
        pixels[at + 2] = colors[at + 2]! * (1 - dark) + 44 * dark + (204 - colors[at + 2]!) * bright * 0.62;
        pixels[at + 3] = 255;
      }
    }
    return pixels;
  }

  /** Couleur et hauteur d'un point du monde. */
  private sample(x: number, y: number, step: number): void {
    const { offset, fields, source } = this;
    const { biome } = source;
    const ox = x + offset;
    const oy = y - offset;
    const warpX = x + fractal(ox, oy, 74, 3, 3, step) * WARP * 1.7;
    const warpY = y + fractal(ox, oy, 74, 3, 23, step) * WARP * 1.7;

    // Case sous le point, et les deux champs qui varient sans à-coup d'un centre à l'autre.
    const r = (warpY - 48) / HEX_STEP;
    const q = warpX / HEX_WIDTH - 0.5 - r / 2;
    const s = -q - r;
    let cq = Math.round(q);
    let cr = Math.round(r);
    const cs = Math.round(s);
    const eq = Math.abs(cq - q);
    const er = Math.abs(cr - r);
    const es = Math.abs(cs - s);
    if (eq > er && eq > es) cq = -cr - cs;
    else if (er > es) cr = -cq - cs;
    const own = nearestTile(cq, cr);

    const dx = warpX - xOf(own);
    const dy = warpY - yOf(own);
    let total = 1;
    let count = 1;
    const tiles = SCRATCH_TILES;
    const weights = SCRATCH_WEIGHTS;
    tiles[0] = own;
    weights[0] = 1;
    for (let direction = 0; direction < 6; direction++) {
      const gap = HALF_WIDTH - dx * NORMAL_X[direction]! - dy * NORMAL_Y[direction]!;
      if (gap >= BLEND) continue;
      const other = neighborOf(own, direction);
      if (other === -1) continue;
      const share = 0.5 * (1 - Math.max(0, gap) / BLEND);
      const weight = share / (1 - share);
      tiles[count] = other;
      weights[count++] = weight;
      total += weight;
    }

    let wet = 0;
    let stormy = 0;
    let mesa = 0;
    let red = 0;
    let green = 0;
    let blue = 0;
    let height = 0;
    let ground = 0;
    for (let index = 0; index < count; index++) {
      const tile = tiles[index]!;
      const type = biome[tile]!;
      const weight = weights[index]! / total;
      if (type === SEA || type === LAKE) {
        wet += weight;
        continue;
      }
      if (type === VEIL) {
        stormy += weight;
        continue;
      }
      if (type === MESA) mesa += weight;
      this.ground(type, tile, x, y, step);
      red += this.red * weight;
      green += this.green * weight;
      blue += this.blue * weight;
      height += this.height * weight;
      ground += weight;
    }
    this.glow = 0;
    if (ground > 0) {
      red /= ground;
      green /= ground;
      blue /= ground;
      height /= ground;
      // Teinte de région et altitude : de grandes nuances lentes, jamais un voile gris.
      const high = this.blend(fields.elevation, q, r) - 0.4;
      red += this.blend(fields.tint[0], q, r) + high * 20;
      green += this.blend(fields.tint[1], q, r) + high * 16;
      blue += this.blend(fields.tint[2], q, r) + high * 16;
      if (mesa > 0) {
        // Le plateau s'arrête net, sur une falaise aux strates claires et sombres.
        const rise = mesa / ground;
        const cliff = ease(0.34, 0.6, rise);
        height += cliff * 30;
        const face = clamp01(1 - Math.abs(rise - 0.47) / 0.15);
        const band = Math.sin(cliff * 15 + noise(ox / 30, oy / 30, 60) * 2) * 13 * visibility(9, step);
        red += (152 + band - red) * face * 0.7;
        green += (88 + band - green) * face * 0.7;
        blue += (60 + band - blue) * face * 0.7;
      }
      this.red = red;
      this.green = green;
      this.blue = blue;
      this.height = height;
      this.structures(own, x, y, step);
      ({ red, green, blue, height } = this);
    }

    if (wet > 0) {
      // Le rivage suit la mi-distance entre l'eau et la terre, avec un liseré de sable mouillé.
      const shore = wet + stormy * 0.5;
      const depth = this.blend(fields.offshore, q, r);
      const soft = Math.max(0.03, step * 0.02);
      const water = ease(0.5 - soft, 0.5 + soft, shore);
      const damp = ease(0.34, 0.5, shore) * (1 - water);
      red += (168 - red) * damp * 0.5;
      green += (146 - green) * damp * 0.45;
      blue += (108 - blue) * damp * 0.4;
      height = height * (1 - water) - water * 5;
      if (water > 0) {
        this.water(x, y, shore, depth, biome[own] === LAKE || (biome[own] !== SEA && this.nearLake(count)), step);
        red += (this.red - red) * water;
        green += (this.green - green) * water;
        blue += (this.blue - blue) * water;
        this.glow = water * 0.92;
      }
    }
    if (stormy > 0) {
      const depth = this.blend(fields.offshore, q, r);
      const wisps = fractal(ox, oy, 60, 4, 41, step) * 0.5;
      const cover = stormy >= 0.999 ? 1 : ease(0.12, 0.8, stormy + wisps);
      this.storm(x, y, depth, step);
      red += (this.red - red) * cover;
      green += (this.green - green) * cover;
      blue += (this.blue - blue) * cover;
      height *= 1 - cover;
      this.glow = Math.max(this.glow, cover);
    }
    this.red = red;
    this.green = green;
    this.blue = blue;
    this.height = height;
  }

  private nearLake(count: number): boolean {
    for (let index = 1; index < count; index++) if (this.source.biome[SCRATCH_TILES[index]!] === LAKE) return true;
    return false;
  }

  /** Interpolation linéaire entre les trois centres de cases qui entourent un point. */
  private blend(values: Float32Array, q: number, r: number): number {
    const fq = Math.floor(q);
    const fr = Math.floor(r);
    const u = q - fq;
    const v = r - fr;
    const at = (column: number, row: number) => values[nearestTile(column, row)]!;
    const shared = at(fq + 1, fr) * (u + v < 1 ? u : 1 - v) + at(fq, fr + 1) * (u + v < 1 ? v : 1 - u);
    return shared + (u + v < 1 ? at(fq, fr) * (1 - u - v) : at(fq + 1, fr + 1) * (u + v - 1));
  }

  private paintWith(color: readonly number[], light: number): void {
    this.red = color[0]! + light;
    this.green = color[1]! + light * 0.94;
    this.blue = color[2]! + light * 0.8;
  }

  private mix(red: number, green: number, blue: number, share: number): void {
    this.red += (red - this.red) * share;
    this.green += (green - this.green) * share;
    this.blue += (blue - this.blue) * share;
  }

  /** Sol propre à chaque milieu : un motif reconnaissable, sans grain inutile. */
  private ground(type: number, tile: number, x: number, y: number, step: number): void {
    const ox = x + this.offset;
    const oy = y - this.offset;
    const broad = fractal(ox, oy, 210, 2, 7, step);
    this.paintWith(COLOR[type]!, broad * 15 + (hashTile(tile, 7) - 0.5) * 7);
    this.height = 0;
    switch (type) {
      case DUNES:
        this.dunes(ox, oy, step, 1);
        return;
      case deepDesert: {
        this.height = noise(ox / 90, oy / 66, 11) * 10;
        this.dunes(ox, oy, step, 0.3);
        this.grain(ox, oy, 5, 4, step);
        return;
      }
      case coast:
        this.height = noise(ox / 60, oy / 60, 12) * 3 + noise(ox / 13, oy / 13, 13) * 1.2 * visibility(13, step);
        return;
      case rocky: {
        // Un sol de pierraille, percé de dalles plates.
        const swell = fractal(ox, oy, 62, 2, 15, step);
        const slab = ease(0.2, 0.27, fractal(ox, oy, 40, 2, 17, step));
        this.height = swell * 9 + slab * 5;
        this.mix(178, 130, 94, slab * 0.55);
        this.mix(218, 180, 134, ease(0.05, 0.35, -swell) * 0.45);
        this.grain(ox, oy, 7, 9, step);
        return;
      }
      case MESA: {
        const shelf = noise(ox / 104, oy / 104, 18) + noise(ox / 36, oy / 36, 19) * 0.16;
        const second = ease(0.13, 0.24, shelf);
        this.height = second * 13 + noise(ox / 26, oy / 26, 20) * 2.4;
        this.mix(218, 158, 110, second * 0.6);
        // Strates affleurantes, parallèles au bord de la marche.
        const strata = Math.sin(shelf * 46) * visibility(12, step);
        this.paintLight(strata * 4);
        this.grain(ox, oy, 6, 6, step);
        return;
      }
      case mountains: {
        const scree = fractal(ox, oy, 30, 3, 21, step);
        this.height = scree * 5;
        this.paintLight(scree * 12);
        return;
      }
      case volcanic: {
        // Dalles de basalte séparées de fissures ; quelques-unes rougeoient encore.
        const swell = fractal(ox, oy, 80, 3, 24, step);
        const crack = this.cells(ox + swell * 26, oy - swell * 26, 38) * visibility(12, step);
        this.height = swell * 15 - crack * 3.5;
        this.mix(104, 92, 94, ease(0.02, 0.32, swell) * 0.55);
        this.mix(42, 34, 42, crack * 0.8);
        const heat = ease(0.2, 0.42, noise(ox / 96, oy / 96, 26)) * crack;
        this.mix(230, 92, 42, heat * 0.9);
        this.glow = 0;
        this.grain(ox, oy, 6, 6, step);
        return;
      }
      case fertile: {
        const meadow = fractal(ox, oy, 70, 3, 28, step);
        this.mix(106, 144, 68, ease(0.02, 0.1, meadow) * 0.6);
        this.mix(84, 124, 60, ease(0.17, 0.24, meadow) * 0.55);
        this.mix(198, 188, 108, ease(0.12, 0.2, -meadow) * 0.65);
        this.height = meadow * 6;
        this.grain(ox, oy, 5, 11, step);
        return;
      }
      case oasis: {
        const meadow = fractal(ox, oy, 40, 3, 31, step);
        this.mix(78, 136, 70, ease(0, 0.09, meadow) * 0.6);
        const away = Math.hypot(x - xOf(tile), y - yOf(tile)) + noise(ox / 24, oy / 24, 32) * 16;
        this.mix(236, 200, 128, ease(38, 46, away) * 0.9);
        this.height = meadow * 4;
        this.grain(ox, oy, 5, 10, step);
        return;
      }
      case steppe: {
        const grass = fractal(ox, oy, 58, 3, 34, step);
        this.mix(166, 162, 86, ease(0.06, 0.13, grass) * 0.6);
        this.mix(138, 146, 76, ease(0.2, 0.27, grass) * 0.5);
        this.mix(226, 192, 128, ease(0.08, 0.17, -grass) * 0.6);
        this.height = grass * 6;
        this.grain(ox, oy, 6, 11, step);
        return;
      }
      case salt: {
        const pan = fractal(ox, oy, 90, 2, 37, step);
        this.mix(214, 206, 204, ease(0.1, 0.4, pan) * 0.55);
        const crack = this.cells(ox, oy, 23) * visibility(9, step);
        this.mix(196, 172, 150, crack * 0.75);
        this.height = -crack * 1.6;
        return;
      }
      case crystal: {
        const plate = fractal(ox, oy, 46, 2, 43, step);
        this.mix(122, 150, 166, ease(0.02, 0.3, plate) * 0.6);
        const vein = this.cells(ox, oy, 34) * visibility(11, step);
        this.mix(152, 240, 232, vein * 0.8);
        this.height = plate * 11;
        return;
      }
      case basin: {
        // Anciens rivages : des lignes de niveau pâles et sombres.
        const level = fractal(ox, oy, 130, 2, 46, step) * 9 + (this.source.elevation[tile] ?? 0) * 0.05;
        const wave = Math.sin(level * Math.PI * 2);
        this.paintLight(wave * 9 * visibility(16, step));
        this.height = wave * 1.4 * visibility(16, step);
        return;
      }
      case canyon: {
        const strata = Math.sin((y * 0.9 + noise(ox / 44, oy / 44, 48) * 34) / 4.4) * visibility(14, step);
        this.paintLight(strata * 7);
        this.height = 20 + noise(ox / 34, oy / 34, 49) * 6;
        this.mix(214, 140, 96, 0.35);
        return;
      }
    }
  }

  /** Grain fin et net, qui n'apparaît qu'assez près pour être lu. */
  private grain(ox: number, oy: number, size: number, strength: number, step: number): void {
    const shown = visibility(size, step);
    if (shown === 0) return;
    const value = noise(ox / size, oy / size, 66);
    this.paintLight((value > 0.22 ? 1 : value < -0.3 ? -0.8 : 0) * strength * shown);
  }

  private paintLight(light: number): void {
    this.red += light;
    this.green += light * 0.95;
    this.blue += light * 0.85;
  }

  /** Dunes en croissant, couchées en travers du vent : pente douce au vent, arête vive, versant à l'ombre. */
  private dunes(ox: number, oy: number, step: number, strength: number): void {
    const { wind } = this.source;
    const along = ox * wind.x + oy * wind.y;
    const across = oy * wind.x - ox * wind.y;
    const bend = noise(across / 54, along / 120, 51) * 26 + noise(across / 150, along / 90, 52) * 40;
    const length = 30;
    const shown = visibility(length, step);
    if (shown === 0) return;
    const phase = (along + bend) / length;
    const t = phase - Math.floor(phase);
    const profile = t < 0.72 ? t / 0.72 : 1 - (t - 0.72) / 0.28;
    // Les crêtes s'interrompent : une mer de dunes, pas un champ labouré.
    const size = ease(-0.45, 0.35, noise(across / 62, Math.floor(phase) * 1.7, 53));
    this.height += profile * profile * (3 - 2 * profile) * 8.5 * size * strength * shown;
    this.paintLight((profile - 0.45) * 13 * size * strength * shown);
  }

  /** Limites d'un pavage irrégulier : 1 sur une fissure, 0 au milieu d'une plaque. */
  private cells(x: number, y: number, size: number): number {
    const column = Math.floor(x / size);
    const row = Math.floor(y / size);
    let first = 1e9;
    let second = 1e9;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const key = (column + dc) * 7919 + (row + dr) * 104_729;
        const px = (column + dc + 0.15 + hashTile(key, 61) * 0.7) * size;
        const py = (row + dr + 0.15 + hashTile(key, 62) * 0.7) * size;
        const distance = Math.hypot(x - px, y - py);
        if (distance < first) [first, second] = [distance, first];
        else if (distance < second) second = distance;
      }
    }
    return clamp01(1 - (second - first) / 2.6);
  }

  /** Reliefs qui dépassent leur case : chaînes, gorges, cônes, cratères et bassins d'oasis. */
  private structures(own: number, x: number, y: number, step: number): void {
    const { ridges: chains, gorges, cones, bowls, pools } = this.fields;
    const ox = x + this.offset;
    const oy = y - this.offset;
    const chain = chains[own];
    if (chain) {
      const crag = ridges(ox, oy, 27, 3, 71, step);
      const height = alongSpines(chain, x + noise(ox / 19, oy / 19, 72) * 7, y + noise(ox / 19, oy / 19, 73) * 7, 1);
      if (height > 0) {
        const rock = height * (0.72 + crag * 0.42);
        this.height += rock;
        const cover = ease(1, 15, rock);
        const sun = noise(ox / 40, oy / 40, 74) * 10;
        this.mix(150 + sun, 112 + sun, 92 + sun, cover);
        this.mix(186, 154, 130, ease(20, 44, rock) * 0.8);
        this.mix(244, 230, 208, ease(52, 64, rock + crag * 8) * 0.95);
      }
    }
    const gorge = gorges[own];
    if (gorge) {
      const wobble = noise(ox / 26, oy / 26, 76) * 9 + noise(ox / 9, oy / 9, 77) * 2.5 * visibility(9, step);
      const closeness = alongSpines(gorge, x + wobble, y - wobble, 1);
      if (closeness > 0) {
        // Trois marches entre le bord et le lit.
        const steps = closeness * 3;
        const terrace = (Math.floor(steps) + ease(0.55, 0.95, steps - Math.floor(steps))) / 3;
        this.height -= terrace * 40;
        this.mix(150, 72, 50, terrace * 0.75);
        this.mix(232, 178, 122, ease(0.8, 0.95, closeness) * 0.85);
      }
    }
    const cone = cones[own]!;
    if (cone !== -1) this.cone(cone, x, y, step);
    const bowl = bowls[own]!;
    if (bowl !== -1) {
      const away = Math.hypot(x - xOf(bowl), (y - yOf(bowl)) * 1.08) + noise(ox / 20, oy / 20, 81) * 4;
      const radius = HEX_RADIUS * 0.62;
      if (away < radius * 1.5) {
        const rim = Math.exp(-(((away - radius) / 8) ** 2));
        const hollow = 1 - ease(radius * 0.35, radius, away);
        this.height += rim * 20 - hollow * 16 + Math.exp(-((away / 7) ** 2)) * 9;
        this.mix(150, 108, 84, hollow * 0.55);
        this.mix(228, 190, 142, rim * 0.5);
      }
    }
    const pool = pools[own]!;
    if (pool !== -1) {
      const away = Math.hypot(x - xOf(pool), (y - yOf(pool) - 4) * 1.35) + noise(ox / 15, oy / 15, 83) * 5;
      if (away < 24) {
        const water = ease(17 + step * 0.5, 16 - step * 0.5, away);
        this.mix(226, 208, 150, ease(23, 18, away) * 0.8);
        this.mix(38, 158, 166, water);
        this.mix(20, 112, 138, ease(12, 3, away) * 0.7);
        this.glow = Math.max(this.glow, water * 0.9);
        this.height *= 1 - water;
      }
    }
  }

  /** Cône volcanique : cratère, lueur et coulées. */
  private cone(tile: number, x: number, y: number, step: number): void {
    const dx = x - xOf(tile);
    const dy = y - yOf(tile) + 6;
    const ox = x + this.offset;
    const oy = y - this.offset;
    const away = Math.hypot(dx, dy) * (1 + noise(ox / 24, oy / 24, 85) * 0.22);
    const radius = 62;
    if (away >= radius) return;
    const slope = 1 - away / radius;
    const gully = ridges(ox, oy, 20, 2, 86, step) * 7 * slope;
    const rim = 13;
    this.height += away < rim ? 48 - (rim - away) * 2.1 : slope ** 1.25 * 62 + gully;
    this.mix(62, 52, 58, ease(0, 0.3, slope));
    this.mix(118, 84, 78, ease(0.55, 0.78, slope) * 0.6);
    const lava = ease(rim - 2, rim - 7, away);
    const angle = Math.atan2(dy, dx);
    const stream = clamp01(1 - Math.abs(((angle * 1.9 + hashTile(tile, 87) * 6 + noise(ox / 26, oy / 26, 88) * 0.8) % 2.09) - 1) * 9) * ease(0.12, 0.5, slope) * visibility(9, step);
    this.mix(236, 96, 40, Math.max(lava, stream * 0.85));
    this.mix(255, 206, 104, ease(rim - 6, rim - 12, away));
    this.glow = Math.max(this.glow, lava, stream * 0.7);
  }

  /** Eau : clairs hauts-fonds, puis bleu profond, et deux lignes d'écume près du bord. */
  private water(x: number, y: number, shore: number, depth: number, isLake: boolean, step: number): void {
    const ox = x + this.offset;
    const oy = y - this.offset;
    const deep = clamp01((shore - 0.5) * 0.9 + Math.max(0, depth - 0.75) * (isLake ? 0.3 : 0.26));
    const swell = noise(ox / 48, oy / 21, 91) * 5 + noise(ox / 17, oy / 7, 92) * 4 * visibility(7, step);
    if (isLake) {
      this.red = 78 - deep * 52;
      this.green = 190 - deep * 74;
      this.blue = 178 - deep * 30;
    } else {
      this.red = 86 - deep * 66;
      this.green = 186 - deep * 118;
      this.blue = 178 - deep * 66;
    }
    this.paintLight(swell);
    const foam = clamp01(1 - Math.abs(shore - 0.56) / Math.max(0.035, step * 0.025));
    const second = clamp01(1 - Math.abs(shore - 0.78 + noise(ox / 30, oy / 30, 93) * 0.1) / Math.max(0.03, step * 0.02)) * 0.4;
    this.mix(236, 244, 226, Math.max(foam * 0.75, second) * (isLake ? 0.6 : 1));
  }

  /** Mur de tempêtes au bord du monde connu : des bancs de poussière enroulés, plus sombres au loin. */
  private storm(x: number, y: number, depth: number, step: number): void {
    const ox = x + this.offset;
    const oy = y - this.offset;
    const swirl = noise(ox / 260, oy / 260, 95) * 150;
    const bank = ridges(ox + swirl, oy * 1.6 - swirl, 210, 4, 96, step);
    const far = clamp01(depth / 4);
    const light = bank * 62 * (1 - far * 0.45);
    this.red = 52 - far * 24 + light;
    this.green = 50 - far * 22 + light * 0.86;
    this.blue = 82 - far * 26 + light * 0.95;
    // Près des terres, la poussière prend la couleur du sable.
    this.mix(150, 112, 96, ease(1.8, 0.4, depth) * (0.25 + bank * 0.5));
  }
}

/** Hors de la grille, le bord du monde se prolonge. */
function nearestTile(q: number, r: number): number {
  const row = Math.min(ROWS - 1, Math.max(0, r));
  return row * COLUMNS + Math.min(COLUMNS - 1, Math.max(0, q + ((r - (r & 1)) / 2)));
}

const SCRATCH_TILES = new Int32Array(7);
const SCRATCH_WEIGHTS = new Float64Array(7);

/** Hauteur laissée par l'arête la plus proche ; elle baisse en ligne droite jusqu'à sa portée. */
function alongSpines(spines: readonly Spine[], x: number, y: number, floor: number): number {
  let best = 0;
  for (const { x: x0, y: y0, dx, dy, size, from, to, reach } of spines) {
    const px = x - x0;
    const py = y - y0;
    const t = clamp01((px * dx + py * dy) / size);
    const ex = px - dx * t;
    const ey = py - dy * t;
    const square = ex * ex + ey * ey;
    if (square >= reach * reach) continue;
    const height = (from + (to - from) * t) * (1 - Math.sqrt(square) / reach) * floor;
    if (height > best) best = height;
  }
  return best;
}
