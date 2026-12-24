import type { World } from "@/core/types";
import { groundSource, type GroundSource } from "./fields";
import { GroundPainter, type GroundArea } from "./GroundPainter";
import type { GroundRequest, GroundResponse } from "./ground.worker";

type Pixels = Uint8ClampedArray<ArrayBuffer>;

interface Job {
  area: GroundArea;
  resolve: (pixels: Pixels) => void;
}

interface Slot {
  worker: Worker;
  id: number | null;
}

const MAX_WORKERS = 4;

/**
 * Calcule les sols dans des processus parallèles, pour que la carte reste fluide.
 * Si le navigateur les refuse, le calcul se fait dans la page, une tuile à la fois.
 */
export class GroundPool {
  private readonly source: GroundSource;
  private readonly slots: Slot[] = [];
  private readonly jobs = new Map<number, Job>();
  private nextId = 0;
  private fallback: GroundPainter | null = null;
  private fallbackBusy = false;
  private destroyed = false;

  constructor(world: World) {
    this.source = groundSource(world);
    const cores = navigator.hardwareConcurrency || 2;
    const count = Math.min(MAX_WORKERS, Math.max(1, cores - 1));
    try {
      for (let index = 0; index < count; index++) this.slots.push(this.startWorker());
    } catch (error) {
      console.warn("Processus parallèles indisponibles : la carte sera peinte dans la page.", error);
    }
  }

  /** Vrai si une nouvelle tuile peut commencer tout de suite. */
  get isIdle(): boolean {
    return this.slots.length > 0 ? this.slots.some(({ id }) => id === null) : !this.fallbackBusy;
  }

  /** À n'appeler que si `isIdle` : la file d'attente reste chez l'appelant, qui connaît les priorités. */
  paint(area: GroundArea, resolve: (pixels: Pixels) => void): void {
    const slot = this.slots.find(({ id }) => id === null);
    if (!slot) {
      this.paintInPage({ area, resolve });
      return;
    }
    const id = this.nextId++;
    slot.id = id;
    this.jobs.set(id, { area, resolve });
    this.send(slot.worker, { kind: "paint", id, area });
  }

  destroy(): void {
    this.destroyed = true;
    for (const { worker } of this.slots) worker.terminate();
    this.slots.length = 0;
    this.jobs.clear();
  }

  private startWorker(): Slot {
    const worker = new Worker(new URL("./ground.worker.ts", import.meta.url), { type: "module" });
    const slot: Slot = { worker, id: null };
    worker.onmessage = ({ data: { id, pixels } }: MessageEvent<GroundResponse>) => {
      slot.id = null;
      const job = this.jobs.get(id);
      this.jobs.delete(id);
      job?.resolve(pixels);
    };
    worker.onerror = (event) => {
      event.preventDefault();
      console.warn("Un processus de peinture s'est arrêté.", event.message);
      worker.terminate();
      this.slots.splice(this.slots.indexOf(slot), 1);
      // Sa tuile ne doit pas être perdue.
      const job = slot.id === null ? undefined : this.jobs.get(slot.id);
      if (slot.id !== null) this.jobs.delete(slot.id);
      if (job) this.paintInPage(job);
    };
    this.send(worker, { kind: "source", source: this.source });
    return slot;
  }

  private send(worker: Worker, message: GroundRequest): void {
    worker.postMessage(message);
  }

  private paintInPage({ area, resolve }: Job): void {
    this.fallbackBusy = true;
    setTimeout(() => {
      if (this.destroyed) return;
      this.fallback ??= new GroundPainter(this.source);
      const pixels = this.fallback.paint(area);
      this.fallbackBusy = false;
      resolve(pixels);
    });
  }
}
