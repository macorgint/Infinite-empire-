import type { TileLayers, World } from "@/core/types";
import { fromBase64, toBase64 } from "./base64";
import { renameCapital } from "./capital";
import { TILE_COUNT } from "./hex";
import { NO_PROVINCE } from "./terrainTypes";
import { hashText } from "./random";
import { upgradeWorld, type LegacyWorldDocument } from "./upgrade";

export const WORLD_FORMAT = 3;

type LayerName = keyof TileLayers;

const LAYERS: readonly LayerName[] = ["biome", "landform", "elevation", "water", "fertility", "rainfall", "temperature", "region", "province", "features"];

/** Monde complet sous forme de JSON simple : prêt pour un fichier ou une colonne `jsonb`. */
export interface WorldDocument extends Omit<World, "tiles"> {
  format: number;
  /** Une couche par propriété des cases, encodée en base64. */
  tiles: Record<LayerName, string>;
}

export function encodeWorld(world: World): WorldDocument {
  const tiles = Object.fromEntries(LAYERS.map((name) => [name, toBase64(world.tiles[name])])) as WorldDocument["tiles"];
  return { ...world, format: WORLD_FORMAT, tiles };
}

/**
 * Relit un monde sauvegardé ; lève une erreur si le document est abîmé ou inconnu.
 * Un monde d'avant les cases hexagonales garde sa géographie : ses cases en sont déduites.
 */
export function decodeWorld(document: WorldDocument | LegacyWorldDocument): World {
  if ("layers" in document) return withCapitalName(upgradeWorld(document));
  const { format, tiles, ...saved } = document;
  const rest = withCapitalName(saved);
  if (format !== WORLD_FORMAT) throw new Error(`Format de monde inconnu : ${format}`);
  const decoded = Object.fromEntries(
    LAYERS.map((name) => {
      const layer = fromBase64(tiles[name]);
      if (layer.length !== TILE_COUNT) throw new Error(`Couche incomplète : ${name}`);
      return [name, layer];
    }),
  ) as unknown as TileLayers;
  const lists = [rest.regions, rest.provinces, rest.powers, rest.settlements, rest.landmarks, rest.deposits, rest.channels, rest.conduits, rest.roads];
  if (!lists.every(Array.isArray)) throw new Error("Liste manquante dans le monde sauvegardé");
  if (decoded.region.some((region) => region >= rest.regions.length)) throw new Error("Une case renvoie à une région inconnue");
  if (decoded.province.some((province) => province !== NO_PROVINCE && province >= rest.provinces.length)) throw new Error("Une case renvoie à une province inconnue");
  return { ...rest, tiles: decoded };
}

/** La capitale d'un monde sauvegardé prend son nom d'aujourd'hui ; les cases n'ont rien à y changer. */
function withCapitalName<T extends object>(saved: T): T {
  const { tiles, ...rest } = saved as T & { tiles?: unknown };
  const renamed = JSON.parse(renameCapital(JSON.stringify(rest))) as T;
  return tiles === undefined ? renamed : { ...renamed, tiles };
}

/** Range les clés : une base `jsonb` ne garde pas leur ordre, qui ne doit donc rien changer. */
const sortKeys = (_: string, value: unknown) =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
    : value;

/** Empreinte de 64 bits : la même pour deux mondes identiques, quel que soit l'ordre des clés. */
export function fingerprintWorld(world: World): string {
  const [first, second] = hashText(JSON.stringify(encodeWorld(world), sortKeys));
  return [first, second].map((part) => part.toString(16).padStart(8, "0")).join("-").toUpperCase();
}
