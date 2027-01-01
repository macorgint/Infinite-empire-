import type { CounselTexts } from "../counselTexts";

export const counselTextsFr: CounselTexts = {
  title: "Conseil impérial", open: "Ouvrir le Conseil impérial", close: "Fermer le Conseil impérial", expand: "Afficher les conseils", minimize: "Réduire le Conseil impérial", calm: "Rien ne presse. Suivez votre ambition.", more: "Entendre tout le Conseil", count: (count) => (count < 2 ? `${count} sujet` : `${count} sujets`),
  advisors: {
    economic: { name: "Conseil économique", focus: "Production, réserves, commerce et trésor", motto: "Compte deux fois, dépense une fois.", openings: { urgent: "J'ai vérifié les chiffres trois fois.", decision: "Quelqu'un attend notre signature.", warning: "Les comptes essaient de nous dire quelque chose.", opportunity: "Il y a de l'argent sur la table.", development: "Un petit placement, si je peux me permettre." } },
    military: { name: "Conseil militaire", focus: "Armées, frontières et menaces", motto: "Fait confiance aux murs, puis aux gens.", openings: { urgent: "Cela n'attendra pas demain.", decision: "Les officiers veulent un ordre.", warning: "Ce que je vois à la frontière ne me plaît pas.", opportunity: "La route est ouverte. Elle ne le restera pas.", development: "Une saison calme est une bonne saison pour s'entraîner." } },
    diplomatic: { name: "Conseil diplomatique", focus: "Cours étrangères, traités et rivalités", motto: "Ne dit jamais non avant le dessert.", openings: { urgent: "On attend une réponse, et vite.", decision: "Ils sont trop polis pour demander deux fois.", warning: "Le silence d'une cour n'est jamais vide.", opportunity: "Une lettre aujourd'hui en vaudra dix plus tard.", development: "La courtoisie ne coûte rien." } },
    scientific: { name: "Conseil scientifique", focus: "Recherche, technologie et crystal", motto: "Oublie les repas, jamais les résultats.", openings: { urgent: "Les chiffres ne laissent aucun doute.", decision: "Les savants ont besoin d'une direction.", warning: "Il y a une erreur quelque part, et elle grandit.", opportunity: "Nous en sommes à un pas. Un pas très intéressant.", development: "J'ai une théorie." } },
    royal: { name: "Conseil royal", focus: "Dynastie, légitimité et grandes maisons", motto: "Connaît tous les arbres généalogiques.", openings: { urgent: "C'est le trône lui-même qui est en jeu.", decision: "La famille se tourne vers vous.", warning: "J'entends des voix dans les couloirs.", opportunity: "Le moment est bien choisi.", development: "Un règne est fait de petits gestes." } },
  },
  why: {
    alert: {
      shortage: "La faim ou la soif gagne, l'humeur tombe, et des familles partent au bout de quelques semaines.", running: "Quand les réserves sont vides, la production ralentit et des habitants s'en vont.", arrears: "Des équipes impayées travaillent moins, partout à la fois.", deficit: "Un trésor vide arrête en même temps les travaux, les armées et les traités.",
      unrest: "Un peuple mécontent travaille moins, et sa colère nourrit toutes les autres crises.", crowded: "Sans logement, aucune famille ne peut s'installer et la croissance s'arrête.", full: "Tout ce qui est produit au-delà est perdu.", nearlyFull: "Bientôt, une part de la production sera perdue.",
    },
    realm: {
      offers: "Une proposition sans réponse expire, et les cours se souviennent d'avoir été ignorées.", siegeHome: "Une province qui tombe emporte ses revenus et ses habitants.", enemyNear: "Une province sans défense peut tomber en quelques semaines.", occupied: "Une province occupée ne paie rien et s'habitue à ses nouveaux maîtres.", hungryArmy: "Une armée affamée perd son moral avant de perdre ses hommes.",
      noCommander: "Sans commandant, l'armée se bat en dessous de sa force.", weary: "La lassitude de la guerre use la stabilité de chaque province.", peacePossible: "Chaque semaine de guerre coûte des hommes, du cobalt et de la patience.", undefended: "Des frontières faibles attirent les voisins en quête de terres.", revolt: "Une révolte laissée à elle-même peut arracher la province au royaume.",
      unrest: "Une province agitée rapporte moins, et une révolte coûte bien plus que des secours.", noGovernor: "Sans gouverneur, une province rapporte moins et rejoint plus lentement le royaume.", disloyalGovernor: "Un gouverneur amer peut entraîner la province avec lui.", overreach: "Au-delà de ce que l'administration peut suivre, chaque province devient moins stable.",
      factionCrisis: "Une faction en crise ouverte retire son soutien, son argent ou ses soldats.", factionAngry: "Le mécontentement devient une crise si rien ne change.", factionDemand: "Une demande refusée ou ignorée nourrit la rancune.", threat: "À un voisin plus fort qui ne vous aime pas, il ne manque qu'un prétexte.",
      tradePossible: "Un accord commercial rapporte et rend la guerre moins probable.", pactPossible: "Un allié fait réfléchir chaque ennemi.", firstLand: "Chaque province apporte des revenus, des soldats et de la distance entre l'ennemi et la capitale.", develop: "Une province développée rapporte davantage jusqu'à la fin de la partie.",
      neighbourCrisis: "Une cour affaiblie se souvient de qui l'a aidée, et de qui ne l'a pas fait.", vassalReady: "Une union paisible coûte moins cher qu'une guerre.",
    },
    dynasty: {
      improvement: "Chaque progrès du souverain aide tout le royaume.", suitors: "Un mariage décide des alliances et des héritiers.", single: "Sans enfants, la succession appartiendra à d'autres.", failing: "Une succession mal préparée peut briser la paix du royaume.", noHeir: "Un trône sans héritier attire toutes les ambitions.",
      heirUntrained: "L'éducation façonne le souverain de demain, et l'enfance ne revient pas.", youngHeir: "Un enfant sur le trône suppose un régent, et les régents ont des opinions.", disloyal: "Un ministre sans loyauté donne peu, et peut aider un complot.", vacant: "Chaque charge vide est un bonus que le royaume ne reçoit pas.", weakClaim: "Une légitimité faible nourrit les complots et fragilise la prochaine succession.",
    },
    growth: {
      foodDeficit: "La croissance s'arrête quand la nourriture manque, et la faim chasse les habitants.", waterDeficit: "Sans eau, habitants et champs souffrent la même semaine.", goldDeficit: "Un trésor qui baisse refusera un jour de payer.", cityNeed: "Une ville à qui il manque quelque chose grandit moins et rapporte moins.", freePlots: "Un emplacement vide vous coûte ce qu'il aurait pu rapporter.",
      peopleShort: "Un bâtiment sans les bons métiers ne donne qu'une partie de ce qu'il pourrait.", research: "Chaque semaine sans recherche est une semaine offerte à vos rivaux.", expandCapital: "Une capitale plus grande ouvre des bâtiments, des logements et des emplacements.", foundCity: "Une nouvelle ville apporte des habitants, du travail et une prise sur le pays.", explore: "On ne peut ni commercer avec l'inconnu, ni s'y préparer.",
      firstRoute: "Après l'impôt, le commerce est le revenu le plus rapide, et il attire des amis.", firstContact: "Sans relations, ni traité, ni commerce, ni avertissement.", treatyReady: "Un accord commercial rapporte et rend la guerre moins probable.", accordReady: "Un acheteur régulier paie les usines et penche de votre côté.", blocInvite: "Un bloc protège ses membres, et attend d'eux qu'ils répondent.",
      spyCrisis: "Le silence vaut un aveu, et apporte des sanctions.", summatPlant: "Vendre la plante laisse à d'autres l'essentiel de sa valeur.", heir: "Un trône sans héritier attire toutes les ambitions.", agents: "Un complot coûte moins cher à découvrir qu'à réparer.",
    },
    state: {
      plantStopped: "Une usine qui attend coûte toujours son entretien et ses ouvriers.", techFocus: "Cette technologie répond à un besoin que l'empire a aujourd'hui.", summatAffair: "Si personne ne tranche, l'affaire se réglera seule, rarement en votre faveur.", delegation: "Des acheteurs officiels paient bien et resserrent les liens entre deux royaumes.", routeProposal: "Une route proposée par une cour est plus sûre qu'une route imposée.",
      exportRisk: "Des caisses de contrebande trouvées à l'étranger deviennent un incident officiel.", rivalFriends: "Attaquer l'un reviendrait à affronter les deux.", hostileHouse: "Une grande maison hostile cherche un complot, et des alliés pour l'aider.", oldWound: "Une décision passée pèse encore ici à chaque saison. Seuls le temps ou vos soins l'apaiseront.",
      peopleFalling: "Moins d'habitants, c'est moins de bras, moins d'impôts et des ateliers vides.", slowScience: "Chaque semaine gagnée ici est une semaine prise à vos rivaux.", weakBorder: "Un voisin hostile regarde d'abord là où personne ne monte la garde.",
    },
  },
  go: {
    realm: {
      offers: "Lire les propositions", siegeHome: "Ouvrir la guerre", enemyNear: "Voir la province", occupied: "Voir la province", hungryArmy: "Rejoindre l'armée", noCommander: "Choisir un commandant", weary: "Chercher la paix", peacePossible: "Négocier la paix", undefended: "Recruter des soldats", revolt: "Agir dans la province", unrest: "Agir dans la province", noGovernor: "Nommer un gouverneur",
      disloyalGovernor: "Voir le gouverneur", overreach: "Ouvrir le gouvernement", factionCrisis: "Réunir le conseil", factionAngry: "Réunir le conseil", factionDemand: "Lire la demande", threat: "Ouvrir leur cour", tradePossible: "Ouvrir leur cour", pactPossible: "Ouvrir leur cour", firstLand: "Voir la terre", develop: "Lancer des travaux", neighbourCrisis: "Ouvrir leur cour", vassalReady: "Ouvrir leur cour",
    },
    dynasty: { improvement: "Choisir le progrès", suitors: "Rencontrer les prétendants", single: "Appeler les marieurs", failing: "Préparer la succession", noHeir: "Préparer la succession", heirUntrained: "Choisir une étude", youngHeir: "Voir la succession", disloyal: "Voir la cour", vacant: "Pourvoir la charge", weakClaim: "Voir le souverain" },
    state: { plantStopped: "Voir l'industrie", techFocus: "Voir la technologie", summatAffair: "Trancher", delegation: "Les recevoir", routeProposal: "Étudier la route", exportRisk: "Revoir les réseaux", rivalFriends: "Ouvrir leur cour", hostileHouse: "Rencontrer la maison", oldWound: "Voir sur place", peopleFalling: "Agir sur la cause", slowScience: "Lever l'obstacle", weakBorder: "Voir la province" }, economy: "Voir les comptes", city: "Ouvrir la ville",
  },
  state: {
    delegation: { title: "Des acheteurs de Summat venus de {kingdom}", text: "{merchant} souhaite acheter du Summat, officiellement." }, routeProposal: { title: "{kingdom} propose une route commerciale", text: "Leurs marchands savent déjà ce qu'ils veulent acheter." },
    exportRisk: { title: "Du Summat passe clandestinement à {kingdom}", text: "Le Summat y est interdit, et des caisses sans sceau sortent de vos usines." }, rivalFriends: { title: "{kingdom} n'est pas seul", text: "Un traité oblige {friend} à défendre {kingdom}." },
    hostileHouse: { title: "La maison {house} est hostile", text: "Cette grande maison ne cache plus ce qu'elle pense du trône." }, oldWound: { title: "{place} se souvient", text: "{legacy} : {about}" }, peopleFalling: { title: "{city} perd des habitants", text: "{amount} personnes y partent ou y meurent chaque semaine sans être remplacées. {cause}" },
    slowScience: { title: "La recherche traîne : {tech}", text: "Il reste {days} jours à ce rythme. {brake}" }, weakBorder: { title: "{place} est sans défense", text: "{kingdom} vous est hostile, tout près, et aucune de vos armées n'est à portée." },
  },
  brakes: {
    arrears: "Les savants ne sont pas payés.", team: "Une place est libre dans l'équipe de recherche, et quelqu'un pourrait la prendre.", scholar: "Personne ne tient la charge de Savant royal.", funding: "Le budget de la recherche est au plus bas.", observatory: "Un Observatoire plus grand accueillerait plus de savants.",
  },
  mainCause: (cause) => `Cause principale : ${cause}.`,
  needs: {
    crystals: "Elle soulagerait la pénurie de crystal de vos usines.", summ: "Elle augmenterait la récolte de Summ que vos usines attendent.", food: "Elle aiderait à nourrir l'empire, qui mange plus qu'il ne cultive.", water: "Elle apporterait de l'eau, qui baisse.", housing: "Elle ferait de la place dans une capitale presque pleine.",
    calm: "Elle apaiserait un peuple qui perd patience.", gold: "Elle apporterait de l'argent à un trésor qui baisse.", arms: "Elle renforcerait vos armées alors qu'un voisin est hostile.",
  },
  debates: {
    armyBudget: { title: "L'armée doit-elle coûter moins cher ?", sides: ["L'armée coûte {pay} cobalt par semaine, soit {share} % de nos revenus. Des soldats qui ne gardent rien devraient planter quelque chose.", "{kingdom} nous observe. Une armée renvoyée au printemps manque à l'automne."] },
    expansion: { title: "Prendre {land}, ou attendre ?", sides: ["{land} est libre aujourd'hui. Si nous ne la prenons pas, un autre le fera.", "{other} n'est pas encore apaisée : sa stabilité est de {stability}. Gardons les terres que nous avons avant d'en prendre d'autres."] },
    peace: { title: "La paix avec {kingdom}, ou une saison de plus ?", sides: ["Nous gagnons. Encore une saison, et {kingdom} signera tout ce que nous écrirons.", "Nous gagnons, et c'est donc la meilleure paix que nous aurons jamais. {men} familles attendent un soldat."] },
    networks: { title: "Fermer les yeux sur la contrebande ?", sides: ["{leaked} Summat sont sortis sans sceau cette saison. C'est illégal, regrettable, et très rentable pour nos marchands.", "C'est interdit à {kingdom}, et on y tient déjà le compte. Une caisse de trop, et nous aurons un incident."] },
    learning: { title: "Le laboratoire ou le temple ?", sides: ["{tech} est en cours. S'arrêter parce qu'un prêtre fronce les sourcils serait une erreur.", "Le clergé est à {satisfaction} sur 100. Un trône sans bénédiction n'est qu'une chaise."] },
  },
  tabs: { now: "Conseil", debates: "Désaccords", recent: "Événements récents", past: "Conseils passés", settings: "Réglages" }, severities: { urgent: "Urgent", decision: "En attente de votre décision", warning: "Avertissement", opportunity: "Occasion", development: "Idée" },
  reason: "Pourquoi cela compte", advice: "Conseillé", dismiss: "Mettre de côté", dismissed: "Mis de côté", resolved: "Réglé", recall: "Écouter de nouveau", since: (weeks) => `Depuis ${weeks}`, fresh: "Nouveau", vacant: "Un commis principal parle pour cette charge", speaks: (name, advisor) => `${name}, ${advisor}`,
  everyone: "Tous", noDebate: "Pour une fois, vos conseillers sont d'accord.", debateIntro: "Mêmes chiffres, conclusions différentes. C'est vous qui tranchez.", noPast: "Aucun conseil passé pour l'instant.", pastIntro: "Ce que le Conseil vous a dit, et ce qu'il en est advenu.", noRecent: "Rien qui mérite d'être raconté pour l'instant.", history: "Ouvrir la Chronique impériale",
  settings: {
    voices: "Qui a la parole", voicesNote: "Un conseiller réduit au silence ne dit plus rien, même en cas de danger.", pace: "À quel rythme", paces: { essential: { name: "L'essentiel", text: "Seulement les dangers, les avertissements et les décisions." }, regular: { name: "Régulier", text: "Les occasions aussi. Une idée laissée de côté s'efface après une saison et demie." }, everything: { name: "Tout", text: "Chaque idée, même la plus petite." } },
    panel: "Afficher le Conseil sur la carte", panelNote: "Vous pouvez toujours l'ouvrir depuis la barre du haut.",
  },
  techTitle: (name) => `À étudier : ${name}`, plantTitle: (name) => `${name} : la production est freinée`,
};
