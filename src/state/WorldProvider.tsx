"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { World } from "@/core/types";
import { createSeed, createWorldIndex, type WorldIndex } from "@/core/world";
import { createRealm, type Realm } from "@/data/mock/realm";
import { t } from "@/i18n";
import { clearCampaign } from "@/services/campaignStorage";
import { requestWorld } from "@/services/worldGenerator";
import { loadWorld, saveWorld } from "@/services/worldStorage";

interface WorldState {
  world: World;
  isSaved: boolean;
  /** Vrai si la sauvegarde datait d'avant Memses et vient d'être mise à jour. */
  isMigrated: boolean;
  /** Change à chaque nouvelle partie, même dans un monde identique. */
  session: number;
}

interface GameWorld extends WorldState {
  index: WorldIndex;
  /** Données d'exemple (armées, dépêches, dynastie) placées dans ce monde. */
  realm: Realm;
  /** Efface la partie en cours et en commence une autre dans ce monde. */
  begin(world: World): void;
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
    if (saved?.kind === "world") return { world: saved.world, isSaved: true, isMigrated: false, session: 1 };
    const world = await requestWorld(saved?.seed ?? createSeed());
    return { world, isSaved: saveWorld(world), isMigrated: saved?.migrated ?? false, session: 1 };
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

  const begin = useCallback((world: World) => {
    clearCampaign();
    const isSaved = saveWorld(world);
    setState((previous) => ({ world, isSaved, isMigrated: false, session: (previous?.session ?? 0) + 1 }));
  }, []);

  const value = useMemo<GameWorld | null>(() => {
    if (!state) return null;
    const index = createWorldIndex(state.world);
    return { ...state, index, realm: createRealm(state.world, index), begin };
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
