/**
 * Seul lien entre le temps réel et le temps du jeu. Pour une progression quotidienne,
 * il suffit de changer cette durée ou d'appeler `advanceCampaign` depuis un serveur.
 */
export const MS_PER_DAY = 1_000;

const CHECK_EVERY = 250;
/** Une mise en veille de l'appareil ne fait pas passer des mois d'un coup. */
const MAX_STEP = 2_000;

/** Compte les jours tant que la page est visible ; renvoie la fonction d'arrêt. */
export function startClock(onDays: (days: number) => void): () => void {
  let last = performance.now();
  let elapsed = 0;
  const timer = setInterval(() => {
    const now = performance.now();
    if (!document.hidden) elapsed += Math.min(MAX_STEP, now - last);
    last = now;
    const days = Math.floor(elapsed / MS_PER_DAY);
    if (days === 0) return;
    elapsed -= days * MS_PER_DAY;
    onDays(days);
  }, CHECK_EVERY);
  return () => clearInterval(timer);
}
