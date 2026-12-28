import { live } from "./language";

export const settingsTexts = live({
  title: "Settings", open: "Open the settings", close: "Close the settings", language: "Language", languageNote: "Applies at once and stays for every game on this device. Your empire is not affected. Names of people, places and in-world materials keep their original form.",
  sections: { language: "Language", graphics: "Graphics and performance", gameplay: "Gameplay", tutorial: "Tutorial", game: "Game and world" },
  quality: "Image quality", qualities: { light: { name: "Light", text: "For small machines: fewer details and no moving lights." }, standard: { name: "Standard", text: "Sharp drawings and gentle movement." }, high: { name: "High", text: "Every detail, for powerful machines." } },
  motion: "Decorative movement", motionNote: "Lights in the city model and soft map animations.", sound: "This game has no sound yet, so there is nothing to adjust.",
  aims: "Show the Imperial Advisor on the map", aimsNote: "Advice drawn from the real state of your empire. The top bar always opens it.", hints: "Contextual reminders", hintsNote: "A short explanation the first time you meet a system.",
  lessons: "Twelve practical lessons", lessonsNote: (done: number, all: number) => `${done} of ${all} completed.`, review: "Read any lesson again", start: "Start again from the first lesson", resume: "Continue the lessons", pause: "Hide the lessons", world: "World and new game", worldNote: (seed: string) => `Current world: ${seed}`, saved: "The game saves itself after each decision and each day.",
}, {
  title: "Paramètres", open: "Ouvrir les paramètres", close: "Fermer les paramètres", language: "Langue", languageNote: "S'applique tout de suite et vaut pour toutes les parties sur cet appareil. Votre empire n'est pas touché. Les noms de personnes, de lieux et de matières du monde gardent leur forme d'origine.",
  sections: { language: "Langue", graphics: "Graphismes et performances", gameplay: "Jeu", tutorial: "Tutoriel", game: "Partie et monde" },
  quality: "Qualité de l'image", qualities: { light: { name: "Légère", text: "Pour les petites machines : moins de détails et aucune lueur en mouvement." }, standard: { name: "Normale", text: "Des dessins nets et des mouvements discrets." }, high: { name: "Élevée", text: "Tous les détails, pour les machines puissantes." } },
  motion: "Mouvements décoratifs", motionNote: "Lueurs de la maquette et animations douces de la carte.", sound: "Le jeu n'a pas encore de son : il n'y a rien à régler.",
  aims: "Afficher le Conseil impérial sur la carte", aimsNote: "Des conseils tirés de l'état réel de votre empire. La barre du haut l'ouvre toujours.", hints: "Rappels contextuels", hintsNote: "Une courte explication la première fois que vous rencontrez un système.",
  lessons: "Douze leçons pratiques", lessonsNote: (done, all) => `${done} sur ${all} terminées.`, review: "Relire une leçon", start: "Reprendre depuis la première leçon", resume: "Continuer les leçons", pause: "Masquer les leçons", world: "Monde et nouvelle partie", worldNote: (seed) => `Monde actuel : ${seed}`, saved: "La partie s'enregistre toute seule après chaque décision et chaque jour.",
});
