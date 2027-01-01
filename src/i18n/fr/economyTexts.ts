import { CAPITAL_NAME } from "@/core/world/capital";
import type { EconomyTexts } from "../economyTexts";
import { de, semaines } from "./words";

const modifiers: EconomyTexts["modifiers"] = {
  rationing: "Rationnement de l'eau", harvestCall: "Appel aux moissons", corvee: "Corvée de pierre", festival: "Fête des lumières", charter: "Charte des marchands", hiddenSpring: "Source cachée", rockfall: "Éboulement à la carrière", demandFood: "Voisins affamés", demandStone: "Bâtisseurs à l'étranger",
  brokenChannels: "Canaux rompus", merchantDebt: "Dette envers les marchands", crystalVein: "Nouvelle veine de crystal", dustStorm: "Poussière dans les puits", fairAudit: "Comptes honnêtes", feast: "Festin des moissons", nobleExemption: "Exemption d'impôt des vieilles familles", greatWorks: "Chantier de la grande porte",
  holySeason: "Rite de l'eau profonde", newConduits: "Nouveaux conduits de pierre", austerity: "Austérité au palais", resentment: "Rancœur des vieilles familles", royalRest: "Repos du souverain", schoolOfWells: "École des Puits", openGranaries: "Greniers ouverts", patrolledRoads: "Routes surveillées", mourning: "Deuil du souverain",
  coronationJoy: "Réjouissances royales", regencyCouncil: "Conseil d'un nouveau règne", contestedThrone: "Trône contesté", goodVenture: "Part dans les caravanes",
  crystalGuild: "Cartel du crystal", cleanLedgers: "Registres assainis", openRoads: "Nouvelles routes marchandes", tariffWall: "Guerre des taxes", greatEngine: "Grande machine", greenCanals: "Canaux verts", newQuarter: "Nouveau quartier", closedGates: "Portes closes", dividedHouse: "Maison divisée", ironWill: "Règne de fer", summatStain: "Scandale du Summat", burntHall: "Salle du savoir incendiée", watchedCourt: "Cour surveillée",
};

export const economyTextsFr: EconomyTexts = {
  tabs: { overview: "Vue d'ensemble", production: "Production", population: "Population", treasury: "Trésor", market: "Marché", council: "Conseil", report: "Semaine passée" },
  sections: "Rubriques de l'économie",
  sources: {
    ...modifiers,
    fields: "Champs de la ville", cities: "Vos villes", cityNeeds: "Besoins de vos villes", cityUpkeep: "Ouvrages de vos villes", roadCare: "Routes de commerce", summatWorks: "Usines de Summat", difficulty: "Difficulté de la partie", understaffed: "Postes sans travailleurs", cityWells: "Vieux puits de la ville", oldQuarry: "Ancienne carrière", veins: "Veines de surface",
    throne: "Prestige du trône", heritage: "Ouvrages anciens de la ville", taxes: "Impôts", crownLands: "Terres de la couronne", oreSales: "Ventes de minerai et de sel", embassies: "Ambassadeurs et ambassades", tolls: "Péages des routes", boons: "Découvertes et techniques", mines: "Gisements ouverts", research: "Financement de la recherche",
    caravans: "Caravanes et comptoirs", workshops: "Ateliers des marchands", customs: "Taxe sur le commerce privé", tradeBonus: "Bonus commercial des bâtiments", routes: "Routes commerciales", season: "Saison", morale: "Humeur du peuple", thirst: "Champs assoiffés", arrears: "Équipes impayées", farming: "Terres irriguées", refining: "Meilleurs outils",
    people: "Habitants", farms: "Fermes", industry: "Carrières et ateliers", scribes: "Scribes et officiers", spoilage: "Grain gâté", evaporation: "Évaporation", ruler: "Votre souverain", court: "Cour royale", salaries: "Salaires de la cour", provinces: "Revenus des provinces", provinceCosts: "Gouvernement des provinces", armyPay: "Solde de l'armée",
    rations: "Rations de l'armée", tribute: "Tribut", reparations: "Réparations de guerre", merchants: "Caravanes qui vous évitent", nobles: "Soutien refusé par les nobles",
  },
  groups: { base: "Terre", building: "Bâtiments", bonus: "Bonus et malus", tax: "Impôts", market: "Marché", trade: "Commerce", other: "Autre", consumption: "Consommation", maintenance: "Entretien", administration: "Administration", loss: "Pertes" },
  statuses: {
    waterCrisis: { label: "Crise de l'eau", text: "La ville n'a pas assez d'eau." }, foodShortage: { label: "Pénurie de nourriture", text: "La ville n'a pas assez de nourriture." }, emptyTreasury: { label: "Trésor vide", text: "La couronne ne peut pas payer tous ses bâtiments." }, unrest: { label: "Agitation", text: "Le peuple est mécontent du trône." },
    deficit: { label: "Déficit croissant", text: "La couronne dépense plus qu'elle ne gagne." }, strained: { label: "Réserves tendues", text: "Une réserve baisse et va s'épuiser." }, stable: { label: "Économie stable", text: "Les besoins sont couverts et les comptes tiennent." }, prosperous: { label: "Empire prospère", text: "Les revenus sont solides et le peuple est content." },
  },
  alerts: {
    shortage: (resource) => `Réserves insuffisantes pour la semaine prochaine : ${resource}.`,
    running: (resource, left) => (left === 0 ? `Les dernières réserves ${de(resource)} serviront la semaine prochaine.` : `À ce rythme, les réserves ${de(resource)} seront épuisées dans ${semaines(left)}.`),
    arrears: (resource) => `Il n'y a pas assez ${de(resource)} pour payer tous les entretiens. Après deux semaines impayées, toute la production ralentit de 15 %.`,
    deficit: (resource, left) => `Le trésor perd du ${resource} chaque semaine et sera vide dans ${semaines(left)}.`,
    unrest: () => "La satisfaction est basse. Le travail ralentit et les familles hésitent à rester.",
    crowded: () => `${CAPITAL_NAME} est presque pleine. La population ne peut pas grandir sans nouveaux logements.`,
    full: (resource) => `Les réserves ${de(resource)} sont pleines. Ce que vous produisez en plus est perdu.`,
    nearlyFull: (resource) => `Les réserves ${de(resource)} sont presque pleines.`,
  },
  modifiers, weeks: semaines, resource: "Ressource", stored: "En réserve", income: "Revenus", expenses: "Dépenses", balance: "Bilan",
  week: {
    label: "Semaine", status: "État de l'empire", end: "Finir la semaine", ending: (season, week) => `Passer le reste de la semaine ${week}, ${season}`, skip: "Avancer", skipHelp: "Passe jusqu'à six semaines d'un coup et s'arrête dès que quelque chose demande votre attention.", answer: "Répondre à la dépêche", decide: "Répondre à la cour", counsel: "Répondre au conseil", story: "Poursuivre le récit", succeed: "Choisir un successeur",
    forecast: "Prévisions", forecastTitle: "Ce que la semaine prochaine apporte", closeForecast: "Fermer les prévisions", perWeek: "par semaine", after: "Après", change: "Variation", people: "Habitants", satisfaction: "Satisfaction", finishing: "Chantiers qui s'achèvent", noFinishing: "Aucun chantier ne s'achève la semaine prochaine.", more: "Toute l'économie",
  },
  overview: {
    why: "Pourquoi", remedies: "Ce que vous pouvez faire", calm: "Aucun problème en vue. Un bon moment pour investir dans quelque chose de nouveau.", objectives: "Objectifs actuels", reward: (reward) => `Récompense : ${reward}`, achieved: (count, total) => `${count} objectifs atteints sur ${total}`,
    resources: "Ressources", produced: "Produit", used: "Utilisé", net: "Net", capacity: (amount) => `sur ${amount}`, lasts: (left) => `Vide dans ${semaines(left)}`, fills: (left) => `Plein dans ${semaines(left)}`, full: "Plein", steady: "Stable", active: "En vigueur", until: (left) => `Encore ${semaines(left)}`, lasting: "Permanent",
    states: { full: "Plein", nearlyFull: "Presque plein", low: "Bientôt vide", short: "Insuffisant" },
  },
  tiers: { short: "Maintenant", medium: "Cette année", long: "Long règne" },
  objectives: {
    firstWorks: { title: "Premiers travaux", text: "Avoir quatre bâtiments terminés." }, deepWater: { title: "Eau profonde", text: "Terminer un champ de puits." }, firstTrade: { title: "Premier marché", text: "Acheter ou vendre quelque chose au marché." }, fullFields: { title: "Champs pleins", text: "Produire 180 de nourriture par semaine." },
    quarryWork: { title: "Le chant des ciseaux", text: "Produire 60 de pierre par semaine." }, bigGranary: { title: "Du pain pour les tempêtes", text: "Posséder deux niveaux de grenier." }, crystalStock: { title: "Trésor turquoise", text: "Détenir 40 crystal." }, steadyBooks: { title: "Comptes réguliers", text: "Finir huit semaines de suite en excédent." },
    growingCity: { title: "Une ville qui grandit", text: "Atteindre 10 000 habitants." }, secondCity: { title: "Ville fortifiée", text: `Développer ${CAPITAL_NAME} au niveau 2.` }, waterReserve: { title: "De l'eau pour une saison", text: "Détenir 1 500 d'eau." }, channels: { title: "Les Veines de Nephar", text: "Porter le réseau d'irrigation au niveau 2." },
    happyCity: { title: "Trône bien-aimé", text: "Atteindre 70 de satisfaction." }, prosperity: { title: "Années dorées", text: "Atteindre 55 de prospérité." }, richTreasury: { title: "Coffres profonds", text: "Détenir 4 000 cobalt." }, royalCity: { title: "Ville royale", text: `Développer ${CAPITAL_NAME} au niveau 3.` },
    weeklyIncome: { title: "Un fleuve de monnaie", text: "Gagner 400 cobalt par semaine." }, greatCity: { title: "Grande ville", text: "Atteindre 25 000 habitants." }, eternalCity: { title: "Ville éternelle", text: `Développer ${CAPITAL_NAME} au niveau 5.` },
  },
  production: {
    byResource: "D'où cela vient, où cela va", byBuilding: "Vos bâtiments", noBuildings: "Aucun bâtiment terminé pour le moment.", building: "Bâtiment", levels: "Niveaux", output: "Produit", water: "Eau utilisée", upkeep: "Entretien", supports: "Soutient la ville", total: "Net par semaine",
    note: "Chaque bonus et chaque malus s'applique une fois à la production de base. Ils ne se multiplient jamais entre eux.",
  },
  population: {
    people: "Habitants", room: (count) => `De la place pour ${count}`, rate: "Croissance par semaine", newcomers: (count) => `${count} habitants`, eats: "Nourriture mangée", drinks: "Eau bue", tax: "Impôts payés", perWeek: "par semaine", growth: "Pourquoi la ville grandit ou se vide", mood: "Ce que pensent les gens", satisfaction: "Satisfaction",
    heading: (target) => `Se dirige vers ${target}`, note: "Au-dessus de 60 de satisfaction, chacun travaille un peu mieux. En dessous, un peu moins bien.", factor: "Raison", effect: "Effet", percent: (amount) => `${amount} %`,
  },
  growth: { births: "Naissances", deaths: "Décès ordinaires", migration: "Familles qui vont et viennent", health: "Médecine et guérisseurs", employment: "Trop de gens sans travail", standards: "Qualité des logements", freeHomes: "Des logements libres attirent des familles", prosperity: "La prospérité attire des familles", satisfaction: "Humeur du peuple", stability: "Stabilité", crowding: "Les logements sont presque pleins", foodShortage: "Pénurie de nourriture", waterShortage: "Pénurie d'eau", limit: "Limite naturelle" },
  satisfaction: {
    ...modifiers, base: "Loyauté envers le trône", prosperity: "Prospérité", culture: "Culture", stability: "Stabilité", taxes: "Impôts", reserves: "Greniers bien remplis", crowding: "Logements surpeuplés", standards: "Qualité des logements", foodShortage: "Pénurie de nourriture", waterShortage: "Pénurie d'eau", arrears: "Équipes impayées", ruler: "Votre souverain", court: "Cour royale",
    legitimacy: "Légitimité du trône", reputation: "Réputation du souverain", war: "Lassitude de la guerre", realm: "Factions du royaume",
  },
  treasury: {
    reserves: "Dans le trésor", room: (count) => `De la place pour ${count}`, totalIncome: "Total des revenus", totalExpenses: "Total des dépenses", net: "Bilan net", tax: "Impôts", market: "Marché royal", trade: "Commerce et péages", other: "Autres revenus", maintenance: "Entretien des bâtiments", administration: "Administration", otherExpenses: "Autres dépenses",
    regular: "Chaque semaine", thisWeek: "Vos décisions de la semaine", opening: "Au début de la semaine", sales: "Ventes au marché", purchases: "Achats au marché", works: "Construction", decrees: "Décrets", fortune: "Événements et récompenses", realm: "Armées, provinces et diplomatie", history: "Revenus et dépenses", reservesHistory: "Réserves à la fin de chaque semaine",
    noHistory: "Finissez une semaine pour commencer l'historique.", table: "Voir les chiffres",
    health: { healthy: "Sain. Le trésor grandit chaque semaine.", even: "Équilibré. Le trésor ne grandit ni ne baisse.", draining: (left) => `Faible. À ce rythme, le trésor est vide dans ${semaines(left)}.`, empty: "En danger. La couronne ne peut pas payer tout son entretien." },
  },
  market: {
    intro: "Les prix sont en cobalt. Les marchands prennent une part de chaque échange et ne transportent qu'une certaine quantité par semaine.", price: "Prix", buyPrice: "Vous payez", sellPrice: "Vous recevez", held: "Vous détenez", left: "Reste cette semaine", leftBuySell: (buy, sell) => `achat ${buy}, vente ${sell}`,
    why: "Pourquoi ce prix", usual: (price) => `Prix habituel : ${price}`, noFactors: "C'est le prix habituel.", quantity: (name) => `Quantité : ${name}`, buy: (quantity, total) => `Acheter ${quantity} pour ${total}`, sell: (quantity, total) => `Vendre ${quantity} pour ${total}`, buyNone: "Acheter", sellNone: "Vendre", history: (name) => `Prix, semaine par semaine : ${name}`,
    noHistory: "L'historique des prix commence à la fin d'une semaine.", routes: "Routes commerciales", routesNote: "Signez un accord commercial avec un royaume, et des caravanes rapporteront chaque semaine.", couldBring: (amount) => `pourrait rapporter ${amount} par semaine`,
  },
  priceFactors: { region: "Ce que cette terre offre", stock: "Vos réserves", balance: "Votre production", event: "Événements du moment", pressure: "Vos échanges récents" },
  tradeRefusals: { quantity: "Choisissez d'abord une quantité.", limit: "Les marchands ont atteint leur limite de la semaine.", storage: "Vos réserves n'ont plus de place.", stock: "Vous n'avez plus rien à vendre.", gold: "Vous n'avez pas assez de cobalt.", treasury: "Le trésor est plein. Dépensez-en d'abord une partie." },
  council: {
    taxes: "Impôts", decrees: "Décrets", decreesNote: "Les décrets coûtent de l'influence et durent quelques semaines. Deux peuvent être en vigueur en même temps.", current: "En vigueur", choose: "Choisir", chooseNamed: (name) => `Choisir : ${name}`, issue: "Publier le décret", issueNamed: (name) => `Publier le décret : ${name}`, lasts: (count) => `Dure ${semaines(count)}`,
    satisfaction: (amount) => `${amount} de satisfaction avec le temps`, income: (amount) => `${amount} cobalt par semaine`, same: "Ce que vous avez aujourd'hui",
  },
  taxes: { low: { name: "Impôts légers", text: "Moins de revenus, un peuple plus heureux." }, fair: { name: "Impôts justes", text: "La part coutumière." }, high: { name: "Impôts lourds", text: "Plus de revenus maintenant, moins de bienveillance ensuite." } },
  decrees: { rationing: "Des hérauts scellent la moitié des fontaines. La ville boit moins et grogne.", harvestCall: "Les maçons posent leurs outils et aident aux champs.", corvee: "Les ouvriers des champs passent une saison de soirées à la carrière.", festival: "Lanternes, musique et pain gratuit dans chaque quartier.", charter: "Les caravanes obtiennent un passage sûr et le paient volontiers." },
  decreeRefusals: { active: "Déjà en vigueur", council: "Deux décrets sont déjà en vigueur." },
  report: {
    title: (season, week) => `${season}, semaine ${week}`, none: "Aucune semaine n'est encore finie. Les scribes écrivent le premier rapport au dixième jour.", opening: "Avant", closing: "Après", lost: (amount) => `${amount} perdus, réserves pleines`, missing: (amount) => `${amount} manquants`, completed: "Chantiers achevés", noCompleted: "Aucun chantier ne s'est achevé.", decisions: "Vos décisions",
    people: "Habitants", peopleChange: (before, after) => `De ${before} à ${after}`, mood: "Satisfaction", next: "Ce qu'il faut regarder ensuite",
  },
  modifier: {
    percent: (amount, resource) => `${amount} % de production ${de(resource)}`, percentIncome: (amount) => `${amount} % de revenus du marché et du commerce`, flat: (amount, resource) => `${amount} ${resource} par semaine`, satisfaction: (amount) => `${amount} satisfaction`, drinking: (amount) => `${amount} % d'eau bue`, upkeep: (amount) => `${amount} % d'entretien des bâtiments`,
    price: (amount, resource) => `${amount} % sur le prix : ${resource}`, during: (effects, count) => `${effects}, pendant ${semaines(count)}`, forever: (effects) => `${effects}, pour toujours`,
  },
  event: { later: "Décider plus tard", choices: "Votre réponse", residents: (count) => `${count} nouveaux habitants`, costs: (list) => `Coûte ${list}`, gains: (list) => `Donne ${list}`, unaffordable: (list) => `Il vous manque encore ${list}.`, nothing: "Ni coût ni gain" },
  events: {
    harvest: { title: "Une moisson généreuse", text: "Les champs en anneaux ont donné plus que les scribes ne l'avaient écrit. Des charrettes attendent devant les greniers.", choices: { store: "Tout garder", feast: "Donner un festin", sell: "Vendre aux caravanes" } },
    spring: { title: "Une source sous la roche", text: "Des terrassiers ont entendu de l'eau derrière un mur du vieux quartier. Elle pourrait abreuver la ville pendant des générations.", choices: { tap: "Creuser un vrai canal", bless: "Laisser les prêtres la bénir" } },
    caravan: { title: "Une caravane à la porte", text: "Quarante chars à voile se sont arrêtés sous les murs. Leur maître demande ce que le trône voudrait échanger.", choices: { crystals: "Acheter leur crystal", grain: "Leur vendre du grain", toll: "Ne demander que le péage" } },
    rockfall: { title: "Éboulement à la carrière", text: "Une paroi de la carrière est tombée pendant la nuit. Personne n'est blessé, mais le chemin principal est bloqué.", choices: { clear: "Payer des équipes pour déblayer", wait: "Laisser les maçons le contourner" } },
    foodDemand: { title: "Des voisins affamés", text: "La récolte a été mauvaise dans les terres voisines. Des émissaires demandent du grain, et les marchands flairent un bon prix.", choices: { stalls: "Vendre au marché", gift: "Envoyer du grain en présent" } },
    stoneDemand: { title: "Un prince bâtit", text: "Une cour étrangère élève une nouvelle salle et cherche de la bonne pierre. Son agent parle à chaque maçon de la ville.", choices: { stalls: "Vendre au marché", contract: "Signer un contrat maintenant" } },
    channels: { title: "Des canaux rompus", text: "Deux canaux d'irrigation se sont fendus dans la chaleur. L'eau se perd dans le sable et les champs pâlissent.", choices: { repair: "Les réparer tout de suite", volunteers: "Appeler des volontaires", wait: "Attendre la prochaine saison" } },
    investor: { title: "Les maisons marchandes", text: "Trois maisons de commerce proposent de travailler avec la couronne. Elles sourient beaucoup et ont apporté des contrats.", choices: { borrow: "Leur emprunter", stone: "Échanger une faveur contre de la pierre", decline: "Refuser poliment" } },
    vein: { title: "Une lumière dans le tunnel", text: "Des mineurs ont percé une grotte tapissée de crystal turquoise. Ils vibrent quand quelqu'un parle.", choices: { mine: "Ouvrir une mine durable", gather: "Ramasser ce qui se détache", sell: "Vendre la concession" } },
    pilgrims: { title: "Des pèlerins sur la route", text: "Des centaines de pèlerins suivent la première lumière jusqu'à vos portes. Ils sont fatigués, et parlent à tous ceux qu'ils croisent.", choices: { host: "Les nourrir et les abriter", fee: "Faire payer les lits" } },
    dustStorm: { title: "Poussière dans les puits", text: "Le voile de tempête s'est rapproché. Une fine poussière rouge se dépose sur chaque bassin ouvert.", choices: { cover: "Couvrir les puits de pierre", endure: "Endurer" } },
    newcomers: { title: "Des familles à la porte", text: "Des familles des terres lointaines ont entendu dire que la vie est bonne ici. Elles demandent une place dans les murs.", choices: { welcome: "Les accueillir", supply: "Les guider vers d'autres villes" } },
    vault: { title: "Un caveau scellé", text: "Des ouvriers ont trouvé une salle scellée sous le palais, avec la marque de la première dynastie sur sa porte.", choices: { treasury: "Le verser au trésor", temples: "Le donner aux temples" } },
    audit: { title: "Le scribe honnête", text: "Un jeune scribe a comparé dix ans de comptes et trouvé où la monnaie disparaît.", choices: { recover: "Récupérer l'argent perdu", reform: "Réformer tout le bureau" } },
  },
  guide: {
    label: "Guide", next: "Suivant", done: "Terminé", stop: "Fermer le guide", step: (step, total) => `Étape ${step} sur ${total}`,
    steps: {
      resources: { title: "Ce que l'empire possède", text: "La barre du haut montre vos six ressources. Le petit nombre est la variation par semaine. Le cobalt paie tout, le crystal est rare.", show: "Les comparer" },
      buildings: { title: "Construire avec un but", text: "Vous avez deux équipes et quelques emplacements libres. Puits, fermes et carrière sont de bons premiers travaux. Chaque fiche dit ce qui changera.", show: "Voir les bâtiments" },
      needs: { title: "Nourriture et eau", text: "Les habitants mangent et boivent chaque semaine. Quand la ville grandit, ses besoins aussi. Les champs demandent de l'eau eux aussi.", show: "Voir les habitants" },
      treasury: { title: "Les comptes royaux", text: "Les impôts et le commerce entrent, l'entretien et les scribes sortent. Un court déficit est acceptable s'il paie quelque chose d'utile.", show: "Ouvrir le trésor" },
      market: { title: "Échangez ce qui ne sert pas", text: "Les prix suivent vos réserves, votre terre et les nouvelles. Vendre beaucoup d'un coup fait baisser le prix quelque temps.", show: "Visiter le marché" },
      cycle: { title: "Le temps court, et vous le tenez", text: "Appuyez sur lecture, ou sur la barre d'espace, pour laisser passer les jours. Mettez en pause quand vous voulez : vous pouvez toujours construire, ordonner et tout examiner. Les réserves sont comptées tous les dix jours.", show: "Ouvrir les prévisions" },
    },
  },
  remedies: { build: (name) => `Construire ou améliorer : ${name}`, decree: (name) => `Décret : ${name}`, buy: (name) => `Acheter : ${name}`, sell: (name) => `Vendre : ${name}`, sellAny: "Vendre ce qui ne vous sert pas", tax: "Changer les impôts", expand: `Développer ${CAPITAL_NAME}` },
  preview: "Une fois terminé, chaque semaine", noPreview: "Aucun changement direct du bilan de la semaine",
};
