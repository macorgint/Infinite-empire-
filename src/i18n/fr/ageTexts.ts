import type { Full } from "../language";
import type { AgeTexts } from "../ageTexts";

export const ageTextsFr: Full<AgeTexts> = {
  ages: {
    firstCrowns: {
      name: "Âge des Premières Couronnes", motto: "Une ville, un puits, et quelqu'un qui ose régner.",
      text: "Nephar commence par une poignée de trônes autour de l'eau. Memses est l'un d'eux, et personne ne lui doit encore rien.",
      technology: "L'eau, la pierre et les premiers fragments de crystal, maniés avec des gants.", architecture: "Des maisons basses en grès, un palais qui sert aussi de grenier.", politics: "Le trône connaît presque chaque plaignant par son nom.",
      military: "Des gardes qui rentrent chez eux pour la moisson.", economy: "Le troc, les puits et un bon marché.", opportunity: "Des terres libres attendent après le dernier champ.", challenge: "Une seule mauvaise saison peut vider la ville.", dynasty: "Une famille devient une dynastie le jour où quelqu'un hérite.",
    },
    greatDynasties: {
      name: "Âge des Grandes Dynasties", motto: "Les noms commencent à peser plus que les murs.",
      text: "Les familles ont appris à compter leurs ancêtres, et les cours à compter leurs alliés. Chaque mariage est désormais un message.",
      technology: "Des généalogies, des sceaux et des archives capables de prouver un droit.", architecture: "Les maisons gravent leur emblème au-dessus de la porte. La Salle des Lignées ouvre.", politics: "Les grandes maisons parlent à la cour et comptent bien être écoutées.",
      military: "Les enfants des maisons mènent les premières troupes permanentes.", economy: "Les dots et les privilèges déplacent autant de cobalt que les caravanes.", opportunity: "Un mariage ouvre des portes fermées aux émissaires.", challenge: "Chaque maison favorisée a une rivale qui l'a remarqué.", dynasty: "Les titres, les branches et les droits suivent désormais une personne toute sa vie.",
    },
    monumentalExpansion: {
      name: "Âge de l'Expansion Monumentale", motto: "Ce que nous bâtissons parlera quand nous ne le pourrons plus.",
      text: "Le royaume grandit en pierre. Les carrières travaillent la nuit, et des villes lointaines apprennent les mesures de Memses.",
      technology: "Une géométrie assez fine pour élever une salle sans pilier.", architecture: "Des voies de procession, des monuments dynastiques, des villes dessinées avant d'être habitées.", politics: "Les maçons et le temple se disputent l'honneur de signer les murs.",
      military: "Les armées gardent les chantiers aussi souvent que les frontières.", economy: "La pierre et le travail valent plus que les biens rares.", opportunity: "Les villes nouvelles s'élèvent plus vite et plus loin.", challenge: "Les grands ouvrages mangent le trésor avant de le nourrir.", dynasty: "Un monument se souvient du règne qui l'a voulu, et de celui qui n'a pas pu le finir.",
    },
    imperialConsolidation: {
      name: "Âge de la Consolidation Impériale", motto: "Une seule loi, bien des accents.",
      text: "Les provinces ne sont plus au loin. Des routes, des codes et des gouverneurs changent une collection de terres en empire.",
      technology: "Des codes provinciaux, des courriers et des mesures communes.", architecture: "La Salle des Mesures, des tribunaux et des relais de route.", politics: "Les gouverneurs gagnent du pouvoir, et les vieilles maisons en perdent.",
      military: "Des garnisons permanentes et une vraie chaîne de commandement.", economy: "Les impôts arrivent à l'heure, ce qui étonne tout le monde.", opportunity: "Une province bien tenue donne toute sa force.", challenge: "Les coutumes locales ne disparaissent pas par décret.", dynasty: "Une confédération dynastique avec une autre couronne devient pensable.",
    },
    scientificAwakening: {
      name: "Âge de l'Éveil Scientifique", motto: "Poser des questions est devenu un métier respectable.",
      text: "Les savants ne demandent plus la permission. De vieux mystères deviennent des instruments, et les temples apprennent à partager le ciel nocturne.",
      technology: "La simulation, la fabrication du crystal et l'étude des machines anciennes.", architecture: "Des Maisons de la Découverte, des observatoires, des salles de cours ouvertes.", politics: "Les familles savantes montent. Les gardiens des usages prennent des notes.",
      military: "Des ingénieurs siègent au conseil de guerre.", economy: "Les ateliers commencent à ressembler à des laboratoires.", opportunity: "Le savoir s'ouvre plus vite que jamais.", challenge: "Les vieux ateliers prennent du retard, et la tradition se sent insultée.", dynasty: "Une tête savante dans la famille vaut un général.",
    },
    advancedCivilization: {
      name: "Âge de la Civilisation Avancée", motto: "Le désert est devenu un choix.",
      text: "Le climat, l'énergie et les transports suivent des plans. Les villes pensent au confort, et les voisins pensent à rattraper leur retard.",
      technology: "Des réseaux d'énergie, des bâtiments climatiques et des réseaux impériaux.", architecture: "Des quartiers harmoniques, des tours ombragées, des jardins suspendus.", politics: "Les assemblées attendent des explications autant que des ordres.",
      military: "Moins de soldats, de meilleures machines, une plus longue portée.", economy: "L'industrie et les grands marchés se nourrissent l'un l'autre.", opportunity: "De grandes populations vivent bien, et le commerce les suit.", challenge: "Le confort a soif, et tout le monde remarque quand il s'arrête.", dynasty: "Deux couronnes qui se font confiance peuvent un jour ne faire qu'un pays.",
    },
    crystalRenaissance: {
      name: "Renaissance du Crystal", motto: "La première lumière, enfin comprise.",
      text: "Le crystal n'est plus seulement brûlé, taillé ou vendu. Nephar apprend à l'écouter, et y retrouve ses propres débuts.",
      technology: "La résonance, la conversion et l'harmonie du crystal.", architecture: "Des flèches qui gardent la lumière du soir jusqu'au matin.", politics: "Le trône parle pour une civilisation, et se fait juger comme tel.",
      military: "La Garde Radieuse se montre plus souvent qu'elle ne combat.", economy: "Le crystal porte la valeur, l'énergie et la mémoire.", opportunity: "Les autres royaumes regardent vers Memses.", challenge: "Il ne reste aucun exemple plus ancien à suivre.", dynasty: "L'arbre de la famille se lit désormais comme une histoire du monde.",
    },
  },
  institutions: {
    councilOfHouses: { name: "Conseil des Maisons", text: "Les grandes maisons gagnent un siège, et une raison de garder la paix." }, crownCourt: { name: "Cour de la Couronne", text: "Tous les honneurs passent par le palais." }, scribalOrder: { name: "Ordre des Scribes", text: "Ce qui est écrit ne se perd plus." },
    guildOfMasons: { name: "Guilde des Maçons", text: "Les bâtisseurs partagent leurs secrets avec la couronne, et avec elle seule." }, sacredEnclosures: { name: "Enceintes Sacrées", text: "Chaque ville garde un lieu où personne ne se presse." }, royalRoads: { name: "Routes Royales", text: "Les armées et les récoltes suivent les mêmes lignes droites." },
    provincialGovernors: { name: "Gouverneurs Provinciaux", text: "Les provinces se gèrent seules, et envoient la différence." }, codeOfLaws: { name: "Code des Lois", text: "La même faute a partout le même prix." }, standingHost: { name: "Armée Permanente", text: "Des soldats qui s'exercent même quand rien ne menace." },
    freeAcademies: { name: "Académies Libres", text: "Qui passe la porte peut poser une question." }, royalLaboratories: { name: "Laboratoires Royaux", text: "La couronne paie, et lit les résultats la première." }, militarySciences: { name: "Sciences Militaires", text: "Les batailles s'étudient avant de se livrer." },
    civicAssemblies: { name: "Assemblées Civiques", text: "Les villes débattent de leurs affaires, à voix haute." }, grandMarkets: { name: "Grands Marchés", text: "Les prix sont affichés, et les étrangers bienvenus." }, hiddenService: { name: "Service Caché", text: "Officiellement, il n'existe pas et n'a aucun budget." },
    crystalConcord: { name: "Concorde du Crystal", text: "Les royaumes s'accordent sur l'usage du crystal." }, eternalArchive: { name: "Archive Éternelle", text: "Tout ce que Nephar sait, gardé dans la lumière." }, radiantGuard: { name: "Garde Radieuse", text: "Elle brille, et personne ne vérifie si c'est seulement pour la parade." },
  },
  measures: {
    maturity: "Semaines dans l'âge présent", techs: "Techniques maîtrisées", keyTechs: "Techniques clés", people: "Habitants de la capitale et des villes", cities: "Villes", lands: "Provinces", works: "Niveau total des ouvrages", calm: "Satisfaction", order: "Stabilité moyenne des provinces", legitimacy: "Légitimité", line: "Personnes dans l'ordre de succession",
    army: "Soldats", treaties: "Traités en vigueur", routes: "Routes commerciales", discoveries: "Lieux étudiés et mystères avancés", monuments: "Palais, temples et monuments", prestige: "Prestige de la dynastie", knowledge: "Techniques avancées", houses: "Grandes maisons à 20 ou plus",
  },
  paths: {
    military: { name: "Par l'épée", text: "Des campagnes et des sièges ont marqué ces années." }, scholarly: { name: "Par le savoir", text: "Des découvertes et des techniques ont marqué ces années." }, diplomatic: { name: "Par la parole", text: "Des traités et des alliances ont marqué ces années." },
    commercial: { name: "Par le commerce", text: "Des routes et des marchés ont marqué ces années." }, builder: { name: "Par la pierre", text: "Des villes et de grands ouvrages ont marqué ces années." }, dynastic: { name: "Par le sang", text: "Des noces, des naissances et des successions ont marqué ces années." }, balanced: { name: "Par la patience", text: "Aucune force seule n'a marqué ces années, et aucune n'a manqué." },
  },
  reactions: { admiration: "l'admire et le dit", envy: "la félicite les dents serrées", alarm: "compte ses soldats", indifference: "ne dit rien" },
  refusals: { complete: "Les histoires de Nephar ne connaissent pas d'âge plus tardif.", needs: "L'empire ne remplit pas encore toutes les exigences.", institution: "Choisissez l'une des institutions de cet âge.", succession: "Il faut d'abord un souverain sur le trône." },
  title: "Âges de Nephar", intro: "Un âge ne s'achète pas. Il reconnaît ce que votre empire est devenu, dans tous les domaines.",
  current: "Âge présent", since: (when) => `Depuis ${when}`, next: "Âge suivant", last: "Votre empire a atteint le dernier âge que l'histoire connaisse.", progress: "Progression", ready: "Peut être proclamé", notReady: "Encore à mériter",
  foundations: "Exigé", pathsTitle: (count) => `Votre propre voie : au moins ${count} de ces points`, met: "Rempli", missing: "Manquant", keyTechs: "Techniques clés", known: "Acquise", unknown: "Pas encore acquise",
  gives: "Ce que l'âge apporte", costs: "Ce qu'il demande chaque semaine", works: "Nouveaux bâtiments", techs: "Nouvelles techniques", institution: "Institution fondatrice", chooseInstitution: "Choisissez l'institution qui portera cet âge. Une seule, et pour toujours.",
  proclaim: (age) => `Proclamer : ${age}`, ceremony: "Prix des cérémonies", consequences: "Conséquences", consequenceList: ["Les ouvrages anciens restent en place. Certains prennent du retard et produisent 12 % de moins.", "Votre plus ancien grand ouvrage devient un monument historique, source d'influence et de fierté.", "Les grandes maisons, les voisins et la famille réagiront."],
  adopt: "Fonder cette institution", inferred: "Reconnu d'après une partie plus ancienne", institutionOpen: "Cet âge attend encore son institution.",
  traits: { technology: "Savoir", architecture: "Architecture", politics: "Politique", military: "Armées", economy: "Économie", opportunity: "Chance à saisir", challenge: "Difficulté", dynasty: "Dynastie" },
  courtFactors: { knowledge: "Savoir", lands: "Provinces", cities: "Villes et routes", order: "Stabilité", ties: "Traités", trouble: "Crise", temper: "Caractère de la cour" },
  history: "Le chemin parcouru", historyEntry: (when, ruler) => (ruler ? `${when}, règne de ${ruler}` : when), monuments: "Monuments historiques", monumentEntry: (name, place) => `${name}, ${place}`, noMonuments: "Aucun ouvrage de votre empire n'est encore assez ancien.",
  realms: "Les autres royaumes", realmsText: "Chaque royaume avance à son rythme, selon ses terres, sa paix et son caractère.", ahead: "En avance sur vous", behind: "En retard sur vous", level: "Même âge que vous", unknownRealm: "Inconnu", effects: "Ce que change une différence d'âge", effectsText: "Un royaume d'un âge plus tardif combat mieux, commerce davantage et écoute moins une cour qu'il trouve démodée.",
  timeline: "Les sept âges", obsolete: "Dépassé à cet âge", obsoleteHelp: (work) => `Cet ouvrage produit 12 % de moins depuis que votre empire a changé d'âge. Mieux aujourd'hui : ${work}.`, historic: "Monument historique", dismiss: "Continuer", announced: "Un nouvel âge commence",
  entries: {
    proclaimed: { title: "{age}", text: "Le trône a proclamé un nouvel âge : {age}. Souverain : {name}. Institution fondée : {institution}. {path}" }, monument: { title: "Un monument historique : {work}", text: "Ville : {place}. Devant cet ouvrage, on baisse désormais la voix : {work} appartient à l'histoire." },
    institution: { title: "Fondation : {institution}", text: "{age} : l'institution attendue est fondée, tard mais en bon ordre." },
  },
  notes: { ready: "L'empire est prêt pour un nouvel âge : {age}. Le trône peut le proclamer." },
  news: { newAge: "{k} entre dans un nouvel âge : {age}.", reaction: "{k} apprend que Nephar a changé d'âge ({age}) : sa cour {reaction}." },
};
