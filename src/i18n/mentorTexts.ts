import type { AdviceArea, DevelopmentId } from "@/core/mentor/advice";
import type { HintId, LessonId } from "@/core/types";
import { live } from "./language";

/* Accueil, leçons, aide au premier contact et développement de l'empire. */

interface Lesson { title: string; text: string; show: string; done: string }
type P = Readonly<Record<string, string>>;
const lessons: Record<LessonId, Lesson> = {
  capital: { title: "Know your capital", text: "Memses is the heart of Nephar. Its overview shows its people, its stores, its problems and what makes it grow. Every city you own later uses this same screen.", show: "Open Memses", done: "This is your capital. Come back here often." },
  economy: { title: "Read the economy", text: "The top bar shows what you own, and the change each week below it. Cobalt pays for everything. If a number turns red, the Economy screen says why.", show: "Open the economy", done: "You can now see where every resource goes." },
  infrastructure: { title: "Build your first building", text: "Pick a building in Construction. Its sheet lists the cost, the time, the plot and the people it needs. What is missing is explained, with a link to fix it.", show: "Choose a building", done: "The builders are at work. The building will rise in the city model." },
  population: { title: "Put people to work", text: "Buildings only produce with enough people in the right profession. The Workforce section shows who is free and who is missing. Assignments are automatic, and you decide what comes first.", show: "Open the workforce", done: "A city is its people. Watch for missing professions." },
  research: { title: "Start a research project", text: "Technologies unlock buildings, routes and weapons. Choose one that is ready. Your scholars then work on it while time passes.", show: "Open the technology tree", done: "Your scholars have begun." },
  industry: { title: "Feed and supply the empire", text: "Farms keep people alive, workshops turn stone and crystals into wealth. Build or raise one agricultural or industrial building.", show: "See farms and workshops", done: "Food and industry carry everything else." },
  trade: { title: "Open a trade route", text: "Choose a market on the map, then what the caravan sells and brings back. The expected profit and the risks are shown before you decide.", show: "Draw a route", done: "The caravan leaves soon. Follow it on the map." },
  expansion: { title: "Look beyond your borders", text: "Send an expedition to discover land, or found a second city on a good tile. A new city grows from a small settlement, with the same screen as Memses.", show: "Plan an expedition", done: "The empire is growing." },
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
const areas: Record<AdviceArea, string> = { economy: "Economy", infrastructure: "Infrastructure", workforce: "Workforce", technology: "Technology", expansion: "Expansion", trade: "Trade", diplomacy: "Diplomacy", dynasty: "Dynasty" };
const developments: Record<DevelopmentId, { title: (p: P) => string; text: (p: P) => string; go: string }> = {
  foodDeficit: { title: () => "Food is running down", text: (p) => `The empire loses ${p.amount} food a week.`, go: "Build a farm" },
  waterDeficit: { title: () => "Water is running down", text: (p) => `The empire loses ${p.amount} water a week.`, go: "Build a well" },
  goldDeficit: { title: () => "The treasury is shrinking", text: (p) => `Expenses exceed income by ${p.amount} cobalt a week.`, go: "See the accounts" },
  cityNeed: { title: (p) => `${p.city} needs help`, text: (p) => p.need!, go: "Choose a building" },
  freePlots: { title: (p) => (p.count === "1" ? "1 crown plot is free" : `${p.count} crown plots are free`), text: () => "An empty plot in Memses gives nothing.", go: "Choose a building" },
  peopleShort: { title: (p) => `${p.city} lacks ${p.group}`, text: (p) => `${p.count} posts stay empty and production slows down.`, go: "Train people" },
  research: { title: () => "Your scholars are idle", text: (p) => (p.count === "1" ? "1 technique can be started now." : `${p.count} techniques can be started now.`), go: "Choose a technology" },
  expandCapital: { title: () => "Memses can grow", text: () => "Everything is ready for the next stage: more plots and more homes.", go: "See the expansion" },
  foundCity: { title: () => "You can govern another city", text: (p) => (p.free === "1" ? "Your administration can hold 1 more." : `Your administration can hold ${p.free} more.`), go: "Choose a tile" },
  explore: { title: () => "No expedition is travelling", text: () => "Unknown lands may hold deposits, ruins and new neighbours.", go: "Plan an expedition" },
  firstRoute: { title: () => "No trade route yet", text: () => "Known markets would buy what Memses makes.", go: "Draw a route" },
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
  lessons, hints, areas, developments,
  welcome: {
    title: "Welcome to the throne of Nephar", lead: "You rule Nephar, a kingdom between the great desert and its rivers. Memses is your capital.",
    text: "You will manage its economy and population, raise buildings, farm the land, study technologies, trade, speak with foreign courts, lead armies, and guide a dynasty from one reign to the next.",
    path: "There is no single way to win and no fixed path. A short set of ten practical lessons can show you the basics.", learn: "Show me the basics", alone: "Explore alone", language: "Language",
  },
  guide: { label: "First lessons", step: (count: number, all: number) => `Lesson ${count} of ${all}`, next: "Skip", carryOn: "Continue", stop: "Close the lessons", finish: "Finish" },
  hint: { label: "First time here", ok: "Understood", never: "Turn off these reminders" },
  development: { title: "Empire Development", intro: "What would help the empire most today. These are suggestions, never orders.", calm: "Nothing presses. Follow your own ambition.", more: "See everything", all: "Every opportunity", count: (count: number) => (count === 1 ? "1 suggestion" : `${count} suggestions`), hide: "Close" },
  modernised: "Version 12 has reached your empire. Every city now shares one screen, with professions, a living model and clear requirements. Courts can form blocs, sign Summat accords and send agents. Nothing you built was changed.",
};

export const mentorTexts = live(english, {
  lessons: {
    capital: { title: "Découvrez votre capitale", text: "Memses est le cœur de Nephar. Sa vue d'ensemble montre ses habitants, ses réserves, ses problèmes et ce qui la fait grandir. Toutes vos futures villes utiliseront ce même écran.", show: "Ouvrir Memses", done: "Voici votre capitale. Revenez-y souvent." },
    economy: { title: "Lisez l'économie", text: "La barre du haut montre ce que vous possédez et, dessous, la variation de chaque semaine. Le cobalt paie tout. Si un nombre passe au rouge, l'écran Économie dit pourquoi.", show: "Ouvrir l'économie", done: "Vous savez maintenant où va chaque ressource." },
    infrastructure: { title: "Construisez un premier bâtiment", text: "Choisissez un bâtiment dans Construction. Sa fiche indique le coût, la durée, l'emplacement et les personnes nécessaires. Ce qui manque est expliqué, avec un lien pour y remédier.", show: "Choisir un bâtiment", done: "Les bâtisseurs sont à l'œuvre. Le bâtiment s'élèvera dans la maquette." },
    population: { title: "Donnez du travail aux habitants", text: "Un bâtiment ne produit qu'avec assez de personnes du bon métier. La rubrique Main-d'œuvre montre qui est libre et qui manque. L'affectation est automatique, et vous décidez des priorités.", show: "Ouvrir la main-d'œuvre", done: "Une ville, ce sont ses habitants. Surveillez les métiers qui manquent." },
    research: { title: "Lancez une recherche", text: "Les technologies ouvrent des bâtiments, des routes et des armes. Choisissez-en une qui est prête. Vos savants y travaillent pendant que le temps passe.", show: "Ouvrir l'arbre technologique", done: "Vos savants se sont mis au travail." },
    industry: { title: "Nourrissez et équipez l'empire", text: "Les fermes font vivre les habitants, les ateliers changent la pierre et les cristaux en richesse. Construisez ou améliorez un bâtiment agricole ou industriel.", show: "Voir fermes et ateliers", done: "La nourriture et l'industrie portent tout le reste." },
    trade: { title: "Ouvrez une route commerciale", text: "Choisissez un marché sur la carte, puis ce que la caravane vend et rapporte. Le profit attendu et les risques sont affichés avant votre décision.", show: "Tracer une route", done: "La caravane part bientôt. Suivez-la sur la carte." },
    expansion: { title: "Regardez au-delà des frontières", text: "Envoyez une expédition découvrir des terres, ou fondez une deuxième ville sur une bonne case. Une nouvelle ville part d'un petit bourg, avec le même écran que Memses.", show: "Préparer une expédition", done: "L'empire s'étend." },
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
  areas: { economy: "Économie", infrastructure: "Infrastructures", workforce: "Main-d'œuvre", technology: "Technologie", expansion: "Expansion", trade: "Commerce", diplomacy: "Diplomatie", dynasty: "Dynastie" },
  developments: {
    foodDeficit: { title: () => "La nourriture baisse", text: (p) => `L'empire perd ${p.amount} de nourriture par semaine.`, go: "Construire une ferme" },
    waterDeficit: { title: () => "L'eau baisse", text: (p) => `L'empire perd ${p.amount} d'eau par semaine.`, go: "Construire un puits" },
    goldDeficit: { title: () => "Le trésor se vide", text: (p) => `Les dépenses dépassent les revenus de ${p.amount} cobalt par semaine.`, go: "Voir les comptes" },
    cityNeed: { title: (p) => `${p.city} a besoin d'aide`, text: (p) => p.need!, go: "Choisir un bâtiment" },
    freePlots: { title: (p) => (p.count === "1" ? "1 emplacement royal est libre" : `${p.count} emplacements royaux sont libres`), text: () => "Un emplacement vide à Memses ne rapporte rien.", go: "Choisir un bâtiment" },
    peopleShort: { title: (p) => `Il manque des ${p.group} à ${p.city}`, text: (p) => `${p.count} postes restent vides et la production ralentit.`, go: "Former des habitants" },
    research: { title: () => "Vos savants attendent", text: (p) => (p.count === "1" ? "1 technique peut commencer maintenant." : `${p.count} techniques peuvent commencer maintenant.`), go: "Choisir une technologie" },
    expandCapital: { title: () => "Memses peut s'agrandir", text: () => "Tout est prêt pour l'étape suivante : plus d'emplacements et de logements.", go: "Voir l'agrandissement" },
    foundCity: { title: () => "Vous pouvez gouverner une ville de plus", text: (p) => (p.free === "1" ? "Votre administration peut en tenir 1 de plus." : `Votre administration peut en tenir ${p.free} de plus.`), go: "Choisir une case" },
    explore: { title: () => "Aucune expédition n'est en route", text: () => "Les terres inconnues cachent peut-être des gisements, des ruines et de nouveaux voisins.", go: "Préparer une expédition" },
    firstRoute: { title: () => "Aucune route commerciale", text: () => "Des marchés connus achèteraient ce que produit Memses.", go: "Tracer une route" },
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
    title: "Bienvenue sur le trône de Nephar", lead: "Vous régnez sur Nephar, un royaume entre le grand désert et ses fleuves. Memses est votre capitale.",
    text: "Vous dirigerez son économie et sa population, élèverez des bâtiments, cultiverez la terre, étudierez des technologies, ferez du commerce, parlerez aux cours étrangères, mènerez des armées et guiderez une dynastie d'un règne à l'autre.",
    path: "Il n'existe ni victoire unique ni chemin imposé. Dix courtes leçons pratiques peuvent vous montrer les bases.", learn: "Montrez-moi les bases", alone: "Explorer sans aide", language: "Langue",
  },
  guide: { label: "Premières leçons", step: (count, all) => `Leçon ${count} sur ${all}`, next: "Passer", carryOn: "Continuer", stop: "Fermer les leçons", finish: "Terminer" },
  hint: { label: "Première visite", ok: "Compris", never: "Désactiver ces rappels" },
  development: { title: "Développement de l'empire", intro: "Ce qui aiderait le plus l'empire aujourd'hui. Ce sont des conseils, jamais des ordres.", calm: "Rien ne presse. Suivez votre ambition.", more: "Tout voir", all: "Toutes les possibilités", count: (count) => (count === 1 ? "1 conseil" : `${count} conseils`), hide: "Fermer" },
  modernised: "La version 12 a rejoint votre empire. Toutes les villes partagent désormais un même écran, avec des métiers, une maquette vivante et des conditions claires. Les cours peuvent former des blocs, signer des accords sur le Summat et envoyer des agents. Rien de ce que vous avez bâti n'a changé.",
});
