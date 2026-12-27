import { CAPITAL_NAME } from "@/core/world/capital";
import type { ExplorationTexts } from "../explorationTexts";
import { jours, nb } from "./words";

/** Direction précédée de son article : « à l'est », « au sud ». */
const toward = (direction: string) => (/^(est|ouest)/.test(direction) ? `à l'${direction}` : `au ${direction}`);

export const explorationTextsFr: ExplorationTexts = {
  tabs: { expeditions: "Expéditions", discoveries: "Découvertes", mysteries: "Mystères", deposits: "Gisements" },
  sections: "Rubriques de l'exploration", expedition: "Expédition",
  roles: {
    royalExplorer: { name: "Explorateur royal", text: "Parle au nom du trône. Un quart de prestige en plus au retour." }, cartographer: { name: "Cartographe", text: "Voit une case plus loin sur toute la route." }, desertScout: { name: "Éclaireur du désert", text: "Voyage plus vite et évite le pire du désert." },
    archaeologist: { name: "Archéologue en chef", text: "Trouve les ruines cachées et apprend davantage des lieux anciens." }, researcher: { name: "Chercheur scientifique", text: "Apprend davantage de chaque lieu étudié." }, reconnaissance: { name: "Officier de reconnaissance", text: "Voit une case plus loin et se déplace vite." },
  },
  goals: {
    chart: { name: "Cartographier des terres inconnues", text: "Dépasser le bord de la carte et dessiner ce qui s'y trouve." }, prospect: { name: "Chercher des gisements", text: "Sonder une province case par case, veines rares comprises." }, study: { name: "Étudier un lieu", text: "Séjourner sur un site connu et en tirer un savoir durable." },
    scout: { name: "Observer un royaume", text: "Une connaissance exacte de sa force pendant deux saisons." }, recover: { name: "Rapporter un secret", text: "Ramener ce que garde encore un mystère déjà étudié." },
  },
  escorts: { none: "Sans escorte", guides: "Guides du désert", guards: "Gardes du palais", company: "Compagnie armée" },
  supplies: { light: "Légères", standard: "Normales", ample: "Abondantes", equipped: "Abondantes, avec équipement de terrain" },
  risks: { low: "Faible", moderate: "Modéré", high: "Élevé", extreme: "Extrême" },
  troubles: { storm: "une tempête de sable", thirst: "un manque d'eau", raiders: "des pillards", illness: "la maladie au camp", trespass: "des gardes-frontières qui voulaient voir leurs papiers", lostTrail: "une piste perdue" },
  stages: { outbound: "À l'aller", working: "À l'œuvre sur place", returning: "Sur le retour", back: "Rentrée" },
  compass: { north: "nord", northEast: "nord-est", east: "est", southEast: "sud-est", south: "sud", southWest: "sud-ouest", west: "ouest", northWest: "nord-ouest" },
  visibility: { unknown: "Inconnu", discovered: "Connu, hors de vue", visible: "En vue" },
  charted: { home: `Connu depuis la fondation de ${CAPITAL_NAME}`, patrol: "Vu par vos patrouilles", envoy: "Décrit par vos émissaires", expedition: "Cartographié par une expédition", archive: "Connu par les vieilles cartes" },
  skills: { exploration: "Exploration", intelligence: "Intelligence", survival: "Survie", leadership: "Commandement", curiosity: "Curiosité" },
  kinds: { geographical: "Géographique", historical: "Historique", scientific: "Scientifique", strategic: "Stratégique" },
  mysteryStages: { hidden: "Encore ignoré", rumoured: "Une rumeur", located: "Localisé", investigated: "Étudié", recovered: `Son secret est à ${CAPITAL_NAME}`, settled: "Résolu" },
  mysteries: {
    buriedComplex: {
      name: "Les Salles d'en dessous", rumour: "Des bergers parlent de portes dans la roche, plus vieilles que la première dynastie.",
      located: "Des couloirs droits courent sous le sable. Aucune dynastie connue n'a taillé la pierre ainsi.", investigated: "Les salles étaient un lieu de recherche. Leurs bâtisseurs mesuraient la pierre, la lumière et la patience.", recovered: `Des règles, des moules et des plans muraux sont arrivés à ${CAPITAL_NAME}. Les salles attendent votre décision.`,
      choices: { exploit: { name: "Rouvrir les ateliers", text: "Les salles servent les carrières et les raffineries." }, preserve: { name: "Les sceller et les honorer", text: "Un lieu de pèlerinage qu'aucun outil ne touchera." }, study: { name: "Les confier aux savants", text: "Chaque mur est copié avant que rien ne bouge." } },
      settled: { exploit: "Les vieux ateliers résonnent de nouveau sous les marteaux.", preserve: "Des pèlerins parcourent désormais les couloirs silencieux.", study: `Les savants de ${CAPITAL_NAME} travaillent parmi les plans anciens.` },
    },
    ancientEngine: {
      name: "La Machine tiède", rumour: "Les caravanes évitent un lieu où le sol reste tiède toute la nuit.",
      located: "Une machine de pierre noire et de cristal tire encore la chaleur des profondeurs. Personne ne sait pour qui.", investigated: "La machine change la chaleur de la terre en un courant régulier. La plupart de ses canaux sont intacts.", recovered: "Un régulateur et trois conducteurs ont été rapportés, intacts. Ils ouvrent les études d'énergie.",
      choices: { exploit: { name: "Réveiller la machine", text: "Son courant alimente les raffineries." }, preserve: { name: "La laisser dormir", text: "Sa chaleur reste une merveille partagée par tous." }, study: { name: "En prendre la mesure", text: "Comprendre le principe avant d'utiliser la machine." } },
      settled: { exploit: `La Machine tiède alimente désormais les raffineries de ${CAPITAL_NAME}.`, preserve: "La machine dort sous bonne garde, tiède comme toujours.", study: `Le principe de la machine est enseigné à ${CAPITAL_NAME}.` },
    },
    sunkenCity: {
      name: "La Ville d'en bas", rumour: "Dans les provinces lointaines, des puits renvoient parfois l'écho d'une rue.",
      located: "Des terrasses descendent sous un surplomb, bien au-delà de la portée du soleil. Elles sont vides et bien tenues.", investigated: "Des milliers de gens vivaient ici, sur une rivière cachée. Ils sont partis en bon ordre, avec leurs archives.", recovered: `Des vannes, des sceaux et des registres de maisons sont arrivés à ${CAPITAL_NAME}. La ville attend votre décision.`,
      choices: { exploit: { name: "Y installer des familles", text: "De nouveaux logements, et le commerce qui suit." }, preserve: { name: "La garder telle quelle", text: "Un souvenir commun qui apaise le royaume." }, study: { name: "Suivre la rivière cachée", text: "Apprendre comment une ville vivait avec si peu d'eau." } },
      settled: { exploit: "Des lampes brûlent de nouveau dans la Ville d'en bas.", preserve: "La Ville d'en bas est gardée exactement comme on l'a trouvée.", study: "La rivière cachée a donné sa leçon à vos ingénieurs." },
    },
    silentMonument: {
      name: "La Réponse inachevée", rumour: "Des voyageurs décrivent un monument qui, un jour par an, ne projette aucune ombre à midi.",
      located: "Une vaste structure se dresse seule, alignée sur rien que les astronomes sachent nommer.", investigated: "Le monument marque des distances. Des lignes gravées dans sa base désignent des lieux bien au-delà des routes connues.", recovered: `Les relevés de toutes ses lignes ont été posés côte à côte à ${CAPITAL_NAME}. Le monument attend votre décision.`,
      choices: { exploit: { name: "Exploiter l'anneau extérieur", text: "De belles pierres et des incrustations de cristal." }, preserve: { name: "Le déclarer sacré", text: "Tout l'empire reconnaît le signe." }, study: { name: "Lire ses distances", text: "Ses lignes guident chaque expédition à venir." } },
      settled: { exploit: `L'anneau extérieur se dresse maintenant dans les murs de ${CAPITAL_NAME}.`, preserve: "La Réponse inachevée est une terre sacrée.", study: "Les explorateurs se guident désormais sur les lignes du monument." },
    },
    sealedArchive: {
      name: "Les Archives de la patience", rumour: "Une vieille chanson compte les pas jusqu'à une bibliothèque fermée à dessein.",
      located: "Une porte sans poignée, couverte de la même phrase en neuf écritures.", investigated: "Les archives sont intactes. On les a scellées pour que personne ne les lise trop tôt.", recovered: `Les premiers rayons ont été ouverts et copiés à ${CAPITAL_NAME}. Le reste attend votre décision.`,
      choices: { exploit: { name: "Vendre des copies à l'étranger", text: "Chaque cour paiera pour les lire." }, preserve: { name: "Les enseigner lentement", text: "Les écoles y gagnent plus que les ateliers." }, study: { name: "Ouvrir tous les rayons", text: "Le plus grand cadeau jamais fait à vos savants." } },
      settled: { exploit: "Des copies des archives se vendent dans chaque capitale.", preserve: "Les archives ouvrent un rayon par an, pour les écoles.", study: "Chaque rayon des archives a été lu." },
    },
    lostRoads: {
      name: "Les Routes sous le sable", rumour: "Après les grandes tempêtes, une ligne droite apparaît un matin à travers les dunes.",
      located: "Une voie pavée repose sous le sable, assez large pour dix chariots et toujours plane.", investigated: "Les routes reliaient des villes lointaines. Des relais les jalonnent, à un jour de distance.", recovered: `Le plan de tout le réseau a été redessiné à ${CAPITAL_NAME}. Les routes attendent votre décision.`,
      choices: { exploit: { name: "Les rouvrir au commerce", text: "Les caravanes voyagent plus vite et gagnent plus." }, preserve: { name: "Les protéger comme un héritage", text: "Chaque relais devient un sanctuaire." }, study: { name: "Copier leur construction", text: "Les armées et les expéditions gagnent en vitesse." } },
      settled: { exploit: "Les caravanes roulent de nouveau sur les routes anciennes.", preserve: "Les relais sont des sanctuaires le long de la vieille voie.", study: "Vos ingénieurs bâtissent comme les anciens." },
    },
  },
  known: "Monde cartographié", progress: (tiles) => `${tiles} cases de terre cartographiées`, active: "Expéditions en cours", noneActive: "Aucune expédition ne voyage. Préparez-en une ci-dessous.", slots: (used, max) => `${used} expéditions sur ${max}`,
  prepare: "Préparer une expédition", goal: "Objectif", destination: "Destination", leader: "Chef", role: "Rôle", escort: "Escorte", supply: "Provisions",
  noTarget: { chart: "Toutes les terres accessibles sont déjà cartographiées.", prospect: "Toutes les provinces ont été sondées.", study: "Il ne reste aucun lieu connu à étudier. Cartographiez d'abord de nouvelles terres.", scout: "Aucune ville étrangère n'a encore été vue. Cartographiez de nouvelles terres ou signez un traité.", recover: "Aucun mystère étudié n'attend." },
  noLeader: "Personne n'est libre pour voyager. Il faut 35 de santé et aucune autre charge, dans la maison comme à la cour.",
  unknownLand: (direction) => `Terre inconnue ${toward(direction)}`, chosenTile: "La case choisie sur la carte", away: (distance, direction) => `${nb(distance, "case")} ${toward(direction)}`, estimate: "Estimation", days: jours,
  duration: "Durée", durationParts: (out, work, back) => `${out} à l'aller, ${work} sur place, ${back} au retour`, risk: "Risque", riskHelp: "Les ennuis retardent ou blessent. Au troisième, l'expédition doit faire demi-tour.", unknownShare: (share) => `${share} % de la route n'est pas cartographiée`,
  rewards: "Récompenses possibles",
  rewardsFor: { chart: "Carte, lieux, prestige et un peu de savoir pour la recherche.", prospect: "Tous les gisements de la province, veines rares comprises.", study: "Du savoir, du prestige et un effet durable.", scout: "Des chiffres exacts sur ce royaume, et sa ville sur la carte.", recover: "Le prochain chapitre du mystère, et une décision durable." },
  launch: "Envoyer l'expédition", recall: "Rappeler l'expédition", recallWarning: "Elle revient avec ce qu'elle sait déjà. L'objectif est perdu.", recallConfirm: "La rappeler", recallKeep: "La laisser continuer",
  homeIn: (days) => (days <= 1 ? "Rentre demain" : `Rentre dans ${days} jours`), arriveIn: (days) => (days <= 1 ? "Arrive demain" : `Arrive dans ${days} jours`), journal: "Carnet de voyage", past: "Expéditions passées", noPast: "Aucune expédition n'est encore revenue.",
  kitNote: (needed, held) => `L'équipement de terrain prend ${needed} équipements avancés dans l'entrepôt (${held} en réserve). Il rend les terres lointaines et dangereuses bien plus sûres.`,
  relicsFound: (count) => (count === 1 ? " Une relique ancienne rejoint l'entrepôt, à vendre ou à étudier." : ` ${count} reliques anciennes rejoignent l'entrepôt, à vendre ou à étudier.`), minerals: (amount) => `et ${amount} minéraux rares par semaine pour l'entrepôt`,
  summary: (tiles, sites, prestige, insight) => `Cases cartographiées : ${tiles}. Lieux trouvés : ${sites}. Prestige : ${prestige}. Savoir : ${insight}.`,
  reports: {
    left: `L'expédition quitte ${CAPITAL_NAME}.`, back: `L'expédition rentre à ${CAPITAL_NAME}.`, turned: "Trop de pertes. L'expédition fait demi-tour.", arrived: (land) => `L'objectif est atteint : ${land}.`, province: (land) => `${land} est entièrement sondée.`, site: (site) => `Découverte : ${site}.`,
    studied: (site) => `L'étude est terminée : ${site}.`, trouble: (trouble) => `Un retard à cause d'un imprévu : ${trouble}.`, mystery: (mystery, stage) => `${mystery} : ${stage.charAt(0).toLowerCase()}${stage.slice(1)}.`,
  },
  nowhere: "pleine nature", oldPlace: "un lieu ancien", deposit: (kind) => `Gisement : ${kind.toLowerCase()}`, noDiscoveries: "Rien n'a encore été trouvé. Les expéditions inscrivent leurs découvertes ici.", discoveredBy: (name, day) => `${name}, jour ${day}`, foundOn: (day) => `Jour ${day}`, studied: "Étudié", notStudied: "Peut encore être étudié", studyIt: "Envoyer une expédition d'étude", lasting: "Effet durable",
  mysteryIntro: "Six mystères anciens reposent sur cette carte. Seules des rumeurs vous parviennent tant que personne n'est allé voir.", untold: (count) => (count === 1 ? "On n'a pas encore entendu parler d'un dernier mystère." : `On n'a pas encore entendu parler de ${count} autres mystères.`),
  nextStep: { hidden: "", rumoured: "Cartographiez les terres alentour.", located: "Envoyez une expédition l'étudier.", investigated: "Envoyez une expédition rapporter son secret.", recovered: "Décidez de son sort. Le choix est définitif.", settled: "" },
  rumourArea: (distance, direction) => `Quelque part ${toward(direction)}, à environ ${distance} cases de ${CAPITAL_NAME}.`, decide: "Décider de son sort", minesIntro: "Les gisements de vos propres provinces peuvent être ouverts. Chaque gisement ouvert coûte plus cher que le précédent et produit chaque semaine.",
  mineOpen: "Ouvert", mineYield: (amount) => `${amount} par semaine`, openMine: "Ouvrir ce gisement", noDeposits: "Aucun gisement connu ne se trouve dans vos provinces.",
  uncharted: { title: "Terre inexplorée", lead: "Aucune carte de l'empire ne montre ce lieu. Ce qui s'y trouve est inconnu.", send: "Envoyer une expédition", distance: `Distance depuis ${CAPITAL_NAME}`, tip: "Terre inexplorée" },
  knowledge: "Connaissance", state: "État", knownHow: "Source", since: (day) => `jour ${day}`,
  refusals: {
    kit: "L'entrepôt doit fournir 4 équipements avancés pour un équipement de terrain.", leader: "Cette personne ne peut pas voyager pour le moment.", route: "Aucune route n'y mène.", site: "Il n'y a plus rien à faire à cet endroit.", limit: "Toutes les équipes d'expédition voyagent déjà.", tooClose: `Ce lieu est aux portes de ${CAPITAL_NAME}. Vos patrouilles le surveillent déjà.`,
    open: "Ce gisement est déjà ouvert.", unknown: "Ce gisement n'a pas encore été trouvé.", foreign: "Cette terre ne vous appartient pas.",
  },
  insight: "savoir", prestige: "prestige",
};
