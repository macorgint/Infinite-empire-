import { CAPITAL_NAME } from "@/core/world/capital";
import type { CourtTexts } from "../courtTexts";
import { nb, semaines } from "./words";

export const courtTextsFr: CourtTexts = {
  tabs: { courts: "Cours", blocs: "Blocs", summat: "Summat", spies: "Espionnage", council: "Conseil des Trônes", world: "Décisions du monde" },
  sections: "Rubriques de la diplomatie",
  mood: {
    title: "Ce qu'ils pensent", trust: "Confiance en votre parole", trustOf: (value) => (value >= 70 ? "Forte" : value >= 50 ? "Correcte" : value >= 30 ? "Fragile" : "Brisée"), grievances: "Griefs contre vous", ours: "Vos griefs contre eux", none: "Aucun", rivals: "Rivaux", interests: "Intérêts", decisions: "Décisions récentes",
    embassies: "Ambassades", ourEmbassy: "Votre ambassade dans leur capitale", ourAmbassador: "Votre ambassadeur", theirEmbassy: `Leur ambassade à ${CAPITAL_NAME}`, noEmbassy: "Aucune mission permanente", noContact: "Pas encore de relations officielles", contact: "Relations officielles établies", fades: (left) => `oublié dans ${semaines(left)}`,
    complain: "Déposer une plainte", complainText: "Demander au Conseil des Trônes de juger ce qu'ils ont fait.", measure: "Ce que vous demandez", file: "Déposer la plainte", expected: "Si le vote avait lieu aujourd'hui",
  },
  council: {
    intro: "Chaque trône a une voix ici, et son poids suit ses terres, sa force et ses émissaires. Chaque vote a des raisons que vous pouvez lire, et parfois changer.",
    cases: "Débats ouverts", noCase: "Aucune plainte n'est débattue.", past: "Verdicts passés", sanctions: "Mesures en vigueur", noSanction: "Aucune sanction n'est en vigueur.",
    accuses: (accuser, accused, cause) => `${accuser} accuse ${accused} : ${cause}.`, asks: (measure) => `Mesure demandée : ${measure}.`, closes: (left) => (left <= 0 ? "Le vote a lieu cette semaine." : `Vote dans ${semaines(left)}.`),
    reading: "Vers où penchent les trônes aujourd'hui", result: { adopted: "La mesure passerait", rejected: "La plainte échouerait" }, weight: (value) => `poids ${value}`, yourVoice: "Votre voix", lobby: "Parler à une cour", lobbyWith: "Cour", convince: { for: "La gagner à la plainte", against: "La tourner contre la plainte" }, swing: (points) => `Effet attendu : ${points} points d'opinion.`,
    lobbyNote: "Plus vos relations sont chaleureuses, plus vos mots comptent.", answer: "On vous accuse. Que répondez-vous ?", answered: (reply) => `Votre réponse : ${reply}.`, target: (names) => `Appliquée par ${names}.`, until: (left) => `Prend fin dans ${semaines(left)}.`, votes: "Toutes les voix", you: "Votre empire", youAccused: "votre empire",
    complaint: "Déposer une plainte", complaintText: "Vous ne pouvez accuser qu'un trône qui vous a fait du tort ou a rompu la paix.", accused: "Accusé", noTarget: "Aucun trône ne vous a donné de raison de vous plaindre.",
    summit: "Convoquer un sommet", summitText: `Invitez les trônes à ${CAPITAL_NAME}. Seules viendront les cours qui ne vous détestent pas.`, guests: (count) => (count === 0 ? "Personne ne viendrait aujourd'hui." : count === 1 ? "1 souverain viendrait." : `${count} souverains viendraient.`), topic: "Sujet", call: "Envoyer les invitations", held: (host, topic, left) => `${host} accueille un sommet sur ${topic}. Il s'ouvre dans ${semaines(left)}.`,
  },
  world: { intro: "Les cours étrangères poursuivent leurs propres buts. Voici leurs dernières décisions, avec la raison de chacune.", empty: "Les cours n'ont encore pris aucune décision notable.", lanes: "Commerce entre les autres royaumes", filter: "Montrer", all: "Tous les royaumes", more: "Voir les décisions plus anciennes" },
  digest: { title: (count) => nb(count, "nouvelle mineure", "nouvelles mineures"), open: "Lire", close: "Masquer", clear: "Effacer les nouvelles" },
  enlarged: "Le monde s'est ouvert : armées, commandants, Conseil des Trônes et routes commerciales vivent désormais sur la carte. Votre empire, votre famille, votre royaume et vos réserves sont exactement comme vous les avez laissés. Vos caravanes gardent leurs chemins et apparaissent comme des routes que vous pouvez gérer.",
  guide: {
    label: "Premiers pas en grande stratégie", done: "C'est fait. Bien joué.", skip: "Suivant", finish: "Terminer",
    steps: {
      diploMap: { title: "Lire le monde", text: "La carte a plusieurs lectures. La diplomatique montre d'un coup d'œil qui vous apprécie et qui ne vous apprécie pas.", show: "Ouvrir la carte diplomatique" },
      neighbour: { title: "Rencontrer un voisin", text: "Choisissez une province étrangère. Le panneau montre qui la gouverne, ce que pense ce souverain et ce que vous pouvez y faire.", show: "Montrer un voisin" },
      contact: { title: "Ouvrir une porte", text: "Commencez par des relations officielles ou un ambassadeur. Les traités viennent plus facilement ensuite.", show: "Ouvrir leur cour" },
      agreement: { title: "Un premier accord", text: "Proposez un accord commercial ou un pacte. Avant l'envoi, vous voyez les chances et toutes leurs raisons.", show: "Voir les propositions" },
      firstRoute: { title: "Votre première route commerciale", text: "Aucune route n'existe tant que vous ne la créez pas. Choisissez une destination sur la carte, puis les marchandises, et confirmez le prix.", show: "Créer une route" },
      foundCity: { title: "Fonder une ville", text: "Une province que vous contrôlez peut accueillir de nouvelles villes. Choisissez une case : sa couleur et ses raisons disent si l'on y vivrait bien.", show: "Choisir un lieu" },
      cityWork: { title: "Bâtir dans votre ville", text: "Logements, eau, nourriture et temples viennent d'abord. Une ville qui ne manque de rien grandit d'elle-même et change de forme sur la carte.", show: "Ouvrir la gestion de la ville" },
      summField: { title: "La plante rare", text: "Le Summ pousse sur peu de cases. La carte montre où, et chaque case explique pourquoi. Un champ ne donne que du Summ brut.", show: "Voir où pousse le Summ" },
      summatPlant: { title: "Du Summ au Summat", text: "Seule une usine de transformation unit le Summ et les cristaux en Summat. Beaucoup de royaumes l'interdisent : vérifiez leur loi avant de vendre.", show: "Ouvrir l'industrie du Summat" },
      recruits: { title: "Lever des soldats", text: "Les recrues prennent du temps à former, puis coûtent une solde et du pain chaque semaine. Le prix est affiché avant de confirmer.", show: "Ouvrir le recrutement" },
      army: { title: "Façonner une armée", text: "Les soldats se rassemblent en armée. Vous pouvez la nommer, la diviser, ou réunir deux armées dans la même province.", show: "Voir les armées" },
      commander: { title: "Choisir un commandant", text: "Le commandement change la façon dont une armée se bat, en mieux ou en pire. Le succès donne aussi de l'influence à qui commande.", show: "Voir les commandants" },
      marchOrder: { title: "Donner un ordre de marche", text: "Choisissez l'armée sur la carte, puis Déplacer, puis une province. Le chemin et sa durée apparaissent avant de décider.", show: "Montrer l'armée" },
      terrain: { title: "Le terrain et le pain", text: "Les dunes ralentissent une armée, les montagnes protègent le défenseur, et les vivres baissent loin de chez soi. La carte militaire montre qui tient chaque terre et où sont les murs.", show: "Ouvrir la carte militaire" },
      battle: { title: "Avant une bataille", text: "Pendant une guerre, choisissez une terre ennemie et étudiez d'abord la bataille. Vous comparez les deux armées et choisissez un plan. Les rapports expliquent chaque résultat.", show: "En savoir plus sur les batailles" },
      arms: { title: "Les arts de la guerre", text: "Les techniques militaires ouvrent de nouveaux régiments et un meilleur ravitaillement. Leur effet est écrit sur chaque carte.", show: "Ouvrir les technologies" },
      complaints: { title: "Le Conseil des Trônes", text: "Contrebande, traités rompus et guerres injustes peuvent être jugés. Les sanctions suivent un vote, et chaque vote a ses raisons.", show: "Ouvrir le Conseil" },
    },
  },
};
