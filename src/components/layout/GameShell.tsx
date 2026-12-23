import { GameLoader } from "@/components/game/GameLoader";
import { BottomBar } from "./BottomBar";
import { SideNav } from "./SideNav";
import { TopBar } from "./TopBar";

/** Interface HTML disposée autour de la zone de jeu Phaser. */
export function GameShell() {
  return (
    <div className="shell">
      <TopBar />
      <SideNav />
      <main className="stage" aria-label="Zone de jeu">
        <GameLoader />
      </main>
      <BottomBar />
    </div>
  );
}
