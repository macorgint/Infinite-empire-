import type { GrandTexts } from "../grandTexts";
import { inText } from "../inText";
import { jours } from "./words";

const event = (name: string, text: (town: string, gold: string, count: number) => string) => ({ name, text });
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

export const grandTextsFr: GrandTexts = {
  council: {
    name: "Conseil des Trônes",
    causes: { aggression: "guerre injuste", smuggling: "contrebande sous la protection de la couronne", brokenTreaty: "traité rompu", conquest: "province saisie par la force", threat: "menaces contre un trône libre" },
    measures: {
      condemn: { name: "Condamnation publique", text: "Toutes les cours entendent le verdict. La confiance envers le trône condamné baisse." }, sanctions: { name: "Sanctions", text: "Les membres qui ont voté pour commercent moins avec le condamné, et refusent la plupart des traités." },
      tradeRestrictions: { name: "Restrictions commerciales", text: "Les membres qui ont voté pour relèvent leurs droits de douane et inspectent chaque caravane." },
    },
    stances: { for: "Pour", against: "Contre", abstain: "Abstention" },
    votes: { accuser: "A déposé la plainte", accused: "Est l'accusé", ally: "Soutient un allié", relation: "Préfère l'une des deux cours", distrust: "Se méfie de l'accusé", grievance: "A son propre grief", commerce: "Protège son commerce", fear: "Craint le camp le plus fort", principle: "Condamne l'acte lui-même", persuaded: "A changé d'avis pendant les débats", undecided: "Ne voit pas de raison de choisir" },
    replies: { apologise: { name: "Présenter des excuses", text: "Admettre la faute devant les trônes. Certains votes s'adoucissent." }, compensate: { name: "Offrir une compensation", text: "Payer pour le tort. Le grief est réglé, et la plainte tombe souvent." }, deny: { name: "Tout nier", text: "Gratuit, et cru seulement par ceux qui vous font encore confiance." }, counter: { name: "Accuser en retour", text: "Rappeler aux trônes ce que l'accusateur vous a fait." } },
    topics: { peace: { name: "la paix", text: "La confiance grandit entre tous les souverains présents." }, commerce: { name: "le commerce", text: "Les cours repartent avec une meilleure opinion des marchands des autres." }, science: { name: "la science", text: "Les invités partagent leurs découvertes. La recherche y gagne du savoir." } },
    refusals: { noCause: "Ils n'ont rien fait que le Conseil jugerait.", caseOpen: "Une plainte entre vous est déjà débattue.", caseClosed: "Ce débat est terminé.", answered: "Vous avez déjà répondu.", involved: "Ce trône est partie à l'affaire.", lobbied: "Vous avez déjà parlé de cette affaire à cette cour.", summitSoon: "Les trônes se sont réunis récemment. Attendez avant le prochain sommet.", atWarHost: "Personne ne vient au sommet d'un trône en guerre.", fallen: "Ce royaume n'existe plus." },
    outcomes: { adopted: "Adoptée", rejected: "Rejetée", withdrawn: "Retirée" }, verdicts: { adopted: "La mesure est adoptée.", rejected: "La plainte est rejetée.", withdrawn: "La plainte est retirée." },
  },
  courts: {
    grievances: { war: "A mené une guerre", conquest: "A pris une province", brokenTreaty: "A rompu un traité", smuggling: "A fait de la contrebande", threat: "A proféré des menaces", desertion: "A laissé un allié seul", embargo: "A fermé ses marchés", espionage: "A envoyé des espions" },
    interests: { water: "Une eau assurée", food: "Des vivres", stone: "De la pierre à bâtir", crystals: "Du crystal", market: "Le contrôle du commerce", border: "De nouvelles terres", claims: "Des provinces perdues", security: "Des frontières sûres", learning: "De nouvelles techniques", peace: "Une paix durable" },
    reasons: {
      claim: "ce royaume y a une vieille revendication", weakNeighbour: "son voisin lui semblait trop faible pour résister", ambition: "cela sert l'ambition de qui le gouverne", threat: "ce royaume se sent menacé", sharedEnemy: "ils ont un ennemi commun", friendship: "les deux cours s'entendent bien",
      need: "son peuple manque de ce que d'autres possèdent", weariness: "son peuple est las de la guerre", victory: "les gains lui suffisaient", defeat: "la victoire était hors d'atteinte", distrust: "on s'y méfie de {x}", grievance: "on n'y a pas oublié ce qu'a fait {x}", wealth: "son trésor le permet",
      temper: "le nouveau règne voit le monde autrement", defence: "la guerre l'exige", unrest: "son trône et ses provinces s'agitent", relation: "les relations avec {x} sont trop froides", interest: "le marché lui rapporte trop peu", obligation: "sa parole était déjà donnée ailleurs",
      strength: "le rapport de forces plaide contre", commerce: "ce royaume veut s'enrichir par le commerce", policy: "sa politique le demande", aggression: "ce royaume condamne l'agression",
      weakness: "son armée est bien plus faible que celles d'alentour", dependence: "ce royaume dépend trop d'un seul marché", succession: "un trône a besoin d'héritiers",
    },
    decisions: {
      war: (x) => `est entré en guerre contre ${x}`, peace: (x) => `a fait la paix avec ${x}`, treaty: (x, treaty) => `a signé avec ${x} (${lower(treaty)})`, summit: "a convoqué un sommet des trônes", refusal: (x, act) => `a refusé à ${x} (${lower(act)})`,
      recruit: (unit) => `forme des troupes (${lower(unit)})`, work: (land, work) => `a commencé des travaux à ${land} (${lower(work)})`, expand: (land) => `a envoyé des émissaires vers ${land}`, study: (tech) => `étudie une technique (${tech})`, lane: (x, good) => `a ouvert une route avec ${x} (${inText(good)})`,
      rivalry: (x) => `a fait de ${x} son rival déclaré`, complaint: (x, cause) => `a accusé ${x} devant le Conseil (${cause})`, vote: (x) => `a voté au Conseil sur ${x}`, embassy: (x) => `a ouvert une ambassade avec ${x}`, aid: (x) => `a envoyé de l'aide à ${x}`,
      breach: (x, treaty) => `a rompu sa parole envers ${x} (${lower(treaty)})`, bloc: (x, kind) => `a formé un bloc avec ${x} (${lower(kind)})`, embargo: (x) => `a fermé ses marchés à ${x}`, secret: "a préparé quelque chose à huis clos", grain: (x) => `a acheté du grain à ${x}`, wedding: (name) => `a célébré le mariage de ${name}`, heir: (name) => `a désigné ${name} pour hériter du trône`, newRuler: (name) => `a couronné ${name}`, withdrew: (x, treaty) => `s'est retiré d'un traité avec ${x} (${lower(treaty)})`,
    },
    others: "ses voisins", because: (kingdom, act, reason) => `${kingdom} ${act}, car ${reason}.`,
  },
  army: {
    traits: {
      brilliantStrategist: { name: "Stratégie brillante", good: "Plus de force dans chaque bataille, surtout en contournement.", bad: "Les plans audacieux consomment plus de vivres." }, defensiveExpert: { name: "Maîtrise défensive", good: "Une très forte défense, avec moins de pertes.", bad: "Hésite à l'attaque." },
      aggressiveCommander: { name: "Commandement agressif", good: "Une forte attaque, meilleure encore dans un assaut.", bad: "Perd bien plus de soldats, et défend mal." }, desertSpecialist: { name: "Spécialité du désert", good: "Règne sur les dunes, le sable et la roche. Économise les vivres.", bad: "Un peu moins de force partout ailleurs." },
      siegeEngineer: { name: "Génie des sièges", good: "Ouvre les murs bien plus vite.", bad: "Moins de talent en bataille rangée." }, logisticsExpert: { name: "Maîtrise logistique", good: "L'armée reste ravitaillée loin de chez elle.", bad: "Un peu moins de force au combat." },
      cautiousCommander: { name: "Commandement prudent", good: "Bien moins de pertes, et de bonnes retraites.", bad: "Des marches plus lentes et des attaques plus faibles." }, inspirationalLeader: { name: "Présence inspirante", good: "Les soldats gardent courage, même après une défaite.", bad: "Supporte mal les longs sièges." },
      ruthlessTactician: { name: "Tactique impitoyable", good: "Gagne à tout prix.", bad: "Le prix se paie en vies et en moral." }, inexperienced: { name: "Inexpérience", good: "Apprend vite. Ce trait s'efface après quelques batailles.", bad: "Moins de force, et des résultats plus difficiles à prévoir." },
    },
    fames: { unknown: "Inconnu du public", known: "Connu dans l'armée", famous: "Célèbre", legend: "Une légende vivante" }, dangers: { none: "Aucune menace pour le trône", watch: "Agitation : à surveiller", serious: "Danger : pourrait retourner l'armée contre vous" }, categories: { standard: "Infanterie ordinaire", professional: "Régiments professionnels", royal: "Garde royale", specialised: "Formations spécialisées" },
    approaches: {
      assault: { name: "Assaut direct", text: "Briser la ligne d'un coup. Les troupes lourdes excellent, les pertes sont élevées. Bon contre les troupes de tir." }, balanced: { name: "Engagement équilibré", text: "Ni faiblesse, ni surprise. Meilleur avec plusieurs sortes de troupes." }, defensive: { name: "Formation défensive", text: "Tenir et les user. Idéal sur votre propre terrain. Faible contre un contournement." },
      flank: { name: "Contournement", text: "Les prendre de côté en terrain ouvert. Demande des troupes mobiles." }, ranged: { name: "Pression à distance", text: "Frapper de loin. Demande des tireurs ou de l'artillerie. Faible si l'ennemi s'approche." }, withdraw: { name: "Repli stratégique", text: "Quitter le terrain en bon ordre. Vous perdez le sol et sauvez l'armée." },
    },
    tactics: { troops: "Vos troupes pour ce plan", terrain: "Le terrain", counter: "Le plan de l'ennemi", morale: "Le moral", variety: "Le mélange des troupes", role: "Attaque ou défense", retreat: "Abandon du terrain" },
    estimates: { strongAdvantage: "Net avantage", slightAdvantage: "Léger avantage", balanced: "Bataille équilibrée", slightDisadvantage: "Léger désavantage", severeDisadvantage: "Net désavantage" }, phases: { opening: "Ouverture", clash: "Choc", turn: "Tournant", outcome: "Issue" },
    consequences: {
      landOpen: "La route de la province est ouverte. Elle peut maintenant être occupée ou assiégée.", siegeBroken: "Le siège est rompu.", armyShattered: "L'armée battue a perdu plus d'un tiers de ses soldats. Il lui faudra un long repos.", retreat: "L'armée battue se replie vers la terre sûre la plus proche et se regroupe.",
      warTurned: "Cette victoire pèse lourd dans le cours de la guerre.", commanderFamed: "Un nom est né au commandement. L'armée écoute, et la cour aussi.", withdrawn: "L'armée a quitté le terrain en bon ordre et gardé l'essentiel de ses forces.", stalemate: "Aucun camp n'a vraiment gagné. La prochaine bataille est ouverte.",
    },
    endings: { surrender: "les défenseurs se rendent.", assault: "les murs sont pris d'assaut.", breached: "la brèche est ouverte et la garnison renonce.", famine: "la faim ouvre les portes.", withdrawal: "les défenseurs s'échappent.", abandoned: "les assiégeants renoncent.", relief: "une armée de secours sauve la ville.", terms: "les portes s'ouvrent aux conditions convenues." },
  },
  routes: {
    statuses: {
      proposed: { name: "Proposée", text: "Un autre royaume suggère cette route. Rien n'existe tant que vous ne la confirmez pas." }, construction: { name: "En construction", text: "On construit des puits, des étapes et des dépôts." }, active: { name: "Active", text: "Les caravanes voyagent normalement." },
      disrupted: { name: "Perturbée", text: "Quelque chose retient les caravanes. Cela passera, ou demande votre attention." }, blockaded: { name: "Bloquée", text: "Une armée ennemie ou un siège coupe la route." }, suspended: { name: "Suspendue", text: "Mise en pause par vous, ou fermée par la politique." }, closed: { name: "Fermée", text: "Cette route n'existe plus." },
    },
    needs: { access: "Marché ouvert", technology: "Technique de transport", roads: "Routes sur le trajet", accord: "Accord commercial ou alliance", pilot: "Un marchand à sa tête" },
    laneReasons: { surplus: "L'un a plus qu'il ne lui faut", shortage: "L'un en manque", ambition: "Un souverain veut contrôler le commerce", friendship: "Les deux cours sont proches" }, laneStatuses: { active: "Active", disrupted: "Perturbée", blockaded: "Bloquée", suspended: "Suspendue" },
  },
  routeEvents: {
    delivery: event("Livraison", (town) => `Marchandises livrées à ${town}.`), demand: event("Nouvelle demande", (town) => `Les acheteurs de ${town} réclament davantage de vos marchandises. Les prix y montent.`), dispute: event("Litige entre marchands", (town, gold) => `Des marchands se querellent sur les poids à ${town}. Régler l'affaire coûte ${gold} cobalt.`),
    bandits: event("Activité de bandits", (town, gold, count) => `Des bandits guettent la route de ${town}. Pertes de ${gold} cobalt, et la prochaine caravane attend ${jours(count)}.`), theft: event("Vol", (town, gold) => `Un camp sans garde sur la route de ${town} se fait voler ${gold} cobalt.`),
    tension: event("Tension politique", (town, _gold, count) => `À ${town}, les officiers trouvent de nouveaux papiers à demander. La caravane attend ${jours(count)}.`), borderClosed: event("Frontière fermée", (town, _gold, count) => `Des troubles ferment une frontière sur la route de ${town} pendant ${jours(count)}.`),
    inspection: event("Inspection des douanes", (town, _gold, count) => `Les douaniers ouvrent chaque caisse destinée à ${town}. Temps perdu : ${jours(count)}.`), incident: event("Incident diplomatique", (town) => `Un mot malheureux à la porte de ${town} arrive jusqu'au palais. La relation en souffre.`),
    breakdown: event("Panne de transport", (town, gold, count) => `Une panne sur la route de ${town} coûte ${gold} cobalt et ${jours(count)}.`), opportunity: event("Bonne affaire", (town, gold) => `Un partenaire reconnaissant de ${town} partage une bonne affaire : ${gold} cobalt.`),
  },
  proposals: { reasons: { shortage: "Leur peuple en manque.", surplus: "Ils en ont plus qu'il ne leur en faut.", friendship: "Ils veulent renforcer l'amitié." }, note: (kingdom, town, good, reason) => `${kingdom} propose une route commerciale vers ${town} (${good}). ${reason}` },
};
