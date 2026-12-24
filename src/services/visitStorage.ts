/** Dernière visite du joueur. Elle ne sert qu'à proposer le rapport royal : le jeu, lui, ne compte jamais le temps réel. */
const KEY = "infinite-empire.visit";
const ABSENCE = 4 * 60 * 60 * 1000;

export function returnsAfterAbsence(): boolean {
  try {
    const last = Number(localStorage.getItem(KEY));
    return last > 0 && Date.now() - last >= ABSENCE;
  } catch {
    return false;
  }
}

export function saveVisit(): void {
  try {
    localStorage.setItem(KEY, String(Date.now()));
  } catch {
    // Sans stockage, le rapport ne s'ouvre pas de lui-même ; rien d'autre n'en dépend.
  }
}
