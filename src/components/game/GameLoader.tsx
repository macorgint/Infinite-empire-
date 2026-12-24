"use client";

import dynamic from "next/dynamic";

/** Phaser a besoin de `window` : il n'est chargé que dans le navigateur. */
export const GameLoader = dynamic(
  () => import("./PhaserGame").then((module) => module.PhaserGame),
  {
    ssr: false,
    loading: () => <p className="stage-message">Chargement du jeu…</p>,
  },
);
