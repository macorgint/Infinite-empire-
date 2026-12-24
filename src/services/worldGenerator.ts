import type { World } from "@/core/types";

export function requestWorld(seed: string): Promise<World> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./world.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<World>) => {
      worker.terminate();
      resolve(data);
    };
    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(event.message || "Le générateur s'est arrêté"));
    };
    worker.postMessage(seed);
  });
}
