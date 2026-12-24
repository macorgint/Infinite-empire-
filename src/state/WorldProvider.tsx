"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { World } from "@/core/types";
import { createSeed, createWorldIndex, type WorldIndex } from "@/core/world";
import { createRealm, type Realm } from "@/data/mock/realm";
import { t } from "@/i18n";
import { requestWorld } from "@/services/worldGenerator";
import { loadWorld, saveWorld } from "@/services/worldStorage";

interface WorldState {
  world: World;
  isSaved: boolean;
}

interface GameWorld extends WorldState {
  index: WorldIndex;
  /** Données d'exemple (armées, dépêches, dynastie) placées dans ce monde. */
  realm: Realm;
  /** Remplace la partie en cours par un autre monde, et le sauvegarde. */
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
    if (saved) return { world: saved, isSaved: true };
    const world = await requestWorld(createSeed());
    return { world, isSaved: saveWorld(world) };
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

  const begin = useCallback((world: World) => setState({ world, isSaved: saveWorld(world) }), []);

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
