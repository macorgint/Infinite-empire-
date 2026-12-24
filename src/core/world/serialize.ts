import type { World, WorldLayers } from "@/core/types";
import { hashText } from "./random";

export const WORLD_FORMAT = 1;

type LayerName = keyof WorldLayers;

const LAYERS: readonly { name: LayerName; bytes: 1 | 2 }[] = [
  { name: "terrain", bytes: 1 },
  { name: "region", bytes: 1 },
  { name: "province", bytes: 1 },
  { name: "elevation", bytes: 2 },
  { name: "water", bytes: 1 },
  { name: "fertility", bytes: 1 },
  { name: "temperature", bytes: 1 },
  { name: "aquifer", bytes: 1 },
];

/** Monde complet sous forme de JSON simple : prêt pour un fichier ou une colonne `jsonb`. */
export interface WorldDocument extends Omit<World, "layers"> {
  format: number;
  /** Grilles encodées en base64, octets de poids faible d'abord. */
  layers: Record<LayerName, string>;
}

export function encodeWorld(world: World): WorldDocument {
  const layers = Object.fromEntries(
    LAYERS.map(({ name, bytes }) => [name, toBase64(toBytes(world.layers[name], bytes))]),
  ) as WorldDocument["layers"];
  return { ...world, format: WORLD_FORMAT, layers };
}

/** Relit un monde sauvegardé ; lève une erreur si le document est abîmé ou inconnu. */
export function decodeWorld(document: WorldDocument): World {
  const { format, layers, ...rest } = document;
  if (format !== WORLD_FORMAT) throw new Error(`Format de monde inconnu : ${format}`);
  const cells = rest.columns * rest.rows;
  const decoded: Record<string, Uint8Array | Uint16Array> = {};
  for (const { name, bytes } of LAYERS) {
    const data = fromBase64(layers[name]);
    if (!(cells > 0) || data.length !== cells * bytes) throw new Error(`Grille incomplète : ${name}`);
    decoded[name] = bytes === 1 ? data : Uint16Array.from({ length: cells }, (_, cell) => data[cell * 2]! | (data[cell * 2 + 1]! << 8));
  }
  const lists = [rest.regions, rest.provinces, rest.powers, rest.settlements, rest.landmarks, rest.deposits, rest.channels, rest.conduits, rest.roads];
  if (!lists.every(Array.isArray)) throw new Error("Liste manquante dans le monde sauvegardé");
  return { ...rest, layers: decoded as unknown as WorldLayers };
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

function toBytes(values: Uint8Array | Uint16Array, bytes: 1 | 2): Uint8Array {
  if (bytes === 1) return values as Uint8Array;
  const result = new Uint8Array(values.length * 2);
  values.forEach((value, index) => {
    result[index * 2] = value & 255;
    result[index * 2 + 1] = value >> 8;
  });
  return result;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let start = 0; start < bytes.length; start += 8192) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
  }
  return btoa(binary);
}

const fromBase64 = (text: string) => Uint8Array.from(atob(text), (character) => character.charCodeAt(0));
