"use client";

import { useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import type { OwnershipStatus, World } from "@/core/types";
import { MAX_SEED_LENGTH, createSeed, fingerprintWorld, normalizeSeed } from "@/core/world";
import { t } from "@/i18n";
import { requestWorld } from "@/services/worldGenerator";
import { useWorld } from "@/state/WorldProvider";
import { WorldThumbnail } from "./WorldThumbnail";

/** Bouton de la carte et fenêtre : graine du monde, aperçu et choix d'un nouveau monde. */
export function WorldDialog() {
  const { world } = useWorld();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="world-button"
        title={t.map.openWorld}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
          dialogRef.current?.showModal();
        }}
      >
        <Icon name="map" size={20} />
        <span>{t.world.seed}</span>
        <strong>{world.seed}</strong>
      </button>
      <dialog ref={dialogRef} className="world-dialog" aria-labelledby="world-title" onClose={() => setOpen(false)}>
        {open && <WorldForm onClose={() => dialogRef.current?.close()} />}
      </dialog>
    </>
  );
}

type Preview = { status: "none" | "generating" | "failed" } | { status: "ready"; world: World };

function WorldForm({ onClose }: { onClose: () => void }) {
  const { world, isSaved, begin } = useWorld();
  const [seed, setSeed] = useState(createSeed);
  const [preview, setPreview] = useState<Preview>({ status: "none" });
  const requestRef = useRef(0);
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
              onBegin={() => {
                onClose();
                begin(preview.world);
              }}
            />
          )}
        </section>
      </div>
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
