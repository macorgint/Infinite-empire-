import type { GroundSource } from "./fields";
import { GroundPainter, type GroundArea } from "./GroundPainter";

export type GroundRequest = { kind: "source"; source: GroundSource } | { kind: "paint"; id: number; area: GroundArea };
export interface GroundResponse {
  id: number;
  pixels: Uint8ClampedArray<ArrayBuffer>;
}

/** Le strict nécessaire de l'interface d'un processus : les types du navigateur décrivent la page. */
interface WorkerScope {
  onmessage: ((event: MessageEvent<GroundRequest>) => void) | null;
  postMessage(message: GroundResponse, transfer: Transferable[]): void;
}
const scope = self as unknown as WorkerScope;
let painter: GroundPainter | null = null;

scope.onmessage = ({ data }) => {
  if (data.kind === "source") {
    painter = new GroundPainter(data.source);
    return;
  }
  if (!painter) return;
  const pixels = painter.paint(data.area);
  scope.postMessage({ id: data.id, pixels }, [pixels.buffer]);
};
