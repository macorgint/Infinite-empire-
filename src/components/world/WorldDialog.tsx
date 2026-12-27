"use client";

import { useEffect, useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import type { OwnershipStatus, World } from "@/core/types";
import { MAX_SEED_LENGTH, createSeed, fingerprintWorld, normalizeSeed } from "@/core/world";
import { t } from "@/i18n";
import { requestWorld } from "@/services/worldGenerator";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";
import { NewGameDialog } from "@/components/difficulty/DifficultyDialog";
import { WorldThumbnail } from "./WorldThumbnail";

/** Fenêtre du monde, ouverte depuis les paramètres : graine, aperçu et choix d'un nouveau monde. */
export function WorldDialog() {
  const { worldOpen, showWindow } = useGameUi();
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (worldOpen && !dialogRef.current?.open) dialogRef.current?.showModal(); }, [worldOpen]);
  return (
    <dialog ref={dialogRef} className="world-dialog" aria-labelledby="world-title" onClose={() => showWindow("worldOpen", false)}>
      {worldOpen && <WorldForm onClose={() => dialogRef.current?.close()} />}
    </dialog>
  );
}

type Preview = { status: "none" | "generating" | "failed" } | { status: "ready"; world: World };

function WorldForm({ onClose }: { onClose: () => void }) {
  const { world, isSaved, begin } = useWorld();
  const [seed, setSeed] = useState(createSeed);
  const [preview, setPreview] = useState<Preview>({ status: "none" });
  const requestRef = useRef(0);
  const [founding, setFounding] = useState<World | null>(null);
  const [fingerprint] = useState(() => fingerprintWorld(world));

  const editSeed = (value: string) => {
    requestRef.current++;
    setSeed(value);
    setPreview({ status: "none" });
  };
  const generate = async (event: SyntheticEvent) => {
    event.preventDefault();
    const request = ++requestRef.current;
    setPreview({ status: "generating" });
    let result: Preview;
    try {
      result = { status: "ready", world: await requestWorld(normalizeSeed(seed)) };
    } catch (error) {
      console.error(error);
      result = { status: "failed" };
    }
    // Une réponse tardive ne remplace pas une demande plus récente.
    if (request === requestRef.current) setPreview(result);
  };

  return (
    <>
      <header>
        <h2 id="world-title">{t.world.title}</h2>
        <button type="button" className="dialog-close" aria-label={t.world.close} onClick={onClose}>
          <Icon name="close" size={20} />
        </button>
      </header>
      <div className="world-columns">
        <section>
          <h3>{t.world.current}</h3>
          <WorldThumbnail world={world} />
          <WorldSummary world={world} fingerprint={fingerprint}>
            {isSaved ? t.world.saved : t.world.notSaved}
          </WorldSummary>
        </section>
        <section>
          <h3>{t.world.newWorld}</h3>
          <div className="world-preview" aria-live="polite">
            {preview.status === "ready" && <WorldThumbnail world={preview.world} />}
            {preview.status === "none" && <p>{t.world.newWorldHelp}</p>}
            {preview.status === "generating" && <p>{t.world.generating}</p>}
            {preview.status === "failed" && <p>{t.world.failed}</p>}
          </div>
          <form onSubmit={generate}>
            <label htmlFor="world-seed">{t.world.seed}</label>
            <div className="world-seed">
              <input
                id="world-seed"
                value={seed}
                maxLength={MAX_SEED_LENGTH}
                autoComplete="off"
                spellCheck={false}
                onChange={(event) => editSeed(event.target.value)}
              />
              <button type="button" className="action" onClick={() => editSeed(createSeed())}>
                {t.world.random}
              </button>
            </div>
            <button
              type="submit"
              className="action"
              disabled={normalizeSeed(seed) === "" || preview.status === "generating"}
            >
              {t.world.preview}
            </button>
          </form>
          {preview.status === "ready" && (
            <PreviewResult
              world={preview.world}
              currentSeed={world.seed}
              currentFingerprint={fingerprint}
              onBegin={() => setFounding(preview.world)}
            />
          )}
        </section>
      </div>
      {founding && <NewGameDialog back={t.world.close} onBack={() => setFounding(null)} onBegin={(level) => { onClose(); begin(founding, level); }} />}
    </>
  );
}

interface PreviewResultProps {
  world: World;
  currentSeed: string;
  currentFingerprint: string;
  onBegin: () => void;
}

function PreviewResult({ world, currentSeed, currentFingerprint, onBegin }: PreviewResultProps) {
  const fingerprint = fingerprintWorld(world);
  const isSame = fingerprint === currentFingerprint;
  return (
    <>
      <WorldSummary world={world} fingerprint={fingerprint}>
        {isSame ? t.world.same : t.world.different}
      </WorldSummary>
      <p className="note">{isSame ? t.world.restartWarning : t.world.foundWarning(currentSeed)}</p>
      <button type="button" className="action" onClick={onBegin}>
        {isSame ? t.world.restart : t.world.found}
      </button>
    </>
  );
}

function WorldSummary({ world, fingerprint, children }: { world: World; fingerprint: string; children: ReactNode }) {
  const count = (status: OwnershipStatus) =>
    new Set(world.provinces.filter(({ ownership }) => ownership.status === status).map(({ ownership }) => ownership.powerId)).size;
  return (
    <div className="world-summary">
      <p>
        {t.world.seed} <strong>{world.seed}</strong>
      </p>
      <p>
        {t.world.fingerprint} <strong>{fingerprint}</strong>
      </p>
      <p>{t.world.contents(world.provinces.length, world.regions.length, count("foreign"), count("independent"))}</p>
      <p className="note">{children}</p>
    </div>
  );
}
