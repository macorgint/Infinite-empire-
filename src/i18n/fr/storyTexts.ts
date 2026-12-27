import type { StoryTexts } from "../storyTexts";

export const storyTextsFr: StoryTexts = {
  tales: {
    crystalConspiracy: {
      title: "La conspiration du cristal",
      stages: {
        shortage: { heading: "Des caisses vides", text: "Les cristaux se font rares, et pourtant quelqu'un achète chaque caisse qui arrive à {capital}. Les commis ne savent pas nommer l'acheteur. L'un d'eux murmure le nom de la maison {house}, puis demande qu'on l'oublie.", choices: { inquire: ["Ouvrir une enquête discrète", "Le trône envoya ses commis sur la piste des cristaux disparus."], buy: ["Acheter ce qui reste à tout prix", "Le trône racheta ses propres cristaux, et l'acheteur caché s'enhardit."], seize: ["Saisir les dépôts privés", "Les soldats vidèrent les dépôts privés de {capital}."] } },
        trail: { heading: "La piste de la maison {house}", text: "Les comptes mènent à trois entrepôts vides et à une signature. {person} parle au nom de la maison {house} et nie tout avec un grand calme. La preuve est réelle, mais elle est mince.", choices: { confront: ["Les confronter devant la cour", "Face aux comptes, la maison {house} perdit son calme.", "La maison {house} eut réponse à tout, et le trône parut ridicule."], watch: ["Les surveiller et attendre", "Le trône plaça des yeux dans les salons de la maison {house}."], share: ["Demander une part et se taire", "Le trône prit sa part du cartel du cristal et referma le dossier."] } },
        emboldened: { heading: "Le prix du silence", text: "La maison {house} ne se cache plus. Elle offre à {capital} un approvisionnement régulier en cristaux, à son prix et sous son sceau. Les petits marchands disent qu'ils n'y survivront pas.", choices: { charter: ["Leur vendre la charte", "La maison {house} reçut le monopole des cristaux, scellé par le trône."], break: ["Briser le cartel", "Le trône interdit le cartel du cristal et envoya ses officiers."], rivals: ["Financer leurs rivaux", "Le trône arma de cobalt les petits marchands, et de nouvelles routes s'ouvrirent."] } },
        judgement: { heading: "Le jour du jugement", text: "Les preuves couvrent maintenant toute une table. {person} attend dans l'antichambre, sans conseillers. Tout {capital} veut savoir si la loi atteint les grandes maisons.", choices: { trial: ["Tenir un procès public", "La maison {house} fut jugée en public, et les registres de {capital} furent assainis."], fine: ["Régler l'affaire par une lourde amende", "La maison {house} paya son amende à huis clos."], pardon: ["Leur pardonner, et être leur créancier", "Le trône pardonna à la maison {house}, qui n'a pas oublié sa dette."] } },
      },
    },
    successionCrisis: {
      title: "La question du trône",
      stages: {
        doubt: { heading: "Un nom de trop", text: "Au dîner, un convive a salué en {person} l'avenir de la dynastie. Personne ne l'a repris. On a vu sourire la maison {house}.", choices: { proclaim: ["Proclamer l'ordre de succession", "Le trône fit lire l'ordre de succession sur toutes les places."], entrust: ["Confier de vraies charges à {person}", "{person} reçut des charges dignes du sang royal."], silence: ["Ne rien dire", "Le trône laissa passer le toast, et la cour en tira ses conclusions."] } },
        bids: { heading: "Les partisans se comptent", text: "La maison {house} reçoit désormais {person} chaque semaine. Des officiers s'y rendent. Personne ne parle du trône, et c'est justement ce qui inquiète vos conseillers.", choices: { oath: ["Exiger un serment de chaque maison", "Les grandes maisons jurèrent fidélité à la lignée choisie.", "Quelques maisons trouvèrent des raisons de ne pas jurer, et chacun les compta."], estate: ["Offrir un domaine loin de la cour", "{person} accepta un domaine, et la maison {house} comprit le message."], guards: ["Placer des gardes à chaque porte", "Les gardes emplirent le palais, et les convives cessèrent de sourire."] } },
        showdown: { heading: "La chaise vide", text: "La chaise de {person} est restée vide au conseil. La maison {house} a envoyé une lettre : elle demande une promesse écrite sur le prochain règne.", choices: { exile: ["Éloigner {person}", "{person} quitta {capital} sous escorte, et la moitié de la famille suivit."], share: ["Partager le pouvoir avec {person}", "{person} prit place à côté du trône, et la maison resta unie."], council: ["Laisser un conseil des maisons trancher", "Les grandes maisons gagnèrent une voix dans la succession. Elles ne la rendront pas."] } },
      },
    },
    hiddenHand: {
      title: "La main cachée",
      stages: {
        signs: { heading: "Des sceaux copiés", text: "Un messager portait une lettre à votre sceau que vous n'avez jamais signée. La cire est bonne. L'encre vient de {kingdom}.", choices: { guard: ["Doubler la garde du palais", "La garde du palais fut doublée, et chaque lettre vérifiée."], bait: ["Préparer un faux secret", "L'appât fut pris, et il laissa une piste.", "Le faux secret fut ignoré, et les vrais continuèrent de sortir."], ignore: ["Éviter le scandale", "L'affaire fut étouffée, et les lettres continuèrent de sortir."] } },
        trail: { heading: "Un agent de {kingdom}", text: "La piste s'arrête devant un copiste des archives, payé par {kingdom} depuis trois saisons. Il demande à vous parler seul avant l'arrivée des gardes.", choices: { expose: ["Dénoncer {kingdom} devant tous", "{kingdom} fut nommé devant tous les ambassadeurs."], trade: ["Régler l'affaire en privé avec {kingdom}", "{kingdom} récupéra son copiste, et les deux cours apprirent à se parler en privé."], turn: ["Retourner le copiste", "Le copiste écrit maintenant pour Nephar, et {kingdom} ne se doute de rien.", "Le copiste s'enfuit vers {kingdom} avec un secret de plus."] } },
        breach: { heading: "Le feu aux archives", text: "Les archives de {capital} ont brûlé pendant la nuit. Les flammes étaient soigneuses : seules les cartes militaires ont disparu. Un cavalier est parti vers {kingdom} avant l'aube.", choices: { retaliate: ["Répondre de la même façon", "Une nuit plus tard, quelque chose brûla aussi à {kingdom}."], repair: ["Reconstruire et calmer la ville", "Les archives se relevèrent, et {kingdom} garda ses cartes."], demand: ["Exiger réparation de {kingdom}", "{kingdom} paya sans rien reconnaître.", "{kingdom} s'offensa vivement, et ne paya rien."] } },
      },
    },
    summatScandal: {
      title: "Le scandale du Summat",
      stages: {
        leak: { heading: "Des caisses sans sceau", text: "Des caisses de Summat sans sceau royal ont été trouvées à {kingdom}, où il est interdit. Les nœuds des cordes sont ceux de la maison {house}.", choices: { audit: ["Inspecter chaque dépôt", "Chaque dépôt de Summat fut compté, caisse par caisse."], smother: ["Payer le silence", "Le cobalt acheta quelques semaines de silence."], admit: ["Reconnaître la fuite", "Le trône reconnut la fuite avant que {kingdom} ne puisse l'accuser."] } },
        hearing: { heading: "L'audience", text: "L'émissaire de {kingdom} pose un sceau brisé sur la table et demande un nom. La maison {house} regarde le sol. Votre réponse sera répétée dans toutes les cours.", choices: { nameHouse: ["Nommer la maison {house}", "La maison {house} fut nommée, et porta toute la honte."], takeBlame: ["Assumer la faute", "Le trône assuma la faute. La maison {house} sait ce qu'elle doit."], blameAbroad: ["Accuser les contrebandiers de {kingdom}", "Le trône reprocha à {kingdom} ses propres contrebandiers, et peu de gens le crurent."] } },
        reform: { heading: "Après le scandale", text: "L'affaire est connue, et {kingdom} observe ce que vous ferez. Vos officiers apportent trois projets pour le commerce du Summat.", choices: { license: ["Donner une licence à chaque marchand", "Plus une caisse de Summat ne sort sans licence."], profit: ["Vendre plus pendant que les autres hésitent", "Pendant que les autres débattaient, les dépôts de {capital} vendaient."], study: ["Financer une étude du Summat", "Des savants furent payés pour dire ce que fait vraiment le Summat."] } },
      },
    },
    frontierRising: {
      title: "La colère de {land}",
      stages: {
        murmurs: { heading: "Volets clos", text: "À {land}, les volets se ferment quand vos officiers passent. Personne ne refuse l'impôt, mais il arrive en toute petite monnaie, comptée très lentement.", choices: { hear: ["Envoyer quelqu'un écouter", "Un émissaire passa dix jours à {land} et nota tout."], garrison: ["Renforcer la garnison", "De nouveaux soldats entrèrent à {land}."], grain: ["Ouvrir les greniers", "Les chariots de grain arrivèrent à {land} avant les émissaires."] } },
        demands: { heading: "Sept demandes", text: "Les anciens de {land} apportent sept demandes sur une seule feuille. Six sont raisonnables. La septième veut que {land} nomme ses propres juges.", choices: { charter: ["Accorder une charte", "{land} reçut une charte, et prêta serment sur elle."], refuse: ["Refuser les sept", "Les sept demandes furent rendues sans être ouvertes."], hostages: ["Garder les anciens comme invités", "Les anciens de {land} restèrent à {capital}, sans l'avoir choisi."] } },
        night: { heading: "La nuit des torches", text: "La maison de l'impôt de {land} brûle. La foule s'est arrêtée devant la garnison, sans savoir que faire ensuite. Le capitaine non plus.", choices: { pardon: ["Pardonner à ceux qui rentrent chez eux", "La foule de {land} rentra chez elle, pardonnée avant le matin."], sword: ["Dégager les rues", "Les rues de {land} furent dégagées par la force. On s'y souvient encore des noms."], divide: ["Acheter les meneurs, un par un", "Les meneurs de {land} reçurent des charges, un par un, et se turent."] } },
      },
    },
    greatBreakthrough: {
      title: "Une lueur dans l'atelier",
      stages: {
        anomaly: { heading: "L'aiguille qui bougea", text: "{person} n'a pas dormi depuis deux jours. Une aiguille a bougé dans une pièce scellée, et elle a bougé encore quand on le lui a demandé. Les prêtres veulent fermer la pièce.", choices: { fund: ["Financer les recherches", "Le trône paya une salle plus grande et des murs plus épais."], caution: ["Demander d'autres preuves", "{person} dut tout recommencer, lentement."], temple: ["Fermer la pièce", "Les prêtres scellèrent la pièce, avec l'aiguille à l'intérieur."] } },
        trial: { heading: "Le grand essai", text: "La machine remplit maintenant une salle entière. {person} la croit prête. Les assistants commencent à se tenir près de la porte.", choices: { push: ["Lancer l'essai", "La machine tourna jusqu'à l'aube, et rien ne fut plus pareil.", "La salle brûla, et trois ans de notes avec elle."], slow: ["Avancer pas à pas", "L'essai se fit par petites étapes, et personne ne fut blessé."], close: ["Arrêter les travaux", "Les travaux de {person} furent arrêtés le dernier jour."] } },
        harvest: { heading: "À quoi cela sert", text: "Cela marche. Paysans, généraux et savants l'ont tous réclamée le même matin. {person} n'en a qu'une, et le temps d'en construire pour l'un d'eux.", choices: { fields: ["La donner aux champs", "La découverte alla aux canaux, et les champs verdirent."], forges: ["La donner aux forges", "La découverte alla aux forges, qui ne dorment plus."], open: ["La partager avec tous", "Les plans furent copiés et donnés à qui les demandait."] } },
      },
    },
    rivalThrone: {
      title: "L'orgueil de {kingdom}",
      stages: {
        snub: { heading: "Une place trop basse", text: "Lors d'un festin à {kingdom}, votre émissaire fut assis plus bas que les marchands de vin. Ce n'était pas une erreur. Toute la salle regardait {capital}.", choices: { answer: ["Rendre l'affront", "L'émissaire suivant de {kingdom} dîna debout."], gift: ["Envoyer un présent splendide", "Un présent splendide partit pour {kingdom}, et des excuses en revinrent."], ignore: ["Rester au-dessus de cela", "Nephar ne dit rien, et certains y virent de la sagesse."] } },
        contest: { heading: "La rivalité", text: "{kingdom} annonce la plus belle fête de son temps. Des artistes de {capital} y sont invités, payés deux fois leur prix.", choices: { patron: ["Payer les artistes pour qu'ils restent", "Les artistes restèrent à {capital}, et leurs chansons aussi."], games: ["Les défier aux jeux", "Nephar gagna les jeux à {kingdom}, et même ses rivaux applaudirent.", "Nephar perdit les jeux à {kingdom}, devant une très grande foule."], yield: ["Leur laisser l'honneur", "L'honneur du siècle fut laissé à {kingdom}, qui en fut surpris, et touché."] } },
        reckoning: { heading: "Deux couronnes, une route", text: "Les souverains doivent maintenant se rencontrer à la frontière. {kingdom} demande si vous venez en rival, en ami ou en marchand.", choices: { feud: ["En rival", "La querelle avec {kingdom} devint une tradition du royaume."], friendship: ["En ami", "Les rivaux partagèrent un repas, et {kingdom} devint un ami du royaume."], wager: ["En marchand", "L'orgueil fut échangé contre des routes ouvertes entre les deux royaumes."] } },
      },
    },
    tariffWar: {
      title: "La guerre des taxes",
      stages: {
        tariffs: { heading: "Un nouveau droit", text: "{kingdom} taxe désormais chaque chariot venu de Nephar. La lettre parle de protéger les métiers honnêtes. Les marchands de {capital} parlent plus franchement.", choices: { match: ["Les taxer en retour", "Nephar répondit par une taxe à son tour."], envoys: ["Envoyer des négociateurs", "Des négociateurs partirent pour {kingdom} avec de longs tableaux de chiffres."], absorb: ["Aider les marchands à payer", "La couronne paya la taxe à la place de ses marchands."] } },
        squeeze: { heading: "Des entrepôts pleins", text: "Les marchandises s'entassent des deux côtés de la frontière. {kingdom} semble attendre que vous cédiez. Ses propres marchands commencent à se plaindre.", choices: { redirect: ["Trouver d'autres marchés", "Les caravanes se détournèrent de {kingdom} et trouvèrent d'autres routes."], crack: ["Tenir jusqu'à ce qu'ils cèdent", "{kingdom} céda le premier, et demanda à parler.", "{capital} souffrit plus que {kingdom}, et tout le monde le savait."], yield: ["Baisser vos taxes les premiers", "{capital} baissa ses taxes la première. {kingdom} vous remercia un peu trop chaleureusement."] } },
        settlement: { heading: "La table de la paix", text: "Les deux camps veulent en finir. Les émissaires de {kingdom} proposent un accord durable. Vos nobles préféreraient présenter une facture.", choices: { treaty: ["Signer un accord durable", "La guerre des taxes finit par des routes ouvertes vers {kingdom}."], indemnity: ["Exiger une indemnité", "{kingdom} paya l'indemnité et garda le reçu."], handshake: ["Se serrer la main sans rien signer", "Les taxes baissèrent sans bruit, et personne ne sut dire qui avait gagné."] } },
      },
    },
    newcomers: {
      title: "Ceux qui venaient de {kingdom}",
      stages: {
        arrivals: { heading: "Des lampes sur la route", text: "Des familles arrivent à pied de {kingdom}, où la vie est devenue trop dure. Elles portent des outils, des enfants et très peu de nourriture. Elles seront à {capital} demain.", choices: { welcome: ["Ouvrir les portes", "{capital} ouvrit ses portes aux familles de {kingdom}."], choose: ["N'admettre que les artisans", "Seuls ceux qui avaient un métier entrèrent à {capital}."], refuse: ["Fermer les portes", "Les portes de {capital} restèrent closes, et les lampes s'éloignèrent."] } },
        quarter: { heading: "Un quartier de tentes", text: "Les nouveaux venus vivent sous des tentes contre le mur. Certains ont ouvert des échoppes. D'autres dorment à quatre sur une natte, et les vieux quartiers perdent patience.", choices: { build: ["Leur construire un quartier", "Un nouveau quartier s'éleva contre le mur de {capital}."], levy: ["Leur proposer l'uniforme", "Les plus forts des nouveaux venus prirent l'uniforme."], leave: ["Laisser la ville s'arranger", "Les tentes restèrent, et les querelles aussi."] } },
        generation: { heading: "Nés à {capital}", text: "Leurs enfants ont l'accent de {capital} et n'ont jamais vu {kingdom}. Leurs anciens demandent ce qu'ils sont maintenant : des invités, ou des gens de Nephar.", choices: { seat: ["Leur donner un siège à l'assemblée", "Les nouveaux venus prirent leur siège parmi le peuple de Nephar."], home: ["Aider ceux qui veulent rentrer", "Quelques-uns rentrèrent à {kingdom}, avec du cobalt pour le voyage."], tax: ["Les taxer comme étrangers", "Les nouveaux venus payèrent la taxe des étrangers, et ne l'oublièrent pas."] } },
      },
    },
    whisperingCourt: {
      title: "La cour murmure",
      stages: {
        petition: { heading: "Une pétition polie", text: "La maison {house} présente une pétition signée par beaucoup. Le ton est parfait. C'est la liste des noms qui menace.", choices: { receive: ["Les recevoir avec honneur", "La pétition de la maison {house} fut écoutée jusqu'au bout."], refuse: ["La renvoyer", "La pétition fut rendue sans un mot."], purchase: ["Acheter la première signature", "La maison {house} retira son nom, contre un bon prix."] } },
        ballot: { heading: "Le vote", text: "Le conseil a voté sans qu'on le lui demande. Il veut être consulté avant tout nouvel impôt. La maison {house} a compté les voix deux fois, lentement.", choices: { concede: ["Accepter le vote", "Le conseil gagna le droit d'être consulté."], dissolve: ["Dissoudre le conseil", "Le conseil fut dissous, et ses portes clouées."], arbitrate: ["Proposer un arbitrage", "Le trône trouva des mots que tous pouvaient signer.", "L'arbitrage ne plut à personne, sauf aux mauvaises langues."] } },
        aftermath: { heading: "Des bancs vides", text: "Les bancs sont vides et les couloirs sont pleins. La maison {house} ne vient plus à la cour. On dit que {person} fait ses malles, ou écrit des lettres.", choices: { amnesty: ["Offrir une amnistie", "La maison {house} revint à la cour, et ramena ses amis."], confiscate: ["Confisquer leurs domaines", "Les domaines de la maison {house} passèrent à la couronne."], spies: ["Écouter à leurs portes", "Le trône apprit à écouter aux portes."] } },
      },
    },
    veterans: {
      title: "Le retour des soldats",
      stages: {
        homecoming: { heading: "Des bottes sur la place", text: "Les vétérans remplissent la grande place. Ils ont des cicatrices, des chansons, et pas de solde depuis la dernière saison. Ils sont patients, pour l'instant.", choices: { promise: ["Leur promettre des terres", "Des terres furent promises aux vétérans, devant témoins."], pay: ["Tout payer d'un coup", "Chaque vétéran fut payé en entier le même jour."], thanks: ["Offrir les remerciements du royaume", "Les vétérans reçurent un beau discours."] } },
        camp: { heading: "Le camp hors les murs", text: "Les vétérans ont bâti un camp en bon ordre, avec des rues et une garde. Les commerçants s'inquiètent. {land} a des champs vides.", choices: { settle: ["Les installer à {land}", "Les vétérans s'installèrent à {land} et gardèrent leur épée au-dessus de la porte."], watchmen: ["En faire des gardes de la ville", "Les vétérans font maintenant régner l'ordre dans les rues, à leur façon."], disband: ["Leur ordonner de se disperser", "Le camp fut démonté. Chaque vétéran rentra seul."] } },
      },
    },
    workshopStrike: {
      title: "Les ateliers silencieux",
      stages: {
        gathering: { heading: "Les outils à terre", text: "Ce matin, les ateliers de {capital} étaient silencieux. Les ouvriers sont assis devant, leurs outils posés à terre. {person} vous conseille de répondre avant l'ouverture du marché.", choices: { wages: ["Augmenter les salaires", "La couronne augmenta les salaires, et les marteaux reprirent."], dues: ["Baisser les redevances des ateliers", "Les patrons payèrent moins, et promirent d'en faire profiter les autres."], suppress: ["Faire évacuer les ateliers", "Les soldats ramassèrent les outils, et les ouvriers rentrèrent en colère."] } },
        table: { heading: "Autour d'une même table", text: "Ouvriers et patrons sont assis à la même table pour la première fois. Les ouvriers veulent une guilde. Les patrons veulent des contrats. Tous regardent la chaise vide, qui est la vôtre.", choices: { guild: ["Reconnaître leur guilde", "Les ouvriers de {capital} fondèrent une guilde, sous le serment de la couronne."], arbiter: ["Arbitrer en personne", "Le trône trancha la querelle, et les deux camps le jugèrent équitable.", "Le trône voulut trancher la querelle, et unit les deux camps contre lui."], contracts: ["Se ranger du côté des patrons", "Les patrons écrivirent les contrats, et les ouvriers signèrent."] } },
        night: { heading: "Des machines brisées", text: "Pendant la nuit, quelqu'un a brisé la grande presse. Personne n'a rien vu, et quarante personnes le disent avec les mêmes mots.", choices: { leaders: ["Rencontrer les meneurs", "Le trône rencontra les meneurs à l'aube, sans gardes."], arrest: ["Arrêter les meneurs", "Les meneurs furent arrêtés, et leurs noms furent peints sur les murs."], newHands: ["Engager des bras venus d'ailleurs", "De nouveaux ouvriers vinrent à {capital}, et personne ne les salua."] } },
      },
    },
    distantArmy: {
      title: "Une armée loin de chez elle",
      stages: {
        thinRations: { heading: "Demi-rations", text: "L'armée en campagne ne mange plus qu'une fois par jour. {person} ne se plaint pas, mais la lettre est écrite au dos d'une vieille liste de vivres.", choices: { convoy: ["Envoyer un grand convoi", "Un convoi de grain passa la frontière et trouva l'armée."], forage: ["La laisser vivre sur le pays", "L'armée se nourrit seule, et les villages se souviennent comment."], endure: ["Lui dire de tenir bon", "On demanda à l'armée de tenir bon."] } },
        defiance: { heading: "Le troisième tambour", text: "Les tambours ont battu trois fois avant que les soldats forment les rangs. {person} demande des ordres, en espérant que ce seront les bons.", choices: { pay: ["Envoyer la solde aussitôt", "La solde arriva, et les tambours n'eurent plus à battre qu'une fois."], example: ["Punir les meneurs", "L'ordre revint dans les rangs, et le silence avec lui."], speech: ["Écrire vous-même aux soldats", "La lettre du trône fut lue à voix haute, deux fois, à leur demande.", "La lettre du trône fut lue à voix haute, et quelqu'un rit."] } },
        homeward: { heading: "Les leçons de la route", text: "Le pire est passé. {person} rapporte la liste de tout ce qui a manqué. Elle est longue, et la saison des fêtes approche.", choices: { stores: ["Bâtir des dépôts le long des routes", "Des dépôts furent bâtis le long des routes de l'armée."], songs: ["Célébrer leur endurance", "La marche de la faim devint une chanson."], accounts: ["Chercher ceux qui en ont profité", "Les fournisseurs remboursèrent ce qu'ils purent, et les officiers furent interrogés aussi."] } },
      },
    },
    thinHarvest: {
      title: "Les cuves vides",
      stages: {
        emptyVats: { heading: "Un four froid", text: "Une usine de Summat manque de matières et ses cuves sont vides. La maison {house} prétend savoir où en trouver. {person} préférerait savoir pourquoi elles ont manqué.", choices: { purchase: ["Acheter des matières à tout prix", "La couronne acheta des cristaux au prix fort, et les cuves se remplirent."], study: ["Étudier la recette", "Des savants furent enfermés avec les cuves, et sortirent avec des idées."], furlough: ["Renvoyer les ouvriers chez eux", "L'usine ferma un temps, et ses ouvriers rentrèrent chez eux."] } },
        reserves: { heading: "Plus jamais", text: "Les cuves tournent de nouveau, mais chacun se souvient. La maison {house} propose un contrat privé. Vos officiers préféreraient des réserves royales. Les paysans ne parlent que d'eau.", choices: { crownStock: ["Créer des réserves royales", "La couronne compte désormais elle-même son Summ et ses cristaux."], houseContract: ["Signer avec la maison {house}", "La maison {house} approvisionne les usines, et garde la clé."], fieldsFirst: ["Creuser des canaux pour les champs", "Des canaux furent creusés pour les champs, et la récolte suivit."] } },
      },
    },
    closedDepots: {
      title: "Les entrepôts fermés",
      stages: {
        embassy: { heading: "Ils en ont besoin", text: "Trois émissaires de {kingdom} sont venus au lieu d'un. Leur pays s'est habitué au Summat, et vos entrepôts leur sont fermés. Ils essaient de ne pas le dire.", choices: { ease: ["Faire une exception", "Quelques caisses partirent pour {kingdom}, et y furent reçues en musique."], price: ["Le vendre au prix fort", "{kingdom} paya le prix, et le nota."], firm: ["Tenir bon", "Les entrepôts restèrent fermés à {kingdom}."] } },
        answer: { heading: "La réponse de {kingdom}", text: "{kingdom} ne demande plus. Ses marchands cherchent du Summat ailleurs, ses ministres un moyen de vous le faire payer. Une dernière lettre laisse la porte entrouverte.", choices: { envoys: ["Passer la porte", "Des émissaires allèrent à {kingdom}, et les deux cours trouvèrent un moyen discret de se parler."], smugglers: ["Arrêter les contrebandiers", "Les routes de nuit vers {kingdom} furent fermées."], leverage: ["Poser vos conditions", "{kingdom} accepta les conditions de Nephar.", "{kingdom} refusa les conditions de Nephar, et les déchira en public."] } },
      },
    },
  },
  legacies: {
    crystalGuild: { name: "Cartel du cristal", text: "Quelques marchands tiennent le commerce du cristal. La couronne touche sa part, et le peuple la paie." },
    cleanLedgers: { name: "Registres assainis", text: "Les comptes sont honnêtes, et presque rien ne se perd." },
    openRoads: { name: "Nouvelles routes marchandes", text: "Les marchands ont trouvé de nouvelles routes, et vous en remercient." },
    tariffWall: { name: "Guerre des taxes", text: "Des droits pèsent sur chaque caravane." },
    greatEngine: { name: "Grande machine", text: "Les forges travaillent sans repos. Les prêtres désapprouvent." },
    greenCanals: { name: "Canaux verts", text: "De nouveaux canaux arrosent les champs." },
    newQuarter: { name: "Nouveau quartier", text: "Une ville accueillante attire de nouvelles familles chaque saison." },
    closedGates: { name: "Portes closes", text: "La ville se sent en sécurité. Sur les routes, on la dit dure." },
    dividedHouse: { name: "Maison divisée", text: "La dynastie ne parle pas d'une seule voix, et les intrigants l'entendent." },
    ironWill: { name: "Règne de fer", text: "L'ordre règne. L'armée approuve, le peuple endure." },
    summatStain: { name: "Scandale du Summat", text: "Les douaniers étrangers regardent vos caisses deux fois." },
    burntHall: { name: "Salle du savoir incendiée", text: "Il faut rebâtir la salle, et la confiance avec elle." },
    watchedCourt: { name: "Cour surveillée", text: "Les complots grandissent lentement sous tant d'yeux. Les nobles n'aiment pas cela." },
    debtOfHonour: { name: "Dette d'honneur", text: "Une grande maison vous est redevable, et le montre un peu trop." },
    settledLine: { name: "Succession réglée", text: "Chacun sait qui viendra ensuite." },
    charterOfVoices: { name: "Charte des voix", text: "Les maisons et le peuple sont écoutés. Le trône décide moins seul." },
    namedRival: { name: "Rivalité déclarée", text: "Une cour étrangère se souvient de l'affront, saison après saison." },
    honouredRival: { name: "Rival honoré", text: "Une cour étrangère se souvient de votre courtoisie." },
    quietChannel: { name: "Voie discrète", text: "Deux cours s'écrivent sans cérémonie." },
    doubleAgent: { name: "Agent double", text: "Une cour étrangère paie un copiste qui travaille pour vous." },
    foreignShadow: { name: "Ombre étrangère", text: "Quelqu'un, à l'étranger, en sait encore trop sur votre maison." },
    frontierOath: { name: "Serment de la frontière", text: "La province tient parole, parce que vous avez tenu la vôtre." },
    frontierWound: { name: "Blessure de la frontière", text: "La province n'a pas oublié. Il faudra peu de chose pour la réveiller." },
    openedArchives: { name: "Archives ouvertes", text: "Le savoir circule librement, au regret des temples." },
    veteransSettled: { name: "Vétérans installés", text: "De vieux soldats veillent sur leurs nouveaux champs." },
    forgottenVeterans: { name: "Vétérans oubliés", text: "L'armée a vu comment le royaume remercie ses soldats." },
    guildOath: { name: "Guilde des ouvriers", text: "Les ouvriers ont une voix, et les marchands doivent l'écouter." },
    brokenTools: { name: "Outils brisés", text: "Les ateliers tournent. Personne n'y chante." },
    hungryCourt: { name: "Faim", text: "Les greniers de ce royaume sont presque vides." },
    goldenSeason: { name: "Saison dorée", text: "Ce royaume est calme, riche, et fier de l'être." },
    courtScandal: { name: "Scandale à la cour", text: "La cour de ce royaume se déchire." },
    learnedCourt: { name: "Cour savante", text: "Les savants de ce royaume ont pris de l'avance." },
    restlessLands: { name: "Provinces agitées", text: "Les provinces lointaines de ce royaume s'agitent." },
  },
  courts: {
    hungryCourt: { bought: "La faim menace {kingdom}. Son souverain vide le trésor pour acheter du grain.", endured: "La faim gagne {kingdom}, dont le trésor ne peut pas payer de grain." },
    courtScandal: { forgave: "Un scandale secoue la cour de {kingdom}. Son souverain a choisi de pardonner.", purged: "Un scandale secoue la cour de {kingdom}. Son souverain a fait tomber des têtes." },
    restlessLands: { conceded: "Une province de {kingdom} était au bord de la révolte. Son souverain a cédé.", crushed: "Une province de {kingdom} était au bord de la révolte. Son souverain a envoyé des soldats." },
    learnedCourt: { taught: "Les savants de {kingdom} font maintenant l'envie de leurs voisins." },
    goldenSeason: { feasted: "{kingdom} célèbre une saison dorée." },
  },
  categories: { economic: "Économie", population: "Peuple", political: "Politique", dynastic: "Dynastie", diplomatic: "Diplomatie", military: "Armée", scientific: "Science", summat: "Summat" },
  someone: "votre émissaire", stage: (count) => (count === 1 ? "Un récit commence" : `Partie ${count} du récit`), earlier: "Plus tôt", facts: "La situation", now: "Aussitôt", later: "À long terme", choices: "Votre réponse", postpone: "Décider plus tard",
  leaves: (name, weeks) => `Laisse une trace pendant ${weeks} : ${name}`, continues: "Ce récit n'est pas fini", ends: "Ce choix clôt le récit",
  chance: (percent, attribute) => `${percent} % de chances, avec votre ${attribute}`, win: "En cas de succès", lose: "En cas d'échec",
  effects: { house: (value, name) => `${value} attitude de la maison ${name}`, insight: (value) => `${value} savoir pour vos savants`, suspicion: (value, name) => `${value} méfiance à ${name}`, supply: (value) => `${value} vivres pour vos armées` },
  context: {
    crystals: (amount) => `Cristaux en réserve : ${amount}`, house: (name, attitude) => `La maison ${name} est ${attitude}`, relation: (name, value) => `Relation avec ${name} : ${value}`, land: (name, stability, integration) => `${name} : stabilité ${stability}, intégration ${integration}`,
    satisfaction: (value) => `Satisfaction dans la capitale : ${value} sur 100`, supply: (value) => `Vivres les plus bas d'une armée à l'étranger : ${value} sur 100`, legitimacy: (value) => `Légitimité du souverain : ${value} sur 100`, suspicion: (name, value) => `Méfiance à ${name} : ${value} sur 100`, person: (name) => `Personne concernée : ${name}`,
  },
  attitudes: { warm: "loyale", calm: "neutre", cold: "distante", hostile: "hostile" },
  notes: { faded: (title) => `${title} : les acteurs de ce récit ne sont plus là, et il s'achève sans réponse.` },
  marks: { title: "Traces durables", none: "Aucune décision passée ne pèse aujourd'hui sur l'empire.", until: (weeks) => `encore ${weeks}`, season: "Chaque saison" },
};
