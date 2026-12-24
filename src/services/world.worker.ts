import { generateWorld } from "@/core/world";

/** Génère un monde hors du fil principal : l'interface reste fluide pendant le calcul. */
self.onmessage = ({ data: seed }: MessageEvent<string>) => {
  self.postMessage(generateWorld(seed));
};
