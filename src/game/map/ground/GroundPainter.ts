import { clamp01, smoothstep } from "../geometry";
import {
  BIOMES, BIOME_COUNT, CHANNEL_COUNT, FERTILITY, FOOTHILLS, LAKE, SLOPE_X, SLOPE_Y, TINT, VEIL, prepareFields, type GroundSource,
} from "./fields";
import { fractal, noise, ridges, visibility } from "./noise";

export interface GroundArea {
  x: number;
  y: number;
  /** Unités du monde par pixel. */
  step: number;
  width: number;
  height: number;
}

const [SAND, DUNES, ROCKY, PLATEAU, MOUNTAINS, CANYON, LUSH, SCRUB, VOLCANIC, RUINS] = BIOMES.map(
  (_, index) => index,
) as [number, number, number, number, number, number, number, number, number, number];

/** Sens dans lequel la lisière commune se déplace : deux biomes voisins s'y engrènent. */
const EDGE_SIGN = [-1, -1, 1, 1, 1, -1, -1, 1, 1, -1];
/** Dénivelé du monde, en unités : règle la force du grand relief. */
const WORLD_HEIGHT = 150;

/**
 * Peint le sol pixel par pixel : chaque biome a sa couleur et son relief, les bords
 * s'interpénètrent selon le relief, et tout est éclairé depuis le nord-ouest.
 * Les motifs dépendent de la position dans le monde, jamais de la tuile : rien ne se répète.
 */
export class GroundPainter {
  private readonly fields: Float32Array;
  private readonly sample = new Float32Array(CHANNEL_COUNT);
  private readonly blend = new Float32Array(BIOME_COUNT);
  /** Résultat de la dernière peinture de biome. */
  private red = 0;
  private green = 0;
  private blue = 0;
  private height = 0;
  private step = 1;
  /** Finesse des rides de sable à l'échelle courante. */
  private rippleShown = 0;

  constructor(private readonly source: GroundSource) {
    this.fields = prepareFields(source);
  }

  paint({ x: left, y: top, step, width, height }: GroundArea): Uint8ClampedArray<ArrayBuffer> {
    const { offset } = this.source;
    const { sample } = this;
    this.step = step;
    this.rippleShown = visibility(7, step);
    // Une marge d'un pixel donne la pente au bord : les tuiles voisines se raccordent.
    const stride = width + 2;
    const cells = stride * (height + 2);
    const relief = new Float32Array(cells);
    const color = new Float32Array(cells * 3);
    /** Pente du grand relief, et part de la lumière que reçoit la surface (l'eau reste plate). */
    const slopes = new Float32Array(cells * 2);

    for (let row = 0, index = 0; row < height + 2; row++) {
      const y = top + (row - 0.5) * step;
      for (let column = 0; column < stride; column++, index++) {
        const x = left + (column - 0.5) * step;
        const px = x + offset;
        const py = y + offset * 0.7;
        this.sampleFields(x, y, px, py);
        this.paintLand(px, py);
        this.paintVolcanoes(x, y, px, py);

        const broad = noise(px / 430, py / 430, 3) * 0.6 + noise(px / 170, py / 170, 4) * 0.4;
        const light = 1 + broad * 0.13;
        this.red = (this.red + sample[TINT]!) * light;
        this.green = (this.green + sample[TINT + 1]!) * light;
        this.blue = (this.blue + sample[TINT + 2]!) * (light - broad * 0.04);

        const wet = this.paintLake(px, py);
        const storm = this.paintVeil(px, py);
        const solid = (1 - wet) * (1 - storm);
        color[index * 3] = this.red;
        color[index * 3 + 1] = this.green;
        color[index * 3 + 2] = this.blue;
        relief[index] = this.height;
        const macro = (WORLD_HEIGHT / (this.source.cellSize * 2)) * solid;
        slopes[index * 2] = sample[SLOPE_X]! * macro;
        slopes[index * 2 + 1] = sample[SLOPE_Y]! * macro;
      }
    }
    return shade({ width, height, stride, step }, color, relief, slopes);
  }

  private sampleFields(x: number, y: number, px: number, py: number): void {
    const { columns, rows, cellSize } = this.source;
    const { fields, sample, step } = this;
    // Un décalage irrégulier efface la grille des cellules et découpe les bords.
    let shiftX = noise(px / 88, py / 88, 11) * 24 + noise(px / 31, py / 31, 12) * 11;
    let shiftY = noise(px / 88, py / 88, 21) * 24 + noise(px / 31, py / 31, 22) * 11;
    if (step < 3) {
      shiftX += noise(px / 11, py / 11, 13) * 4;
      shiftY += noise(px / 11, py / 11, 23) * 4;
    }
    const fx = Math.min(columns - 1.001, Math.max(0, (x + shiftX) / cellSize - 0.5));
    const fy = Math.min(rows - 1.001, Math.max(0, (y + shiftY) / cellSize - 0.5));
    const cx = Math.floor(fx);
    const cy = Math.floor(fy);
    const tx = fx - cx;
    const ty = fy - cy;
    const a = (cy * columns + cx) * CHANNEL_COUNT;
    const c = a + columns * CHANNEL_COUNT;
    const wa = (1 - tx) * (1 - ty);
    const wb = tx * (1 - ty);
    const wc = (1 - tx) * ty;
    const wd = tx * ty;
    for (let channel = 0; channel < CHANNEL_COUNT; channel++) {
      sample[channel] =
        fields[a + channel]! * wa +
        fields[a + CHANNEL_COUNT + channel]! * wb +
        fields[c + channel]! * wc +
        fields[c + CHANNEL_COUNT + channel]! * wd;
    }
  }

  /** Mélange les biomes présents : le plus haut l'emporte, avec une bande de transition irrégulière. */
  private paintLand(px: number, py: number): void {
    const { sample, blend, step } = this;
    const edge = noise(px / 58, py / 58, 71) * 0.14 + (step < 2 ? noise(px / 7, py / 7, 72) * 0.035 : 0);
    let top = 0;
    for (let biome = 0; biome < BIOME_COUNT; biome++) {
      let score = sample[biome]!;
      if (score > 0.02 && score < 0.98) {
        score += edge * EDGE_SIGN[biome]! + noise(px / 23 + biome * 3.7, py / 23, 70) * 0.2;
        // Loin de son cœur, un biome ne survit que par taches.
        score = Math.max(0, score) * Math.min(1, sample[biome]! * 6);
      } else if (score <= 0.02) score = 0;
      blend[biome] = score;
      if (score > top) top = score;
    }
    const floor = top - 0.42;
    let red = 0;
    let green = 0;
    let blue = 0;
    let height = 0;
    let total = 0;
    if (top <= 0) {
      this.paintSand(px, py);
      ({ red, green, blue, height } = this);
      total = 1;
    }
    for (let biome = 0; biome < BIOME_COUNT; biome++) {
      const weight = top <= 0 ? 0 : blend[biome]! - Math.max(0, floor);
      if (weight <= 0 || blend[biome] === 0) continue;
      this.paintBiome(biome, px, py, sample[biome]!);
      red += this.red * weight;
      green += this.green * weight;
      blue += this.blue * weight;
      height += this.height * weight;
      total += weight;
    }
    this.red = red / total;
    this.green = green / total;
    this.blue = blue / total;
    this.height = height / total;

    // Contreforts : le terrain se soulève et devient pierreux à l'approche des montagnes.
    const foothills = sample[FOOTHILLS]! * (1 - sample[MOUNTAINS]!) - 0.03;
    if (foothills > 0) {
      const hills = ridges(px, py, 74, 3, 131, step);
      this.height += hills * 34 * foothills;
      this.mix(150, 108, 82, smoothstep(0.35, 0.85, hills) * Math.min(0.6, foothills * 1.6));
    }
    // L'eau souterraine verdit les creux des terres sèches.
    const moisture = sample[FERTILITY]! * (1 - sample[LUSH]!) * (1 - sample[VOLCANIC]!) - 0.12;
    if (moisture > 0) {
      const patch = smoothstep(0.05, 0.5, fractal(px, py, 46, 3, 141, step) + moisture * 0.55 - 0.05);
      this.mix(136, 138, 82, patch * Math.min(0.62, moisture * 1.5));
    }
  }

  private paintBiome(biome: number, px: number, py: number, weight: number): void {
    switch (biome) {
      case DUNES:
        return this.paintDunes(px, py, weight);
      case ROCKY:
        return this.paintRocky(px, py);
      case PLATEAU:
        return this.paintPlateau(px, py, weight);
      case MOUNTAINS:
        return this.paintMountains(px, py, weight);
      case CANYON:
        return this.paintCanyon(px, py, weight);
      case LUSH:
        return this.paintLush(px, py, weight);
      case SCRUB:
        return this.paintScrub(px, py);
      case VOLCANIC:
        return this.paintVolcanic(px, py, weight);
      case RUINS:
        return this.paintRuins(px, py);
      case SAND:
      default:
        return this.paintSand(px, py);
    }
  }

  private set(red: number, green: number, blue: number, height: number): void {
    this.red = red;
    this.green = green;
    this.blue = blue;
    this.height = height;
  }

  private mix(red: number, green: number, blue: number, amount: number): void {
    this.red += (red - this.red) * amount;
    this.green += (green - this.green) * amount;
    this.blue += (blue - this.blue) * amount;
  }

  /** Rides du vent, à peine visibles sauf de près. */
  private ripples(px: number, py: number, strength: number): number {
    if (this.rippleShown === 0) return 0;
    const { wind } = this.source;
    const along = px * wind.x + py * wind.y;
    const bend = noise(px / 38, py / 38, 151) * 5 + noise(px / 13, py / 13, 152) * 1.1;
    const patch = smoothstep(-0.35, 0.35, noise(px / 64, py / 64, 153));
    return Math.sin(along / 1.15 + bend) * 0.22 * strength * patch * this.rippleShown;
  }

  /** Grand désert doré : longues ondulations, nappes claires et cailloux épars. */
  private paintSand(px: number, py: number): void {
    const { step } = this;
    const { wind } = this.source;
    const along = px * wind.x + py * wind.y;
    const across = py * wind.x - px * wind.y;
    const swell = fractal(along * 1.35, across * 0.85, 200, 4, 161, step);
    const sheet = noise(px / 120, py / 120, 165);
    this.set(228 + sheet * 13 + swell * 16, 181 + sheet * 12 + swell * 14, 106 + sheet * 14 + swell * 7, swell * 10 + this.ripples(px, py, 1));
    if (step < 1.6) {
      const grit = noise(px / 3.4, py / 3.4, 166);
      if (grit > 0.62 && sheet < 0.1) {
        this.height += (grit - 0.62) * 3.4;
        this.mix(158, 112, 72, (grit - 0.62) * 1.5);
      }
    }
  }

  /** Mer de dunes : grandes crêtes en croissant, dunes secondaires et rides. */
  private paintDunes(px: number, py: number, weight: number): void {
    const { wind } = this.source;
    const { step } = this;
    const along = px * wind.x + py * wind.y;
    const across = py * wind.x - px * wind.y;
    const curve = noise(across / 165, along / 420, 171) * 1.15 + noise(across / 62, along / 170, 172) * 0.34;
    const great = duneProfile(along / 112 + curve);
    const power = 0.45 + smoothstep(-0.5, 0.45, noise(across / 230, along / 150, 173)) * 0.75;
    const turn = 0.42;
    const diagonal = along * (1 - turn * 0.5) + across * turn;
    const minor = duneProfile(diagonal / 41 + noise(px / 58, py / 58, 174) * 0.9);
    const minorPower = smoothstep(-0.25, 0.4, noise(px / 140, py / 140, 175)) * visibility(41, step);
    const rise = smoothstep(0.1, 0.8, weight);
    const crest = great * power;
    this.set(
      220 + crest * 18,
      168 + crest * 20,
      96 + crest * 30,
      (great * great * 25 * power + minor * minor * 6.5 * minorPower) * rise + this.ripples(px, py, 1.15),
    );
  }

  /** Désert rocheux : dalles affleurantes, ravines et gravier, avec du sable dans les creux. */
  private paintRocky(px: number, py: number): void {
    const { step } = this;
    const mass = fractal(px, py, 92, 5, 181, step);
    const plates = smoothstep(0.02, 0.16, mass);
    const gullies = ridges(px, py, 118, 3, 187, step);
    const crack = step < 3 ? Math.abs(noise(px / 19, py / 19, 190) + noise(px / 7, py / 7, 193) * 0.25) : 1;
    const tone = noise(px / 52, py / 52, 191) * 10;
    this.set(205 + tone, 157 + tone, 106 + tone * 0.8, mass * 13 + plates * 6 - gullies * 5);
    this.mix(172 + mass * 34, 122 + mass * 28, 88 + mass * 22, plates * 0.85);
    if (plates > 0.3 && crack < 0.07) {
      const cut = (1 - crack / 0.07) * plates;
      this.height -= cut * 0.9;
      this.mix(112, 74, 56, cut * 0.18);
    }
    if (step < 1.6) {
      const gravel = noise(px / 3.1, py / 3.1, 192);
      this.height += gravel * 0.3;
      this.mix(120, 80, 58, smoothstep(0.35, 0.8, gravel) * 0.35);
    }
  }

  /** Plateaux : marches franches, falaises striées et sommets plats. */
  private paintPlateau(px: number, py: number, weight: number): void {
    const { step } = this;
    const mass = fractal(px, py, 260, 5, 201, step) + 0.42 + smoothstep(0.2, 0.9, weight) * 0.3;
    const level = mass * 4.4;
    const stage = Math.floor(level);
    const within = level - stage;
    const cliff = smoothstep(0.7, 0.92, within);
    const band = ((stage % 3) + 3) % 3;
    const height = (stage + cliff) * 15 + fractal(px, py, 34, 3, 206, step) * 3;
    const tops = noise(px / 66, py / 66, 207) * 9;
    this.set(200 + tops + band * 7, 138 + tops + band * 9, 94 + tops * 0.7 + band * 6, height);
    // Sable au pied des falaises, roche nue et strates sur leur pente.
    this.mix(226, 174, 112, smoothstep(0.45, 0.05, within) * 0.4);
    if (cliff > 0 && cliff < 1) {
      const strata = Math.sin(within * 95 + noise(px / 23, py / 23, 208) * 1.5);
      const face = 1 - Math.abs(cliff * 2 - 1);
      this.mix(150 + strata * 26, 78 + strata * 18, 50 + strata * 12, face * 0.8);
    }
  }

  /** Montagnes : crêtes ramifiées, éboulis au pied et roche pâle au sommet. */
  private paintMountains(px: number, py: number, weight: number): void {
    const { step } = this;
    const bendX = noise(px / 130, py / 130, 211) * 34;
    const bendY = noise(px / 130, py / 130, 212) * 34;
    const crest = ridges(px + bendX, py + bendY, 178, 6, 213, step);
    const rise = smoothstep(0.08, 0.85, weight);
    const height = crest * 118 * (0.25 + rise * 0.75);
    const tone = noise(px / 41, py / 41, 219) * 8;
    this.set(142 + tone, 100 + tone, 78 + tone, height);
    this.mix(196, 146, 102, smoothstep(0.42, 0.12, crest) * 0.55);
    this.mix(174, 146, 132, smoothstep(0.55, 0.95, crest) * 0.75);
    this.mix(222, 204, 186, smoothstep(0.85, 1.1, crest) * 0.7);
    if (step < 3) {
      const strata = Math.sin(height * 0.75 + noise(px / 29, py / 29, 220) * 2.4);
      this.mix(92, 60, 54, smoothstep(-0.2, 1, strata) * 0.13 * visibility(16, step));
    }
  }

  /** Canyon : gradins rouges taillés vers un fond sombre où serpente un lit de sable. */
  private paintCanyon(px: number, py: number, weight: number): void {
    const { step } = this;
    const jag = fractal(px, py, 58, 4, 221, step);
    const depth = clamp01((weight - 0.16) * 1.3 + jag * 0.34);
    const level = depth * 5;
    const stage = Math.floor(level);
    const cliff = smoothstep(0.55, 0.95, level - stage);
    const carved = (stage + cliff) / 5;
    this.set(196 - carved * 82, 112 - carved * 62, 74 - carved * 38, -carved * 78 + jag * 5);
    if (step < 4) {
      const strata = Math.sin(depth * 62 + noise(px / 26, py / 26, 226) * 1.6);
      this.mix(222, 140, 92, smoothstep(0.2, 1, strata) * 0.26);
      this.mix(82, 34, 30, smoothstep(0.2, 1, -strata) * 0.28);
    }
    const bed = smoothstep(0.86, 1, depth) * smoothstep(0.16, 0.05, Math.abs(noise(px / 82, py / 82, 227)));
    this.mix(206, 158, 104, bed * 0.75);
  }

  /** Terres vertes : prairies, bosquets et sol nu, plus sèches vers les bords. */
  private paintLush(px: number, py: number, weight: number): void {
    const { step } = this;
    const meadow = fractal(px, py, 74, 4, 231, step);
    const grove = smoothstep(0.02, 0.42, fractal(px, py, 44, 3, 236, step) + (weight - 0.6) * 0.35);
    const canopy = noise((px * 0.8 + py * 0.6) / 9, (py * 0.8 - px * 0.6) / 9, 239) * visibility(9, step);
    const dry = smoothstep(0.85, 0.3, weight + meadow * 0.5);
    this.set(150 + meadow * 26, 150 + meadow * 20, 88 + meadow * 14, meadow * 6);
    this.mix(190, 164, 100, dry * 0.8);
    this.mix(88 + canopy * 16, 110 + canopy * 16, 68 + canopy * 8, grove * 0.82 * (1 - dry * 0.6));
    this.height += grove * (2.6 + canopy * 2.2) * (1 - dry * 0.5);
    if (step < 1.6) this.mix(168, 172, 96, smoothstep(0.3, 0.8, noise(px / 3.6, py / 2.8, 240)) * 0.22 * (1 - grove));
  }

  /** Nappe souterraine : steppe claire, buissons ras et croûtes de sel. */
  private paintScrub(px: number, py: number): void {
    const { step } = this;
    const swell = fractal(px, py, 110, 4, 241, step);
    this.set(202 + swell * 18, 174 + swell * 16, 112 + swell * 12, swell * 9);
    const tufts = smoothstep(0.1, 0.5, fractal(px, py, 27, 3, 246, step) + noise(px / 95, py / 95, 249) * 0.25);
    this.mix(128, 132, 78, tufts * 0.66);
    this.height += tufts * 1.8;
    const salt = smoothstep(0.32, 0.55, noise(px / 78, py / 78, 250) - tufts * 0.3);
    this.mix(236, 222, 190, salt * 0.6);
    if (salt > 0.2 && step < 2) {
      const crack = Math.abs(noise(px / 9, py / 9, 251));
      this.mix(170, 142, 104, smoothstep(0.09, 0.02, crack) * salt * 0.5);
    }
  }

  /** Terres noires : coulées de basalte, cendre et fissures de braise. */
  private paintVolcanic(px: number, py: number, weight: number): void {
    const { step } = this;
    const bend = noise(px / 74, py / 74, 261) * 26;
    const flow = ridges(px + bend, py - bend, 104, 5, 262, step);
    const ash = smoothstep(-0.1, 0.5, noise(px / 125, py / 125, 268));
    this.set(56 + flow * 46, 48 + flow * 37, 56 + flow * 38, flow * 34);
    this.mix(104, 91, 92, ash * 0.42);
    const vein = Math.abs(noise((px + bend) / 86, (py + bend) / 86, 269) + noise(px / 21, py / 21, 270) * 0.16);
    const heat = smoothstep(0.05, 0.45, noise(px / 210, py / 210, 271) + (weight - 0.7) * 0.5);
    const wide = 0.035 + step * 0.006;
    if (heat > 0 && vein < wide * 3) {
      this.mix(176, 52, 30, smoothstep(wide * 3, wide, vein) * heat * 0.55);
      this.mix(255, 158, 74, smoothstep(wide, wide * 0.2, vein) * heat * 0.9);
      this.height -= smoothstep(wide * 2, 0, vein) * 4 * heat;
    }
  }

  /** Cité engloutie : dallages géométriques à demi couverts de sable. */
  private paintRuins(px: number, py: number): void {
    this.paintSand(px, py);
    const bare = smoothstep(0.02, 0.4, fractal(px, py, 84, 3, 281, this.step));
    if (bare === 0) return;
    const u = px * 0.86 + py * 0.5;
    const v = py * 0.86 - px * 0.5;
    const edge = (value: number, size: number) => Math.abs(value / size - Math.round(value / size)) * size;
    const joint = Math.min(edge(u, 24), edge(v, 24));
    const slab = noise(Math.floor(u / 24 + 0.5) * 0.71, Math.floor(v / 24 + 0.5) * 0.71, 285);
    this.mix(200 + slab * 26, 172 + slab * 22, 134 + slab * 18, bare * 0.72);
    const line = smoothstep(1.4 + this.step, 0.5, joint) * bare;
    this.height += bare * 2.4 + slab * bare * 1.6 - line * 2.4;
    this.mix(112, 80, 62, line * 0.5);
  }

  /** Cônes volcaniques : flancs ravinés, cratère et lave. */
  private paintVolcanoes(x: number, y: number, px: number, py: number): void {
    for (const volcano of this.source.volcanoes) {
      const dx = x - volcano.x;
      const dy = y - volcano.y;
      const reach = volcano.radius * 1.15;
      if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
      const wobble = noise(px / 40, py / 40, 291) * 0.07;
      const distance = Math.sqrt(dx * dx + dy * dy) / reach + wobble;
      if (distance >= 1) continue;
      const rim = 0.2;
      const angle = Math.atan2(dy, dx);
      const gully = noise(Math.cos(angle) * 5, Math.sin(angle) * 5 + distance * 1.2, 292);
      const cover = smoothstep(1, 0.78, distance);
      const flank = 1 - Math.max(distance, rim);
      this.height = this.height * (1 - cover) + (flank * flank * volcano.radius * 0.95 + gully * 7 * smoothstep(rim, 0.5, distance)) * cover;
      const tone = gully * 20 + flank * 26;
      this.mix(70 + tone, 58 + tone * 0.85, 64 + tone * 0.85, cover);
      if (distance < rim) {
        const lava = smoothstep(rim, rim * 0.5, distance);
        this.height -= lava * volcano.radius * 0.24;
        const crust = noise(px / 9, py / 9, 293);
        this.mix(255, 132 + crust * 62, 48 + crust * 34, smoothstep(0.35, 0.8, lava + crust * 0.18));
      } else {
        const stream = Math.abs(noise(Math.cos(angle) * 1.2 + distance * 1.6, Math.sin(angle) * 1.2 + wobble * 6, 294));
        const run = smoothstep(0.05, 0.012, stream) * smoothstep(0.85, 0.5, distance);
        this.mix(255, 128, 52, run * 0.85);
      }
    }
  }

  /** Lacs : croûte de sel, sable humide, haut-fond turquoise puis eau profonde. Renvoie la part d'eau. */
  private paintLake(px: number, py: number): number {
    const raw = this.sample[LAKE]!;
    if (raw < 0.05) return 0;
    const { step } = this;
    const lake = raw + noise(px / 26, py / 26, 301) * 0.05 + (step < 2 ? noise(px / 8, py / 8, 302) * 0.018 : 0);
    const scale = smoothstep(0.1, 0.3, lake);
    this.mix(238, 224, 192, scale * smoothstep(-0.55, 0.3, noise(px / 33, py / 33, 303)) * 0.85);
    this.mix(176, 146, 104, smoothstep(0.33, 0.42, lake) * 0.75);
    const wet = smoothstep(0.42 - step * 0.004, 0.445 + step * 0.004, lake);
    this.height *= 1 - smoothstep(0.1, 0.42, lake);
    if (wet === 0) return 0;
    const depth = clamp01((lake - 0.43) * 1.9);
    const drift = noise(px / 64, py / 40, 304) * 0.12;
    const mid = smoothstep(0.02, 0.38, depth + drift);
    const deep = smoothstep(0.4, 1.02, depth + drift);
    let red = 142 + (38 - 142) * mid;
    let green = 232 + (170 - 232) * mid;
    let blue = 208 + (172 - 208) * mid;
    red += (12 - red) * deep;
    green += (92 - green) * deep;
    blue += (122 - blue) * deep;
    if (step < 2.2) {
      // Reflets du soleil, ligne d'écume et fonds clairs près du bord.
      const glint = noise(px / 10, py / 3.6, 305) + noise(px / 37, py / 19, 306) * 0.7;
      const shine = smoothstep(0.25, 1, glint) * 34 * visibility(7, step);
      red += shine;
      green += shine;
      blue += shine;
      const foam = smoothstep(0.03, 0.012, Math.abs(lake - 0.452));
      red += (236 - red) * foam * 0.5;
      green += (250 - green) * foam * 0.5;
      blue += (236 - blue) * foam * 0.5;
    }
    this.mix(red, green, blue, wet);
    return wet;
  }

  /** Mur de tempêtes qui ferme le monde. Renvoie la part de voile. */
  private paintVeil(px: number, py: number): number {
    const veil = this.sample[VEIL]!;
    if (veil < 0.02) return 0;
    const { step } = this;
    const turnX = fractal(px, py, 190, 3, 311, step) * 90;
    const turnY = fractal(px, py, 190, 3, 315, step) * 90;
    const swirl = fractal(px + turnX, (py + turnY) * 1.9, 210, 5, 319, step);
    const cover = smoothstep(0.1, 0.72, veil + swirl * 0.42);
    // Une lisière de poussière dorée précède les nuages.
    this.mix(206, 160, 116, smoothstep(0.02, 0.3, veil + swirl * 0.2) * 0.45);
    const lit = smoothstep(-0.15, 0.5, swirl);
    this.mix(27 + lit * 62, 30 + lit * 48, 58 + lit * 50, cover);
    const spark = smoothstep(0.02, 0, Math.abs(noise((px + turnX) / 150, (py + turnY) / 150, 325))) * smoothstep(0.15, 0.5, swirl);
    this.mix(126, 150, 206, spark * cover * 0.35);
    this.height = this.height * (1 - cover) + swirl * 26 * cover;
    return cover;
  }
}

/** Profil d'une dune : pente douce au vent, versant abrupt sous le vent. */
function duneProfile(phase: number): number {
  const t = phase - Math.floor(phase);
  if (t < 0.74) {
    const rise = t / 0.74;
    return rise * rise * (3 - 2 * rise);
  }
  const fall = (1 - t) / 0.26;
  return fall * fall * (3 - 2 * fall);
}

/** Éclaire le relief depuis le nord-ouest : lumière chaude, ombres violettes. */
function shade(
  { width, height, stride, step }: { width: number; height: number; stride: number; step: number },
  color: Float32Array,
  relief: Float32Array,
  slopes: Float32Array,
): Uint8ClampedArray<ArrayBuffer> {
  const pixels = new Uint8ClampedArray(width * height * 4);
  const scale = 1 / (2 * step);
  for (let row = 0, target = 0; row < height; row++) {
    let index = (row + 1) * stride + 1;
    for (let column = 0; column < width; column++, index++, target += 4) {
      const slopeX = (relief[index + 1]! - relief[index - 1]!) * scale + slopes[index * 2]!;
      const slopeY = (relief[index + stride]! - relief[index - stride]!) * scale + slopes[index * 2 + 1]!;
      const facing = (slopeX * 0.62 + slopeY * 0.78) * 1.25;
      const light = facing / Math.sqrt(1 + facing * facing);
      const red = color[index * 3]!;
      const green = color[index * 3 + 1]!;
      const blue = color[index * 3 + 2]!;
      if (light > 0) {
        pixels[target] = red * (1 + light * 0.34) + light * 12;
        pixels[target + 1] = green * (1 + light * 0.27) + light * 8;
        pixels[target + 2] = blue * (1 + light * 0.3) + light * 8;
      } else {
        pixels[target] = red * (1 + light * 0.66);
        pixels[target + 1] = green * (1 + light * 0.67);
        pixels[target + 2] = blue * (1 + light * 0.55);
      }
      pixels[target + 3] = 255;
    }
  }
  return pixels;
}
