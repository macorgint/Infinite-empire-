import { CAPITAL_NAME } from "@/core/world/capital";
import type { LivingTexts } from "../livingTexts";
import { explorationTextsFr } from "./explorationTexts";
import { familyTextsFr } from "./familyTexts";
import { technologyTextsFr } from "./technologyTexts";
import { tradeTextsFr } from "./tradeTexts";
import { nb } from "./words";

const { teamFull, teamBusy, known } = technologyTextsFr.refusals;

export const livingTextsFr: LivingTexts = {
  time: {
    label: "Temps", play: "Laisser filer le temps", pause: "Mettre en pause", paused: "En pause", waiting: "Attend votre réponse", speed: "Vitesse", speeds: { slow: "Lente", normal: "Normale", fast: "Rapide", veryFast: "Très rapide" }, pace: (seconds) => `un jour toutes les ${seconds} s`,
    date: (day, season) => `Jour ${day}, ${season}`, subdate: (year, week) => `An ${year}, semaine ${week}`, upcoming: "Ce qui vient", close: "Fermer", nothing: "Rien n'est encore prévu. Lancez des travaux, envoyez une armée ou une expédition.", in: (days) => (days === 1 ? "demain" : `dans ${days} jours`),
    kinds: { building: "Chantier", expansion: "Capitale", army: "Armée", majority: "Majorité", season: "Nouvelle saison", expedition: "Expédition", tech: "Recherche", caravan: "Caravane", contract: "Contrat", smuggling: "Clandestin", wedding: "Mariage", route: "Route commerciale", council: "Conseil des Trônes" },
    building: (name, level) => `${name}, niveau ${level}`, expansion: (level) => `${CAPITAL_NAME} atteint le niveau ${level}`, army: (land) => `Votre armée atteint ${land}`, expedition: (name) => `${name} rentre à ${CAPITAL_NAME}`, wedding: (name, partner) => `Réponse au sujet de ${name} et ${partner}`, majority: (name) => `${name} devient adulte`,
    season: (season) => `Nouvelle saison : ${season}`, council: (kingdom) => `Le Conseil vote sur ${kingdom}`, route: (town) => `La route de ${town} est prête`, alarm: "Mettre en pause à l'arrivée d'une nouvelle grave",
    help: "Le temps s'arrête quand vous mettez en pause, quand une question attend votre réponse, et quand vous quittez ou masquez cette page. Rien ne se passe en votre absence, car un navigateur ne sait pas mesurer une absence de façon sûre. Raccourcis : espace pour la pause, 1 à 4 pour la vitesse.",
  },
  refusals: { ...tradeTextsFr.refusals, ...explorationTextsFr.refusals, ...familyTextsFr.refusals, teamFull, teamBusy, known },
  journal: {
    tabs: { registry: "Nouvelles de l'empire", house: "Chronique de la maison" }, sections: "Rubriques de la chronique", filter: "Montrer", all: "Tout",
    topics: { exploration: "Exploration", family: "Familles", technology: "Technologie", trade: "Commerce", covert: "Clandestin", dynasty: "Dynastie", realm: "Royaume", city: "Villes", industry: "Industrie du Summat" },
    empty: "Rien à signaler pour le moment. Les événements s'écriront ici au fil du temps.", minor: (count) => nb(count, "nouvelle mineure", "nouvelles mineures"), season: (season, year) => `${season}, an ${year}`, day: (day) => `Jour ${day}`, open: "Regarder de plus près", unread: (count) => (count === 1 ? "1 non lue" : `${count} non lues`),
  },
};
