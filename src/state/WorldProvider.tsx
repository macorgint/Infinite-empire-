"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { DifficultyId, World } from "@/core/types";
import { createSeed, createWorldIndex, type WorldIndex } from "@/core/world";
import { t } from "@/i18n";
import { clearCampaign } from "@/services/campaignStorage";
import { requestWorld } from "@/services/worldGenerator";
import { loadWorld, saveWorld } from "@/services/worldStorage";

interface WorldState {
  world: World;
  isSaved: boolean;
  /** Vrai si la sauvegarde datait d'avant la capitale et vient d'être mise à jour. */
  isMigrated: boolean;
  /**
   * Monde d'avant les cases, converti sans changer de géographie. `saved` : l'ancienne sauvegarde
   * est copiée puis remplacée ; `kept` : faute de place, elle reste telle quelle. Nul sinon.
   */
  conversion: "saved" | "kept" | null;
  /** Niveau choisi avec ce monde ; nul quand la partie était déjà là, ou que le joueur arrive pour la première fois. */
  difficulty: DifficultyId | null;
  /** Change à chaque nouvelle partie, même dans un monde identique. */
  session: number;
}

export interface GameWorld extends WorldState {
  index: WorldIndex;
  /** Efface la partie en cours et en commence une autre dans ce monde. */
  begin(world: World, difficulty: DifficultyId): void;
}

const WorldContext = createContext<GameWorld | null>(null);

export function useWorld(): GameWorld {
  const context = useContext(WorldContext);
  if (!context) throw new Error("useWorld doit être utilisé dans WorldProvider");
  return context;
}

let firstWorld: Promise<WorldState> | null = null;

/** Une seule fois par page, même quand React monte le composant deux fois en développement. */
function openFirstWorld(): Promise<WorldState> {
  firstWorld ??= (async () => {
    const saved = loadWorld();
    if (saved?.kind === "world") {
      // Sans copie à l'abri, l'ancienne sauvegarde reste en place : la conversion redonnera le même monde.
      const isReplaced = saved.mayReplace && saveWorld(saved.world);
      return { world: saved.world, isSaved: true, isMigrated: false, conversion: saved.isConverted ? (isReplaced ? "saved" : "kept") : null, difficulty: null, session: 1 };
    }
    const world = await requestWorld(saved?.seed ?? createSeed());
    return { world, isSaved: saveWorld(world), isMigrated: saved?.migrated ?? false, conversion: null, difficulty: null, session: 1 };
  })();
  return firstWorld;
}

/** Ouvre le monde sauvegardé, ou en crée un à la première visite. */
export function WorldProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<WorldState | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    openFirstWorld().then(
      (opened) => {
        if (!cancelled) setState(opened);
      },
      (error: unknown) => {
        console.error(error);
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const begin = useCallback((world: World, difficulty: DifficultyId) => {
    clearCampaign();
    const isSaved = saveWorld(world);
    setState((previous) => ({ world, isSaved, isMigrated: false, conversion: null, difficulty, session: (previous?.session ?? 0) + 1 }));
  }, []);

  const value = useMemo<GameWorld | null>(() => {
    if (!state) return null;
    return { ...state, index: createWorldIndex(state.world), begin };
  }, [state, begin]);

  if (!value) {
    return (
      <p className="world-loading" role={failed ? "alert" : "status"}>
        {failed ? t.map.failed : t.world.generating}
      </p>
    );
  }
  return <WorldContext value={value}>{children}</WorldContext>;
}
