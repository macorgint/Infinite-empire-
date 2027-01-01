import { CAPITAL_NAME } from "@/core/world/capital";
import type { DevelopmentId } from "@/core/mentor/advice";
import type { HintId, LessonId } from "@/core/types";
import { live } from "./language";

/* Accueil, leçons, aide au premier contact et développement de l'empire. */

interface Lesson { title: string; text: string; show: string; done: string }
type P = Readonly<Record<string, string>>;
const lessons: Record<LessonId, Lesson> = {
  map: { title: "Read the world map", text: "Drag to travel, scroll or pinch to zoom. The bar above changes what the map shows: Political for kingdoms and cities, Provinces for every land and its owner, then trade, armies and the rest. Select any place to learn more.", show: "Show the provinces", done: "The whole world is on this map. It changes as the kingdoms do." },
  capital: { title: "Know your capital", text: `${CAPITAL_NAME} is the heart of Nephar. Its overview shows its people, its stores, its problems and what makes it grow. Every city you own later uses this same screen.`, show: `Open ${CAPITAL_NAME}`, done: "This is your capital. Come back here often." },
  economy: { title: "Read the economy", text: "The top bar shows what you own, and the change each week below it. Cobalt pays for everything. If a number turns red, the Economy screen says why.", show: "Open the economy", done: "You can now see where every resource goes." },
  infrastructure: { title: "Build your first building", text: "Pick a building in Construction. Its sheet lists the cost, the time, the plot and the people it needs. What is missing is explained, with a link to fix it.", show: "Choose a building", done: "The builders are at work. The building will rise in the city model." },
  housing: { title: "House your people", text: "Families settle where there are free homes, food, water and work. Each kind of home welcomes certain people: ordinary homes never create nobles. This page shows births, deaths, arrivals and what holds growth back.", show: "Open people and homes", done: "When growth stops, this page says why and what to build." },
  population: { title: "Put people to work", text: "Buildings only produce with enough people in the right profession. The Workforce section shows who is free and who is missing. Assignments are automatic, and you decide what comes first.", show: "Open the workforce", done: "A city is its people. Watch for missing professions." },
  research: { title: "Start a research project", text: "Technologies unlock buildings, routes and weapons. Choose one that is ready. Your scholars then work on it while time passes.", show: "Open the technology tree", done: "Your scholars have begun." },
  industry: { title: "Feed and supply the empire", text: "Farms keep people alive, workshops turn stone and crystals into wealth. Build or raise one agricultural or industrial building.", show: "See farms and workshops", done: "Food and industry carry everything else." },
  trade: { title: "Open a trade route", text: "Choose a market on the map, then what the caravan sells and brings back. The expected profit and the risks are shown before you decide.", show: "Draw a route", done: "The caravan leaves soon. Follow it on the map." },
  expansion: { title: "Look beyond your borders", text: `Send an expedition to discover land, or found a second city on a good tile. A new city grows from a small settlement, with the same screen as ${CAPITAL_NAME}.`, show: "Plan an expedition", done: "The empire is growing." },
  dynasty: { title: "Protect the dynasty", text: "Your ruler ages. Heirs, marriages and education decide who governs next. Look at the family and the order of succession.", show: "Open the dynasty", done: "A throne without an heir is an open door." },
  politics: { title: "Speak to your neighbours", text: "Each kingdom has its own interests and memory. Establish relations with one of them. Treaties, blocs, Summat accords and agents all start there.", show: "Open diplomacy", done: "Your envoy is on the way. The rest is patience." },
};
const hints: Record<HintId, { title: string; text: string }> = {
  techTree: { title: "The technology tree", text: "Bright techniques can be started now. Select one to see what it unlocks and the shortest path to it. You can queue several." },
  workers: { title: "People and posts", text: "A post without the right profession stays empty and the building slows down. Train people in a school building, or encourage a profession in this city." },
  tradeRoute: { title: "Your first trade route", text: "Distance, duties, laws and danger change the profit. Read the estimate and its reasons before you confirm. You can stop a route at any time." },
  diplomacy: { title: "How courts decide", text: "Each proposal shows its chance and the reasons behind it. Improve the reasons first: a gift, an envoy, an embassy, or a common enemy." },
  cityModel: { title: "The living city model", text: "The model shows what is really built. Select a building to see it, or a district to add something there. Better roads, water and technology change how the city looks." },
  espionage: { title: "The price of secrets", text: "No operation is certain. A discovered agent causes a crisis with the kingdom, and may be captured. Gain coverage first, with a posted agent or an embassy." },
  blocs: { title: "Blocs", text: "A bloc unites several crowns around one purpose. Attacking one member may bring the others against you. Others can found blocs too, even against you." },
  summat: { title: "Summat as a lever", text: "Regular deliveries make a kingdom depend on you. That gives you weight, but closing the depots hurts them, feeds smugglers and can start a dispute." },
};
const developments: Record<DevelopmentId, { title: (p: P) => string; text: (p: P) => string; go: string }> = {
  foodDeficit: { title: () => "Food is running down", text: (p) => `The empire loses ${p.amount} food a week.`, go: "Build a farm" },
  waterDeficit: { title: () => "Water is running down", text: (p) => `The empire loses ${p.amount} water a week.`, go: "Build a well" },
  goldDeficit: { title: () => "The treasury is shrinking", text: (p) => `Expenses exceed income by ${p.amount} cobalt a week.`, go: "See the accounts" },
  cityNeed: { title: (p) => `${p.city} needs help`, text: (p) => p.need!, go: "Choose a building" },
  freePlots: { title: (p) => (p.count === "1" ? "1 crown plot is free" : `${p.count} crown plots are free`), text: () => `An empty plot in ${CAPITAL_NAME} gives nothing.`, go: "Choose a building" },
  peopleShort: { title: (p) => `${p.city} lacks ${p.group}`, text: (p) => `${p.count} posts stay empty and production slows down.`, go: "Train people" },
  research: { title: () => "Your scholars are idle", text: (p) => (p.count === "1" ? "1 technique can be started now." : `${p.count} techniques can be started now.`), go: "Choose a technology" },
  expandCapital: { title: () => `${CAPITAL_NAME} can grow`, text: () => "Everything is ready for the next stage: more plots and more homes.", go: "See the expansion" },
  foundCity: { title: () => "You can govern another city", text: (p) => (p.free === "1" ? "Your administration can hold 1 more." : `Your administration can hold ${p.free} more.`), go: "Choose a tile" },
  explore: { title: () => "No expedition is travelling", text: () => "Unknown lands may hold deposits, ruins and new neighbours.", go: "Plan an expedition" },
  firstRoute: { title: () => "No trade route yet", text: () => `Known markets would buy what ${CAPITAL_NAME} makes.`, go: "Draw a route" },
  firstContact: { title: (p) => `No relations with ${p.kingdom}`, text: () => "They are among your closest neighbours. Everything else needs this first step.", go: "Meet them" },
  treatyReady: { title: (p) => `${p.kingdom} would trade`, text: (p) => `They would accept a trade agreement: ${p.chance}% chance today.`, go: "Open their court" },
  accordReady: { title: (p) => `${p.kingdom} would sign for Summat`, text: () => "An accord brings a steady price and makes them need you.", go: "Prepare an accord" },
  blocInvite: { title: (p) => `${p.kingdom} invites you to a bloc`, text: () => "The invitation will not stay open forever.", go: "Read the invitation" },
  spyCrisis: { title: (p) => `${p.kingdom} demands an explanation`, text: () => "One of your operations was discovered. Silence will bring sanctions.", go: "Answer them" },
  summatPlant: { title: () => "Summ could become Summat", text: () => "Processed Summat is worth far more than the plant, and gives you weight abroad.", go: "See the industry" },
  heir: { title: () => "The throne has no heir", text: () => "Without an heir, the succession may break the empire.", go: "See the succession" },
  agents: { title: (p) => `You know little about ${p.kingdom}`, text: () => "They do not like you. An agent there would warn you.", go: "Recruit an agent" },
};

const english = {
  lessons, hints, developments,
  welcome: {
    title: "Welcome to the throne of Nephar", lead: `You rule Nephar, a kingdom between the great desert and its rivers. ${CAPITAL_NAME} is your capital.`,
    text: "You will manage its economy and population, raise buildings, farm the land, study technologies, trade, speak with foreign courts, lead armies, and guide a dynasty from one reign to the next.",
    path: "There is no single way to win and no fixed path. A short set of twelve practical lessons can show you the basics.", learn: "Show me the basics", alone: "Explore alone", back: "Back", language: "Language",
  },
  guide: { label: "First lessons", step: (count: number, all: number) => `Lesson ${count} of ${all}`, next: "Skip", carryOn: "Continue", stop: "Close the lessons", finish: "Finish" },
  hint: { label: "First time here", ok: "Understood", never: "Turn off these reminders" },
  revived: "Version 16 is here. Foreign kingdoms live by their own needs, homes decide who can settle, coloured words explain themselves, and every problem now says how to solve it. Nothing you built was changed, and a copy of your earlier game was kept.",
  deepened: "Version 15 is here. The Ages of Nephar, noble houses with lands, a marriage registry and foreign crowns. Your realm keeps everything, and its age was read from what you have already built. Open Ages of Nephar to choose its institutions.",
  enlivened: "Version 13 is here. The Imperial Advisor, stories with lasting consequences, the Imperial Chronicle and three levels of difficulty. Your game continues as Prince, which keeps its rules. You can change that in the settings. Nothing you built was changed.",
  modernised: "Version 12 is here. One screen for every city, professions, a living model, blocs, Summat accords and agents. Nothing you built was changed.",
};

export const mentorTexts = live(english, {
  lessons: {
    map: { title: "Lisez la carte du monde", text: "Glissez pour voyager, faites défiler ou pincez pour zoomer. La barre du haut change ce que la carte montre : Politique pour les royaumes et les villes, Provinces pour chaque terre et son propriétaire, puis le commerce, les armées et le reste. Sélectionnez un lieu pour en savoir plus.", show: "Montrer les provinces", done: "Le monde entier tient sur cette carte. Elle change avec les royaumes." },
    capital: { title: "Découvrez votre capitale", text: `${CAPITAL_NAME} est le cœur de Nephar. Sa vue d'ensemble montre ses habitants, ses réserves, ses problèmes et ce qui la fait grandir. Toutes vos futures villes utiliseront ce même écran.`, show: `Ouvrir ${CAPITAL_NAME}`, done: "Voici votre capitale. Revenez-y souvent." },
    economy: { title: "Lisez l'économie", text: "La barre du haut montre ce que vous possédez et, dessous, la variation de chaque semaine. Le cobalt paie tout. Si un nombre passe au rouge, l'écran Économie dit pourquoi.", show: "Ouvrir l'économie", done: "Vous savez maintenant où va chaque ressource." },
    infrastructure: { title: "Construisez un premier bâtiment", text: "Choisissez un bâtiment dans Construction. Sa fiche indique le coût, la durée, l'emplacement et les personnes nécessaires. Ce qui manque est expliqué, avec un lien pour y remédier.", show: "Choisir un bâtiment", done: "Les bâtisseurs sont à l'œuvre. Le bâtiment s'élèvera dans la maquette." },
    housing: { title: "Logez vos habitants", text: "Les familles s'installent là où il reste des logements, de la nourriture, de l'eau et du travail. Chaque sorte de logement accueille certaines personnes : un logement ordinaire ne crée jamais de nobles. Cette page montre les naissances, les décès, les arrivées et ce qui freine la croissance.", show: "Ouvrir habitants et logements", done: "Quand la croissance s'arrête, cette page dit pourquoi et quoi construire." },
    population: { title: "Donnez du travail aux habitants", text: "Un bâtiment ne produit qu'avec assez de personnes du bon métier. La rubrique Main-d'œuvre montre qui est libre et qui manque. L'affectation est automatique, et vous décidez des priorités.", show: "Ouvrir la main-d'œuvre", done: "Une ville, ce sont ses habitants. Surveillez les métiers qui manquent." },
    research: { title: "Lancez une recherche", text: "Les technologies ouvrent des bâtiments, des routes et des armes. Choisissez-en une qui est prête. Vos savants y travaillent pendant que le temps passe.", show: "Ouvrir l'arbre technologique", done: "Vos savants se sont mis au travail." },
    industry: { title: "Nourrissez et équipez l'empire", text: "Les fermes font vivre les habitants, les ateliers changent la pierre et le crystal en richesse. Construisez ou améliorez un bâtiment agricole ou industriel.", show: "Voir fermes et ateliers", done: "La nourriture et l'industrie portent tout le reste." },
    trade: { title: "Ouvrez une route commerciale", text: "Choisissez un marché sur la carte, puis ce que la caravane vend et rapporte. Le profit attendu et les risques sont affichés avant votre décision.", show: "Tracer une route", done: "La caravane part bientôt. Suivez-la sur la carte." },
    expansion: { title: "Regardez au-delà des frontières", text: `Envoyez une expédition découvrir des terres, ou fondez une deuxième ville sur une bonne case. Une nouvelle ville part d'un petit bourg, avec le même écran que ${CAPITAL_NAME}.`, show: "Préparer une expédition", done: "L'empire s'étend." },
    dynasty: { title: "Protégez la dynastie", text: "Votre souverain vieillit. Les héritiers, les mariages et l'éducation décident de la suite. Regardez la famille et l'ordre de succession.", show: "Ouvrir la dynastie", done: "Un trône sans héritier est une porte ouverte." },
    politics: { title: "Parlez à vos voisins", text: "Chaque royaume a ses intérêts et sa mémoire. Établissez des relations avec l'un d'eux. Traités, blocs, accords sur le Summat et agents commencent là.", show: "Ouvrir la diplomatie", done: "Votre émissaire est en route. Le reste est affaire de patience." },
  },
  hints: {
    techTree: { title: "L'arbre technologique", text: "Les techniques lumineuses peuvent commencer tout de suite. Choisissez-en une pour voir ce qu'elle ouvre et le chemin le plus court. Vous pouvez en mettre plusieurs en attente." },
    workers: { title: "Habitants et postes", text: "Un poste sans le bon métier reste vide et le bâtiment ralentit. Formez des personnes dans une école, ou encouragez un métier dans cette ville." },
    tradeRoute: { title: "Votre première route commerciale", text: "La distance, les droits, les lois et le danger changent le profit. Lisez l'estimation et ses raisons avant de confirmer. Une route peut s'arrêter à tout moment." },
    diplomacy: { title: "Comment les cours décident", text: "Chaque proposition montre ses chances et leurs raisons. Améliorez d'abord ces raisons : un présent, un émissaire, une ambassade ou un ennemi commun." },
    cityModel: { title: "La maquette vivante", text: "La maquette montre ce qui est réellement construit. Choisissez un bâtiment pour le voir, ou un quartier pour y ajouter quelque chose. Les routes, l'eau et la technologie changent l'allure de la ville." },
    espionage: { title: "Le prix des secrets", text: "Aucune opération n'est certaine. Un agent découvert provoque une crise avec le royaume et peut être capturé. Tissez d'abord un réseau, avec un agent en poste ou une ambassade." },
    blocs: { title: "Les blocs", text: "Un bloc unit plusieurs couronnes autour d'un même but. Attaquer un membre peut dresser les autres contre vous. D'autres peuvent fonder des blocs, même contre vous." },
    summat: { title: "Le Summat comme levier", text: "Des livraisons régulières rendent un royaume dépendant de vous. Cela vous donne du poids, mais fermer les entrepôts le blesse, nourrit la contrebande et peut ouvrir une dispute." },
  },
  developments: {
    foodDeficit: { title: () => "La nourriture baisse", text: (p) => `L'empire perd ${p.amount} de nourriture par semaine.`, go: "Construire une ferme" },
    waterDeficit: { title: () => "L'eau baisse", text: (p) => `L'empire perd ${p.amount} d'eau par semaine.`, go: "Construire un puits" },
    goldDeficit: { title: () => "Le trésor se vide", text: (p) => `Les dépenses dépassent les revenus de ${p.amount} cobalt par semaine.`, go: "Voir les comptes" },
    cityNeed: { title: (p) => `${p.city} a besoin d'aide`, text: (p) => p.need!, go: "Choisir un bâtiment" },
    freePlots: { title: (p) => (p.count === "1" ? "1 emplacement royal est libre" : `${p.count} emplacements royaux sont libres`), text: () => `Un emplacement vide à ${CAPITAL_NAME} ne rapporte rien.`, go: "Choisir un bâtiment" },
    peopleShort: { title: (p) => `Il manque des ${p.group} à ${p.city}`, text: (p) => `${p.count} postes restent vides et la production ralentit.`, go: "Former des habitants" },
    research: { title: () => "Vos savants attendent", text: (p) => (p.count === "1" ? "1 technique peut commencer maintenant." : `${p.count} techniques peuvent commencer maintenant.`), go: "Choisir une technologie" },
    expandCapital: { title: () => `${CAPITAL_NAME} peut s'agrandir`, text: () => "Tout est prêt pour l'étape suivante : plus d'emplacements et de logements.", go: "Voir l'agrandissement" },
    foundCity: { title: () => "Vous pouvez gouverner une ville de plus", text: (p) => (p.free === "1" ? "Votre administration peut en tenir 1 de plus." : `Votre administration peut en tenir ${p.free} de plus.`), go: "Choisir une case" },
    explore: { title: () => "Aucune expédition n'est en route", text: () => "Les terres inconnues cachent peut-être des gisements, des ruines et de nouveaux voisins.", go: "Préparer une expédition" },
    firstRoute: { title: () => "Aucune route commerciale", text: () => `Des marchés connus achèteraient ce que produit ${CAPITAL_NAME}.`, go: "Tracer une route" },
    firstContact: { title: (p) => `Aucune relation avec ${p.kingdom}`, text: () => "C'est l'un de vos plus proches voisins. Tout le reste demande ce premier pas.", go: "Aller à leur rencontre" },
    treatyReady: { title: (p) => `${p.kingdom} commercerait avec vous`, text: (p) => `Un accord commercial serait accepté : ${p.chance} % de chances aujourd'hui.`, go: "Ouvrir leur cour" },
    accordReady: { title: (p) => `${p.kingdom} signerait pour du Summat`, text: () => "Un accord assure un prix stable et les rend dépendants de vous.", go: "Préparer un accord" },
    blocInvite: { title: (p) => `${p.kingdom} vous invite dans un bloc`, text: () => "L'invitation ne restera pas ouverte indéfiniment.", go: "Lire l'invitation" },
    spyCrisis: { title: (p) => `${p.kingdom} exige des explications`, text: () => "L'une de vos opérations a été découverte. Le silence apportera des sanctions.", go: "Leur répondre" },
    summatPlant: { title: () => "Le Summ pourrait devenir du Summat", text: () => "Le Summat transformé vaut bien plus que la plante, et vous donne du poids à l'étranger.", go: "Voir l'industrie" },
    heir: { title: () => "Le trône n'a pas d'héritier", text: () => "Sans héritier, la succession peut briser l'empire.", go: "Voir la succession" },
    agents: { title: (p) => `Vous savez peu de choses sur ${p.kingdom}`, text: () => "Ils ne vous aiment pas. Un agent sur place vous préviendrait.", go: "Recruter un agent" },
  },
  welcome: {
    title: "Bienvenue sur le trône de Nephar", lead: `Vous régnez sur Nephar, un royaume entre le grand désert et ses fleuves. ${CAPITAL_NAME} est votre capitale.`,
    text: "Vous dirigerez son économie et sa population, élèverez des bâtiments, cultiverez la terre, étudierez des technologies, ferez du commerce, parlerez aux cours étrangères, mènerez des armées et guiderez une dynastie d'un règne à l'autre.",
    path: "Il n'existe ni victoire unique ni chemin imposé. Douze courtes leçons pratiques peuvent vous montrer les bases.", learn: "Montrez-moi les bases", alone: "Explorer sans aide", back: "Retour", language: "Langue",
  },
  guide: { label: "Premières leçons", step: (count, all) => `Leçon ${count} sur ${all}`, next: "Passer", carryOn: "Continuer", stop: "Fermer les leçons", finish: "Terminer" },
  hint: { label: "Première visite", ok: "Compris", never: "Désactiver ces rappels" },
  revived: "La version 16 est là. Les royaumes étrangers vivent selon leurs besoins, les logements décident de qui peut s'installer, les mots en couleur s'expliquent, et chaque problème dit comment le résoudre. Rien de ce que vous avez bâti n'a changé, et une copie de votre partie a été gardée.",
  deepened: "La version 15 est là. Les Âges de Nephar, des maisons nobles avec leurs terres, un registre des mariages et des couronnes étrangères. Votre royaume garde tout, et son âge se lit dans ce que vous avez déjà bâti. Ouvrez les Âges de Nephar pour choisir ses institutions.",
  enlivened: "La version 13 est là. Le Conseil impérial, des récits aux conséquences durables, la Chronique impériale et trois niveaux de difficulté. Votre partie continue en Prince, qui garde ses règles. Vous pouvez le changer dans les paramètres. Rien de ce que vous avez bâti n'a changé.",
  modernised: "La version 12 est là. Un seul écran pour toutes les villes, des métiers, une maquette vivante, des blocs, des accords sur le Summat et des agents. Rien de ce que vous avez bâti n'a changé.",
});
