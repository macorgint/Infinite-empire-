import { CAPITAL_NAME } from "@/core/world/capital";
import type { DynastyTexts } from "../dynastyTexts";
import { nb } from "./words";

const saisons = (count: number) => nb(count, "saison");
const ans = (count: number) => nb(count, "an");

export const dynastyTextsFr: DynastyTexts = {
  title: "Pharaon", house: (house) => `Maison ${house}`, fullTitle: "Pharaon de Nephar",
  tabs: { ruler: "Souverain", family: "Famille", houses: "Grandes maisons", succession: "Succession", court: "Cour royale", chronicle: "Chronique", goals: "Objectifs" },
  sections: "Rubriques de la dynastie",
  attributes: {
    administration: { name: "Administration", does: "Impôts, commerce et entretien", help: "Chaque point au-dessus de 5 ajoute 1,5 % aux impôts et au commerce et épargne 1 % de l'entretien des bâtiments. Chaque point en dessous de 5 coûte autant." },
    diplomacy: { name: "Diplomatie", does: "Influence et accords", help: "À partir de 7, vous gagnez de l'influence chaque semaine. Elle décide aussi des échanges avec les émissaires, des querelles à la maison et des traités." },
    military: { name: "Art militaire", does: "Raids et dangers", help: "Il décide de votre réponse aux pillards et aux menaces, et de la conduite de vos armées." },
    scholarship: { name: "Érudition", does: "Métiers et prévoyance", help: "Chaque point au-dessus de 5 ajoute 1,5 % à la pierre et aux cristaux. À partir de 8, vous voyez aussi les conséquences cachées." },
    charisma: { name: "Charisme", does: "Loyauté et persuasion", help: "Chaque point au-dessus de 5 ajoute 1 de satisfaction. Il réchauffe aussi la cour, soutient votre légitimité et décide des discours." },
  },
  traits: {
    ambitious: { name: "Ambition", text: "Apprend vite et laisse une trace.", tradeOff: "Le peuple se sent utilisé, et les ministres ambitieux sont moins loyaux." },
    wise: { name: "Sagesse", text: "Apprend vite et voit la face cachée d'une décision.", tradeOff: "Les règnes sages font moins de bruit dans l'histoire." },
    ruthless: { name: "Dureté", text: "Dirige l'empire à moindre coût.", tradeOff: "Personne ne se sent en sécurité, à la cour ou dans la rue." },
    generous: { name: "Générosité", text: "L'amour de la ville et de la cour.", tradeOff: "La générosité coûte au trésor." },
    paranoid: { name: "Méfiance", text: "Surveille chaque dépense.", tradeOff: "La famille et les ministres gardent leurs distances." },
    diplomatic: { name: "Tact", text: "Trouve les mots qui ouvrent les portes.", tradeOff: "Le compromis devient rarement légende." },
    authoritarian: { name: "Autorité", text: "Les impôts rentrent à l'heure.", tradeOff: "La ville obéit sans joie." },
    charismatic: { name: "Magnétisme", text: "On a envie d'être d'accord.", tradeOff: "Promettre à tous coûte un peu de monnaie." },
    cautious: { name: "Prudence", text: "Ne gaspille rien et évite les pièges.", tradeOff: "Apprend plus lentement, car rien n'est jamais tenté." },
    innovative: { name: "Innovation", text: "Ateliers et carrières produisent davantage.", tradeOff: "Les vieilles familles soutiennent moins." },
    traditionalist: { name: "Tradition", text: "Les temples et les vieilles familles suivent volontiers.", tradeOff: "Les ateliers gardent leurs vieux outils." },
    cruel: { name: "Cruauté", text: "La peur remplit le trésor.", tradeOff: "Le peuple et la cour souffrent, et s'en souviennent." },
    just: { name: "Justice", text: "Le peuple a confiance dans la loi.", tradeOff: "Un collecteur honnête rapporte moins." },
    impulsive: { name: "Impulsivité", text: "Les travaux commencent aussitôt et coûtent moins.", tradeOff: "L'entretien est mal prévu." },
    patient: { name: "Patience", text: "Les champs reçoivent le temps qu'il leur faut.", tradeOff: "Apprend lentement." },
    religious: { name: "Piété", text: "Les temples prêtent leur influence.", tradeOff: "Les offrandes pèsent sur les comptes." },
    pragmatic: { name: "Pragmatisme", text: "Les impôts et le commerce se portent bien.", tradeOff: "On écrit peu de chansons sur les bons comptes." },
    extravagant: { name: "Faste", text: "Chaque geste paraît royal, et le prestige grandit plus vite.", tradeOff: "L'entretien est plus élevé." },
    loyal: { name: "Loyauté", text: "Reste aux côtés du trône et de la famille.", tradeOff: "Apprend peu des gens hors du cercle." },
    jealous: { name: "Jalousie", text: "Travaille dur pour être vu, et l'histoire le remarque.", tradeOff: "Supporte mal la réussite des proches." },
    compassionate: { name: "Compassion", text: "Le peuple se sent écouté, et les querelles guérissent plus vite.", tradeOff: "Les impôts sont souvent pardonnés." },
    intelligent: { name: "Intelligence", text: "Apprend vite et étudie bien.", tradeOff: "Peut sembler distant à la cour." },
    curious: { name: "Curiosité", text: "Les ateliers partagent leurs secrets, et les expéditions apprennent davantage.", tradeOff: "La curiosité coûte du temps et un peu de monnaie." },
    manipulative: { name: "Manipulation", text: "Détient toujours une faveur que l'on doit.", tradeOff: "Personne ne croit longtemps à un sourire." },
    honourable: { name: "Honneur", text: "Une parole donnée est tenue, et cela se sait.", tradeOff: "Refuse les petits arrangements qui font l'influence." },
    vengeful: { name: "Rancune", text: "Peu de gens osent gaspiller le trésor.", tradeOff: "Les vieux torts durent deux fois plus longtemps." },
  },
  bonuses: {
    revenue: (amount) => `${amount} % d'impôts et de commerce`, food: (amount) => `${amount} % de nourriture`, craft: (amount) => `${amount} % de pierre et de cristaux`, upkeep: (amount) => `${amount} % d'entretien`, building: (amount) => `${amount} % sur le coût des travaux`, monuments: (amount) => `${amount} % sur le coût des bâtiments royaux et des infrastructures`,
    influence: (amount) => `${amount} influence par semaine`, satisfaction: (amount) => `${amount} satisfaction`,
  },
  abilities: {
    masterAdministrator: { name: "Maître de l'administration", text: "Des scribes qui vous craignent et vous admirent." }, keeperOfTheTreasury: { name: "Garde du trésor", text: "Rien n'est réparé deux fois." }, patronOfAgriculture: { name: "Protection des champs", text: "Vous connaissez les champs par leur nom." }, patronOfLearning: { name: "Protection du savoir", text: "Les ateliers partagent leurs découvertes." },
    royalDiplomat: { name: "Diplomatie royale", text: "Vos lettres sont lues deux fois." }, builderOfMonuments: { name: "Bâtisseur de monuments", text: "Les maçons vous apportent leur meilleure pierre." }, voiceOfThePeople: { name: "Voix du peuple", text: "La ville répète vos paroles." }, heartOfTheHouse: { name: "Cœur de la maison", text: "La famille et la cour vous font davantage confiance : leur opinion se stabilise 12 points plus haut." },
  },
  ambitions: {
    raiseTheCity: { title: "Élever la ville", text: (target) => `Achever des travaux valant ${target} niveaux pendant ce règne.` }, fillTheVaults: { title: "Remplir les coffres", text: (target) => `Détenir ${target} cobalt dans le trésor.` }, gatherThePeople: { title: "Rassembler le peuple", text: (target) => `Porter ${CAPITAL_NAME} à ${target} habitants.` },
    secureTheLine: { title: "Assurer la lignée", text: (target) => `Élever ${target} enfants.` }, earnTheCrown: { title: "Mériter la couronne", text: (target) => `Atteindre ${target} de légitimité.` }, beRemembered: { title: "Rester dans les mémoires", text: (target) => `Réunir ${target} de prestige pendant ce règne.` }, masterTheRole: { title: "Maîtriser la fonction", text: (target) => `Atteindre le niveau ${target} de souverain.` },
  },
  epithets: {
    great: { name: "le Grand Règne", reason: "pour un règne respecté chez lui et raconté au loin" }, builder: { name: "Main des Bâtisseurs", reason: "pour les travaux achevés sous ce règne" }, wise: { name: "Esprit sage", reason: "pour les écoles et les savants de ce règne" }, conqueror: { name: "Bras des Conquêtes", reason: "pour les terres gagnées sous ce règne" },
    reformer: { name: "Voix des Réformes", reason: "pour les coutumes que ce règne a changées" }, merciful: { name: "Cœur clément", reason: "pour toutes les fois où ce règne a pardonné" }, tyrant: { name: "Poing de Fer", reason: "pour la peur que ce règne a laissée" }, just: { name: "Balance juste", reason: "pour des jugements qui n'ont épargné personne" },
    pious: { name: "Âme pieuse", reason: "pour les rites tenus sous ce règne" }, steadfast: { name: "Roc fidèle", reason: "pour un long règne fidèle à la coutume" }, golden: { name: "Règne d'or", reason: "pour un trésor qui ne s'est jamais tari" }, brave: { name: "Bouclier brave", reason: "pour les raids que ce règne a repoussés" }, forgotten: { name: "Règne oublié", reason: "car les scribes ont trouvé peu à écrire" },
  },
  origins: {
    wellSurveyor: `{name} cherchait l'eau pour les puisatiers. Trois saisons sèches avaient vidé ${CAPITAL_NAME} quand cette voix dit au conseil où creuser, et eut raison. La couronne fut offerte par des gens qui n'avaient personne d'autre à remercier.`,
    royalBirth: "{name} a vu le jour au palais et fit ses premiers pas entre les jambes des ministres.", palaceKin: "{name} vint au palais avec la famille, et ne s'habitua jamais tout à fait au silence de ses salles.", caravanHouse: "{name} vient d'une grande maison de caravanes et sait estimer une cargaison à son odeur.",
    templeSchool: "{name} a grandi dans une école du temple et s'éveille encore avant la première lumière.", masonGuild: "{name} vient de la guilde des maçons. Ses mains le montrent.", oldQuarter: `{name} a grandi dans le plus vieux quartier de ${CAPITAL_NAME}, au-dessus d'une boulangerie.`, lakePeople: "{name} vient des lacs minéraux, où l'on apprend la patience avant la lecture.",
    frontierPost: "{name} a grandi dans un poste de frontière et dort mal loin d'une porte.", scribeHall: "{name} entra à la Salle des Mesures à douze ans et corrige depuis les comptes des autres.", starReaders: "{name} a étudié chez les lecteurs d'étoiles, qui comptent le temps en siècles.", foundling: "{name} fut un enfant trouvé parmi les rayons des archives, et apprit à lire sans maître.",
    distantBranch: "{name} vient d'une branche lointaine de la famille, que personne n'avait visitée depuis des années.",
  },
  kinships: {
    ruler: "Pharaon régnant", formerRuler: "Ancien Pharaon", consort: "Conjoint royal", child: "Enfant du souverain", grandchild: "Petit-enfant du souverain", sibling: "Frère ou sœur du souverain", parent: "Parent du souverain", niece: "Enfant d'un frère ou d'une sœur", kin: "Membre de la maison", inLaw: "Famille par alliance", courtier: "Membre de la cour", suitor: "Prétendant", stranger: "Habitant de Nephar",
  },
  relationships: { loyal: "Loyal", friendly: "Amical", neutral: "Neutre", distrustful: "Méfiant", rival: "Rival", hostile: "Hostile" },
  opinionReasons: { family: "Lien de famille", affinity: "Caractères des deux", charisma: "Votre charisme", warmth: "Votre façon de traiter les gens", reputation: "Votre réputation", house: "Cœur de la maison" },
  roles: {
    vizier: { name: "Vizir", duty: "Augmente les impôts et les revenus du commerce." }, priest: { name: "Grand prêtre", duty: "Augmente la satisfaction et soutient votre légitimité." }, treasurer: { name: "Trésorier", duty: "Réduit l'entretien de la ville." }, architect: { name: "Architecte royal", duty: "Réduit le coût de chaque construction." },
    commander: { name: "Commandant", duty: "Peut mener une armée sans quitter la cour. Les soldats respectent un royaume qui en a un." }, scholar: { name: "Savant royal", duty: "Augmente la pierre et les cristaux, instruit les enfants et révèle les conséquences cachées." },
  },
  health: { strong: { name: "Robuste", text: "En excellente santé." }, well: { name: "Bonne santé", text: "En bonne santé." }, tired: { name: "Fatigue", text: "Se fatigue vite. Du repos et des guérisseurs aideraient." }, frail: { name: "Fragile", text: "Faible. Il est temps de préparer la succession." }, failing: { name: "Déclin", text: "La fin de ce règne est proche." } },
  laws: {
    eldestChild: { name: "Premier enfant", text: "Le premier enfant hérite, puis ses propres enfants, puis l'enfant suivant. Sans héritier direct, viennent les frères, les sœurs et les autres parents. Un héritier désigné passe avant tous." },
    chosenHeir: { name: "Héritier le plus doué", text: "Le membre le plus doué de la famille passe en premier." }, seniority: { name: "Doyen de la maison", text: "Le membre le plus âgé de la famille passe en premier." }, designation: { name: "Faveur du souverain", text: "Les plus proches du souverain passent en premier." },
  },
  paths: {
    heir: { title: "Couronner l'héritier", text: "{name} est prêt à régner, et personne ne le conteste.", consequence: "Un début paisible." }, regency: { title: "Couronner l'enfant, avec une régence", text: "{name} est trop jeune pour régner. {regent} gouverne jusqu'à sa majorité, avec ses propres talents et son caractère.", consequence: "Le conseil est lent pendant une saison." },
    nextAdult: { title: "Couronner l'adulte suivant", text: "{name} est adulte et de la famille, mais pas en tête de l'ordre.", consequence: "Ceux que l'on a écartés s'en souviendront." }, collateral: { title: "Se tourner vers la famille élargie", text: "{name} ne descend pas du dernier souverain, mais porte le même sang.", consequence: "Les vieilles familles l'acceptent lentement." },
    acclaim: { title: "Laisser la cour choisir", text: "{name} a servi le dernier souverain et connaît le travail. La maison adopte son nouveau Pharaon.", consequence: "La ville approuve. Les vieilles familles, non." }, council: { title: "Demander au conseil de chercher", text: "Le conseil trouve {name} dans une branche lointaine de la maison.", consequence: "Légitime mais sans renom. Le conseil est lent pendant une saison." },
    contest: { title: "Accepter une prétention contestée", text: "{name} se tient à la porte avec des soldats et une prétention, et propose d'épargner à tous un long hiver.", consequence: "Le royaume est troublé pendant douze semaines." },
  },
  accessions: { founding: "Fondation de la maison", inheritance: "Par héritage", designation: "Par désignation", collateral: "Par la famille élargie", acclaim: "Choix de la cour", council: "Choix du conseil", contest: "Après une prétention contestée" },
  objectives: {
    growIntoTheCrown: { title: "Grandir avec la couronne", text: "Atteindre le niveau 2. Travaux, décisions et saisons instruisent un souverain." }, fillTheCourt: { title: "Réunir une cour", text: "Pourvoir quatre charges de la cour royale." }, firstJudgements: { title: "Premiers jugements", text: "Répondre à cinq décisions royales." }, royalWedding: { title: "Un mariage royal", text: "Se marier. Les entremetteurs peuvent être appelés à tout moment." },
    nameSuccessor: { title: "Nommer un successeur", text: "Désigner un héritier d'au moins six ans." }, birthOfAnHeir: { title: "Un enfant de la maison", text: "Avoir un enfant du couple régnant, ou en adopter un." }, greatVizier: { title: "Un grand vizir", text: "Trouver un vizir avec 7 d'administration ou plus." }, belovedRuler: { title: "Souverain aimé", text: "Atteindre 70 de réputation." },
    lawfulThrone: { title: "Un trône incontestable", text: "Atteindre 75 de légitimité." }, royalMonument: { title: "Un monument royal", text: "Achever la grande porte. Un architecte la proposera quand la pierre sera abondante." }, readyHeir: { title: "Un héritier prêt", text: "Avoir un héritier adulte avec 7 ou plus dans un attribut." }, strongHouse: { title: "Une maison vivante", text: "Compter six membres vivants de sang royal." },
    famousHouse: { title: "Une maison célèbre", text: "Réunir 250 de prestige sur tous les règnes." }, thirdGeneration: { title: "Troisième génération", text: "Accueillir un petit-enfant du fondateur." }, fiveRulers: { title: "Cinq souverains", text: "Voir couronner un cinquième souverain de la maison." }, hundredSeasons: { title: "Cent saisons", text: "Garder la maison sur le trône pendant cent saisons." },
  },
  tiers: { now: "Maintenant", reign: "Ce règne", dynasty: "La dynastie", generations: "Générations" },
  matters: {
    succession: { title: "Le trône est vide", text: "Décidez qui portera la couronne. Le temps attend." }, decision: { title: "Une décision royale", text: "La cour attend votre réponse." }, improvement: { title: "Votre souverain a progressé", text: "Choisissez un attribut à élever ou une capacité à apprendre." }, suitors: { title: "Des prétendants au palais", text: "Acceptez l'un d'eux, ou renvoyez-les tous." },
    single: { title: "La maison n'a qu'une branche", text: "Un mariage pourrait apporter des alliés, et un jour un héritier." }, failing: { title: "La santé du souverain décline", text: "Il reste peut-être {years} à {name}. Préparez la succession." }, noHeir: { title: "Aucun héritier reconnu", text: "Mariez-vous, adoptez ou désignez un parent avant que la question ne devienne urgente." },
    heirUntrained: { title: "{name} a l'âge d'apprendre", text: "Choisissez une matière. Elle façonne le souverain que cet enfant pourrait devenir." }, youngHeir: { title: "L'héritier est encore un enfant", text: "{name} sera adulte dans {years}. D'ici là, une régence gouvernerait." }, disloyal: { title: "{name} perd confiance", text: "Un ministre déloyal donne peu et peut faire pire." },
    vacant: { title: "{role} : charge vacante", text: "{count} sans titulaire. Chaque charge pourvue aide le royaume." }, weakClaim: { title: "Le trône est contesté", text: "La légitimité est de {value}. Des rites, de la justice et un bon grand prêtre aideraient." },
  },
  seasons: saisons, years: ans,
  growth: { experience: (amount) => `${amount} % d'expérience gagnée`, prestige: (amount) => `${amount} % de prestige gagné` },
  age: ans, aged: "Âge", portrait: (name, age, gender) => `Portrait de ${name}, ${gender.toLowerCase()}, ${ans(age)}`, gender: (gender) => `Genre : ${gender === "male" ? "Homme" : "Femme"}`, genderLabel: "Genre", genders: { male: "Homme", female: "Femme" }, open: (name) => `Ouvrir la fiche de ${name}`, close: "Fermer", explain: (name) => `Que veut dire : ${name} ?`,
  deceased: "Mort", regent: "Régence", adopted: "Adoption", heir: "Héritier",
  ruler: {
    current: "Souverain actuel", reign: "Règne", reigning: (count) => (count === 0 ? "Dans sa première saison" : `${saisons(count)} jusqu'ici`), since: "Depuis", accession: "Accès au trône", healthLabel: "Santé", yearsLeft: (count) => `Encore environ ${ans(count)} à ce rythme.`, calendar: "Une saison de neuf semaines vaut un an de la vie d'une personne.",
    regency: (regent, name) => `${regent} assure la régence jusqu'à la majorité de ${name}. Ses attributs et ses traits comptent d'ici là.`, standing: "Position", legitimacy: "Légitimité", legitimacyHelp: "Votre droit de régner. En dessous de 40, la ville s'inquiète ; au-dessus de 70, la cour prête de l'influence. Elle glisse vers un niveau fixé par votre charisme, votre grand prêtre et votre prestige.",
    prestige: "Prestige", prestigeHelp: "Ce que l'histoire gardera de ce règne. Il ne s'efface jamais. Il attire de meilleurs ministres et donne aux héritiers une prétention plus forte.", reputation: "Réputation", reputationHelp: "Ce que les gens pensent de vous. Au-dessus de 50, la ville est plus heureuse et les ministres plus loyaux ; en dessous, c'est l'inverse. Elle suit l'humeur de la ville.",
    traits: "Caractère", attributes: "Attributs", effects: "Ce que ce règne change", noEffects: "Aucun effet sur les comptes pour l'instant.", fromRuler: "Souverain", fromCourt: "Cour", ambition: "Ambition personnelle", ambitionDone: "Accomplie", background: "Origines", story: "Ce règne jusqu'ici", abdicate: "Abdiquer",
    abdicateHelp: "La couronne passe à l'héritier adulte, et l'ancien souverain continue sa vie.", abdicateConfirm: "Oui, quitter le trône", keep: "Garder la couronne", abdicationRefusals: { heir: "Il vous faut d'abord un héritier adulte.", age: "Possible à partir de 50 ans, ou en mauvaise santé." }, tradeOff: "Mais",
  },
  progress: {
    title: "Progrès", level: (level) => `Niveau ${level}`, experience: "Expérience", highest: "Plus haut niveau atteint", how: "Les travaux achevés, les objectifs, les décisions et les saisons donnent de l'expérience.", points: (count) => `${nb(count, "progrès", "progrès")} à dépenser`, noPoints: "Vous choisissez une amélioration à chaque nouveau niveau.",
    raise: (name, value) => `Élever à ${value} : ${name}`, learn: (name) => `Apprendre : ${name}`, abilities: (count, max) => `Capacités, ${count} sur ${max}`, requires: (name, min) => `Demande ${name} ${min}`,
    refusals: { points: "Aucun progrès à dépenser pour l'instant.", highest: "Déjà à 10.", known: "Apprise", abilities: "Trois capacités sont la limite d'un règne.", attribute: "Attribut trop bas." },
  },
  family: {
    title: "Arbre généalogique", near: "Famille proche", whole: "Toute la maison", scope: "Afficher", hint: "Choisissez une personne pour lire sa fiche. Les bords dorés marquent les souverains, les fiches en pointillé les morts.", union: "Mariage", marriage: "Mariage royal", invite: "Appeler les entremetteurs", inviteHelp: "Trois prétendants viendront. Vous pouvez tous les refuser.",
    decline: "Les renvoyer tous", accept: (name) => `Épouser ${name}`, brings: "Apporte", nothing: "Un bon nom", affinity: "Accord des caractères", affinities: { good: "Ils se comprennent", even: "Ils pourraient apprendre à vivre ensemble", bad: "Ils se querelleraient" }, noChildren: "Aucun enfant ne peut naître de cette union. Vous pouvez toujours adopter.",
    married: (name) => `Conjoint : ${name}.`, children: "Un enfant peut naître n'importe quelle semaine tant que la mère a entre 18 et 43 ans.", refusals: { married: "Le souverain a déjà un conjoint.", young: "Le souverain est trop jeune.", waiting: "Des prétendants sont déjà au palais." }, needs: (list) => `Il vous faut ${list}.`,
  },
  person: {
    record: "Fiche", parents: "Parents", spouse: "Conjoint", childrenLabel: "Enfants", none: "Aucun", unknown: "Inconnus des scribes", role: "Position", claim: "Prétention au trône", claimValue: (value, rank) => (rank === null ? `${value} sur 100` : `${value} sur 100, rang ${rank}`), noClaim: "Ne peut pas hériter", relationship: "Relation avec le souverain", opinion: (value) => `Opinion ${value}`,
    settles: (value) => `Elle se stabilisera autour de ${value}.`, reasons: "Raisons durables", loyalty: "Loyauté", study: "Éducation", studyHelp: "Dès six ans, les leçons élèvent l'attribut choisi tous les trois ans. Un savant royal avec 6 d'érudition ou plus enseigne plus vite.", noStudy: "Aucune matière choisie", aptitude: "Promesse", aptitudeHelp: "La promesse est ce que chaque attribut peut devenir à 16 ans.",
    childTraits: "Le caractère apparaît à 5, 10 et 15 ans.", timeline: "Moments d'une vie", noTimeline: "Les scribes n'ont encore rien écrit.", favour: "Offrir un présent royal", favourHelp: (cost, gain) => `Coûte ${cost}. L'opinion monte de ${gain}.`, devoted: "Son dévouement est déjà entier.", designate: "Nommer héritier", lived: (from, to) => `De ${from} à ${to}`, diedAt: (age) => `Mort à ${age}`,
  },
  succession: {
    title: "Ordre de succession", law: "Tradition", noHeir: "Aucun héritier reconnu", noHeirText: "La lignée directe est vide. Si le trône se libère aujourd'hui, la famille, la cour ou le conseil devra trouver quelqu'un.", heir: (name) => `${name} hériterait aujourd'hui`, minor: (name, left) => `${name} est un enfant. Une régence gouvernerait pendant ${left}.`, designated: "Désignation", designate: "Nommer héritier",
    empty: "Personne d'autre ne peut hériter.", order: "Rang", person: "Nom", link: "Lien", claim: "Prétention", claimHelp: "La prétention décide de la légitimité avec laquelle un nouveau souverain commence. La naissance, la désignation, le charisme et le prestige de la maison comptent.",
    refusals: { ineligible: "Ne peut pas hériter.", young: "Doit avoir au moins six ans.", legitimacy: "Il vous faut 40 de légitimité pour changer l'ordre.", already: "Déjà fait." }, price: "Nommer quelqu'un d'autre que le premier de l'ordre coûte 5 de légitimité, et cette personne vous en voudra.", others: "Et les autres",
  },
  court: {
    title: "Charges de la cour", vacant: "Vacante", skill: "Talent", loyalty: "Loyauté", effect: "Donne maintenant", noEffect: "Aucun effet hebdomadaire", salary: (amount) => `Chaque ministre reçoit ${amount} cobalt par semaine.`, appoint: "Nommer", choose: (role) => `Pourvoir la charge : ${role}`, appointCost: (cost) => `Coûte ${cost}.`, candidates: "Qui pourrait servir",
    noCandidates: "Personne n'est disponible cette saison.", dismiss: "Renvoyer", dismissConfirm: "Oui, renvoyer", dismissHelp: "Cela blesse beaucoup cette personne et inquiète les autres.", keep: "Garder", would: "Donnerait", refusals: { occupied: "Cette charge est prise.", unavailable: "Cette personne ne peut pas servir maintenant." }, expect: "La loyauté multiplie le talent : un ministre hostile n'en donne qu'un cinquième.",
  },
  chronicle: { title: "Chronique de la dynastie", reigns: "Règnes", all: "Tout", major: "Grands moments", show: "Afficher", present: "aujourd'hui", empty: "Rien à montrer pour l'instant.", summary: "Ce que l'histoire garde" },
  goals: { title: "Objectifs de la dynastie", reward: (reward) => `Récompense : ${reward}`, experience: (amount) => `${amount} d'expérience`, prestige: (amount) => `${amount} de prestige`, achieved: (count) => nb(count, "accompli"), all: "Tous les objectifs de la dynastie sont atteints." },
  decision: {
    choices: "Votre réponse", later: "Décider plus tard", cast: "Personnes concernées", requires: { attribute: (name, min, value) => `Demande ${name} ${min}. Vous avez ${value}.`, trait: (name) => `Demande le trait : ${name}.` }, missing: (list) => `Il vous faut ${list}.`, natural: (traits) => `Selon votre caractère (${traits}) : plus d'expérience`, against: (traits) => `Contre votre caractère (${traits}) : moins d'expérience`,
    chance: (percent, attribute) => `${percent} % de chances, selon ${attribute}`, win: "Si cela réussit", lose: "Si cela échoue", costs: (list) => `Coûte ${list}`, gains: (list) => `Rapporte ${list}`, legitimacy: (amount) => `${amount} légitimité`, prestige: (amount) => `${amount} prestige`, reputation: (amount) => `${amount} réputation`, experience: (amount) => `${amount} expérience`, health: (amount) => `${amount} santé`,
    opinion: (name, amount) => `${name} : opinion ${amount}`, groups: { court: "Cour", family: "Famille" }, veiled: "Cela aura des conséquences que personne ne sait encore nommer.", revealed: (what) => `Vous entrevoyez davantage : ${what}`, followUp: (title, weeks) => `dans environ ${weeks}, « ${title} »`, memory: "les gens s'en souviendront", nothing: "Rien ne change pour l'instant.",
    acts: { inviteSuitors: "Trois prétendants viennent au palais", dismiss: "La charge devient vacante", nameFirst: "Le premier de l'ordre est désigné", nameBest: "Le plus doué est désigné", study: "Étudie : {subject}", blessMarriage: "L'héritier se marie", adopt: "Un enfant de 7 à 10 ans rejoint la famille et peut hériter" }, outcome: { win: "Cela a réussi.", lose: "Cela a échoué." },
  },
  crisis: {
    title: "Le trône est vide", death: (name, age) => `${name} s'est éteint à l'âge de ${ans(age)}. La ville a voilé ses lampes.`, abdication: (name) => `${name} a déposé la couronne et quitté le palais à pied.`, calm: "La succession est claire.", trouble: "Aucun héritier adulte n'est prêt. Le conseil vous apporte ce qui reste possible.", starts: (value) => `Commencerait avec ${value} de légitimité`,
    crown: (name) => `Couronner ${name}`, kept: `${CAPITAL_NAME}, ses réserves et ses ouvrages passent au nouveau règne sans changement.`, later: "Regarder d'abord autour de moi",
  },
  briefing: { title: "Rapport royal", greeting: (name) => `Bon retour, ${name}.`, waited: "Rien n'a bougé pendant votre absence. Le temps ne passe que lorsque vous le laissez courir.", matters: "Ce qui vous attend", news: "Ce qui s'est passé récemment", calm: "Rien ne demande de réponse aujourd'hui.", objective: "Prochain objectif", enter: "Revenir au trône", open: "Rapport royal", go: "Y aller" },
  matter: { offices: (count) => (count === 1 ? "Une charge est" : `${count} charges sont`) },
  notices: {
    decided: (title, effects) => `${title} : ${effects}.`, improved: (name) => `Votre souverain a progressé : ${name}.`, crowned: (name) => `${name} porte désormais la couronne de Nephar.`, married: (name) => `La ville célèbre le mariage avec ${name}.`, appointed: (name, role) => `Nouvelle charge pour ${name} : ${role}.`, dismissed: (name, role) => `${name} quitte sa charge : ${role}.`,
    designated: (name) => `La succession revient désormais à ${name}, par désignation.`, favoured: (name) => `Votre présent honore ${name}.`, invited: "Trois prétendants sont arrivés au palais.", refused: (reason) => reason, more: "Ouvrir la chronique",
  },
  guide: {
    label: "Premiers pas de la dynastie", step: (position, total) => `Dynastie, conseil ${position} sur ${total}`,
    steps: {
      ruler: { title: "Rencontrez votre souverain", text: "Kherune est le premier Pharaon de votre maison. Une saison de jeu vaut un an de vie : un règne dure quelques centaines de semaines.", show: "Voir le souverain" }, attributes: { title: "Cinq attributs", text: "Les attributs vont de 1 à 10. Chacun change vos comptes ou vos décisions. Vous avez déjà un progrès à dépenser.", show: "Le dépenser" },
      traits: { title: "Le caractère a un prix", text: "Chaque trait donne quelque chose et prend quelque chose. Un choix conforme à votre caractère vous apprend davantage.", show: "Voir les traits" }, heirs: { title: "Pensez aux héritiers", text: "Appelez les entremetteurs quand vous le voulez. Les enfants grandissent, montrent leur caractère et peuvent étudier une matière.", show: "Voir la famille" },
      succession: { title: "Qui vient ensuite", text: "Le premier enfant hérite, sauf si vous nommez quelqu'un d'autre. Même sans héritier, le jeu propose toujours une issue.", show: "Voir l'ordre" }, court: { title: "Formez votre cour", text: "Les ministres coûtent de l'influence et un petit salaire. Le talent et la loyauté décident de ce qu'ils rendent.", show: "Ouvrir la cour" },
      decisions: { title: "Décisions royales", text: "De temps en temps, la cour demande une réponse, et le temps l'attend. Les conséquences sont écrites sous chaque choix. Certaines reviennent plus tard.", show: "Lire la chronique" },
    },
  },
  entries: {
    accession: { title: "{name} monte sur le trône", founding: `${CAPITAL_NAME} donna sa couronne à {name}, premier Pharaon de la maison {house}.`, other: "{name} reçut la couronne après {other}. {accession}." }, regency: { title: "Une régence commence", text: "{other} gouverne au nom de {name}." }, majority: { title: "Majorité de {name}", text: "{name} compte désormais parmi les adultes de la maison {house}." },
    marriage: { title: "Mariage de {name} et {other}", text: "Deux maisons de Nephar ne font plus qu'une famille." }, birth: { title: "Naissance de {name}", text: "Enfant de {other} et de {third}." }, adoption: { title: "{name} rejoint la maison", text: "Adoption par {other} : {name} peut désormais hériter." }, death: { title: "Mort de {name}", text: "{name} s'est éteint à l'âge de {detail} ans." },
    abdication: { title: "{name} quitte le trône", text: "La couronne fut déposée par choix, et les lampes restèrent allumées." }, epithet: { title: "{name}, {epithet}", text: "L'histoire a nommé ce règne {reason}." }, crisis: { title: "Une crise de succession", text: "Le trône était vide, et aucun héritier adulte n'était prêt à le prendre." },
    appointed: { title: "{name}, {role}", text: "{name} a reçu le sceau de sa charge : {role}." }, dismissed: { title: "{name} quitte sa charge", text: "Charge quittée : {role}." }, heirNamed: { title: "Désignation de {name} à la succession", text: "Le conseil a écrit le nom et l'a scellé." }, built: { title: "{building}", first: "La ville a achevé son premier bâtiment de ce genre : {building}.", level: "{building} : niveau {level} atteint." },
    cityGrew: { title: `${CAPITAL_NAME} grandit`, text: "Nouveau rang de la capitale : {stage}." }, economicGoal: { title: "{goal}", text: "Le royaume a atteint un objectif qu'il s'était fixé." }, dynastyGoal: { title: "{goal}", text: "La maison {house} a atteint un objectif à elle." }, ambition: { title: "Une ambition accomplie : {goal}", text: "Ce que {name} avait rêvé au premier jour s'est réalisé." },
    level: { title: "{name} grandit dans sa fonction", text: "Le souverain a atteint le niveau {detail}." }, ailing: { title: "La santé de {name} faiblit", text: "Les guérisseurs ont écrit un seul mot : {health}." }, ageing: { title: "{detail} ans pour {name}", text: "La ville a allumé une lampe pour chaque dizaine d'années." }, shortage: { title: "Pénurie : {resource}", text: "Il n'y avait pas assez de {resource} dans la ville cette semaine-là." },
  },
  story: {
    opened: "{name} monta sur le trône à l'âge de {age}. {accession}.", ruled: "Le règne a duré {length}.", ruling: "Le règne dure depuis {length}.", grew: "La ville est passée de {before} à {after} habitants", levels: " et du niveau {before} au niveau {after}", works: "{count} chantiers ont été achevés.", decisions: "Décisions royales prises : {count}.", children: "{count} enfants sont nés ou ont été adoptés.", child: "Un enfant est né ou a été adopté.",
    ambitionDone: "L'ambition du règne s'est accomplie : {goal}.", ambitionLost: "Une ambition est restée inachevée : {goal}.", ended: { death: "Il prit fin à la mort de {name}, à {age} ans.", abdication: "Il prit fin quand {name} choisit de quitter le trône, à {age} ans." }, named: "L'histoire se souvient de {name}, {epithet}, {reason}.",
  },
};
