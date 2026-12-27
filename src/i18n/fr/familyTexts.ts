import { CAPITAL_NAME } from "@/core/world/capital";
import type { FamilyTexts } from "../familyTexts";
import { jours, nb } from "./words";

const wishes: FamilyTexts["wishes"] = {
  courtSeat: { ask: "une place à la cour", how: "Nommez l'un de ses membres à une charge de cour." }, union: { ask: "un mariage avec la maison royale", how: "Arrangez un mariage entre l'un de ses membres et un proche du trône." }, governorship: { ask: "le gouvernement d'une province", how: "Confiez une province à l'un de ses membres." },
  command: { ask: "le commandement d'une armée", how: "Confiez une armée à l'un de ses membres." }, scholar: { ask: "une place parmi les savants", how: "Placez l'un de ses membres dans l'équipe de recherche." }, journey: { ask: "la conduite d'une expédition", how: "Envoyez l'un de ses membres à la tête d'une expédition." }, caravan: { ask: "la gestion d'une route commerciale", how: "Confiez une route de caravanes à l'un de ses membres." },
};

export const familyTextsFr: FamilyTexts = {
  houseKinds: {
    royal: { name: "Maison royale", text: "La famille qui tient le trône." }, noble: { name: "Maison noble", text: "Vieilles terres, vieux droits, longue mémoire." }, political: { name: "Maison de scribes", text: "Les siens écrivent les lois et les lisent à voix haute." },
    merchant: { name: "Maison marchande", text: "Des caravanes, des entrepôts et des amis utiles." }, military: { name: "Maison d'armes", text: "Ses enfants apprennent la marche avant la danse." }, religious: { name: "Maison du temple", text: "Elle garde les rites et les calendriers." },
    provincial: { name: "Maison de province", text: "Son pouvoir commence où s'arrête la route pavée." }, scholarly: { name: "Maison savante", text: "Elle prête des livres, et se souvient de qui les rend." }, rising: { name: "Maison montante", text: "Son fondateur peut encore raconter l'histoire lui-même." },
  },
  kin: { spouse: "Conjoint", formerSpouse: "Ancien conjoint", parent: "Parent", adoptiveParent: "Parent adoptif", child: "Enfant", adoptiveChild: "Enfant adoptif", sibling: "Frère ou sœur", halfSibling: "Demi-frère ou demi-sœur", grandparent: "Grand-parent", grandchild: "Petit-enfant", auntUncle: "Tante ou oncle", nieceNephew: "Nièce ou neveu", cousin: "Cousinage", sameHouse: "Même maison" },
  bonds: { loving: "Amour", affectionate: "Affection", respectful: "Respect", friendly: "Amitié", distant: "Distance", jealous: "Jalousie", suspicious: "Méfiance", resentful: "Rancœur", rivalrous: "Rivalité", hostile: "Hostilité" },
  bondReasons: {
    kin: "Lien de famille", affinity: "Accord de leurs caractères", temper: "Leur nature", childhood: "Une enfance partagée", quarrel: "Une dispute", passedOver: "Le trône donné à un autre", rivalry: "Rivalité", wedding: "Leur mariage", child: "Un enfant ensemble", grief: "Un deuil partagé", favour: "Une faveur", slight: "Un affront", journey: "Un voyage ensemble", romance: "Une histoire d'amour",
    reconciled: "Une réconciliation", plot: "Un complot partagé", guidance: "Des leçons ensemble", succession: "La succession", secret: "Un secret révélé", friendship: "Amitié", promise: "Une promesse",
  },
  stages: { infant: "Petite enfance", child: "Enfance", adolescent: "Adolescence", adult: "Âge adulte", elderly: "Grand âge" },
  paths: {
    political: { name: "Politique", text: "Discours, alliances et art de sentir une salle. Forme le charisme, puis la diplomatie." }, military: { name: "Militaire", text: "Commandement, ravitaillement et discipline. Forme l'art militaire, puis l'administration." }, scientific: { name: "Scientifique", text: "Machines, étoiles et méthode. Forme l'érudition, puis l'administration." },
    diplomatic: { name: "Diplomatique", text: "Langues et patience. Forme la diplomatie, puis le charisme." }, religious: { name: "Religieuse", text: "Rites, histoire et présence. Forme le charisme, puis l'érudition." }, economic: { name: "Économique", text: "Comptes, marchés et risque. Forme l'administration, puis la diplomatie." }, administrative: { name: "Administrative", text: "Loi, ordre et décisions justes. Forme l'administration, puis l'érudition." },
    courtly: { name: "De cour", text: "Les manières, la musique et l'art de rire au bon moment. Forme le charisme, puis la diplomatie." }, traditional: { name: "Noblesse traditionnelle", text: "Domaines, chevaux et vieux récits. Forme l'administration, puis l'art militaire." },
  },
  grades: { poor: "Faible", fair: "Correct", good: "Bon", brilliant: "Brillant" },
  wishes,
  plots: {
    claimant: { name: "Soutien à une prétention", text: "Cette maison rassemble discrètement des amis pour {target}.", end: "Votre légitimité baisse et la prétention s'enhardit." }, rumours: { name: "Rumeurs nuisibles", text: "Des histoires sur le trône voyagent de la cuisine au marché.", end: "Votre réputation et votre légitimité baissent." },
    privilege: { name: "Faux privilèges", text: "De vieux documents apparaissent, qui dispensent cette maison d'impôts.", end: "Le trésor perd du cobalt et la maison s'enrichit." }, powerBase: { name: "Un pouvoir à part", text: "Dans la province de {target}, on demande désormais à cette maison avant de vous demander à vous.", end: "La maison gagne une grande influence et votre légitimité baisse." },
    appointment: { name: "Une campagne pour une charge", text: "Quelqu'un manœuvre pour écarter {target} de la cour.", end: "Votre ministre ne croit plus en vous, et une rivalité durable commence." },
  },
  plotAnswers: { negotiate: { name: "Négocier", text: "Parler avant qu'il ne mûrisse. Cela peut échouer, mais ralentit toujours le complot." }, reward: { name: "Récompenser", text: "Acheter la paix. La maison s'enrichit et les autres en prennent note." }, punish: { name: "Punir", text: "Reprendre influence et richesse. La maison n'oubliera pas." }, ignore: { name: "Attendre", text: "Ne rien faire pour l'instant. Le complot continue." } },
  matters: {
    siblingRivalry: {
      title: ({ first, second }) => `${first} et ${second} ne se parlent plus`, text: ({ first, second }) => `Les serviteurs portent des messages entre deux chambres qui partagent un mur. ${first} et ${second} croient chacun que l'autre a votre préférence, et la cour commence à choisir son camp.`,
      choices: { reconcile: { name: "Les réunir", text: "Une longue soirée, sans témoin, et toute votre attention." }, favourFirst: { name: "Soutenir le plus âgé des deux", text: "La querelle finit en public et continue en privé." }, separate: { name: "Donner une demeure à chacun", text: "La distance coûte du cobalt, et elle aide." }, ignore: { name: "Les laisser régler cela", text: "Ils le feront, d'une façon ou d'une autre." } },
    },
    coldMarriage: {
      title: ({ first, second }) => `Un mariage froid : ${first} et ${second}`, text: ({ first, second }) => `${first} et ${second} dînent aux deux bouts d'une très longue table. Les musiciens ont demandé à être excusés.`,
      choices: { counsel: { name: "Demander au temple de les conseiller", text: "Des mots patients, deux fois par semaine." }, duty: { name: "Leur rappeler leur devoir", text: "Ils se montreront ensemble et vous en voudront." }, ignore: { name: "Rester en dehors", text: "C'est leur mariage. La ville en parlera quand même." } },
    },
    giftedChild: {
      title: ({ child }) => `Un don remarquable : ${child}`, text: ({ child }) => `Les précepteurs n'ont plus de questions. ${child} commence à répondre à celles qu'ils gardaient pour l'an prochain.`,
      choices: { tutor: { name: "Nommer un précepteur renommé", text: "Le meilleur enseignant libre prend l'enfant, avec une longueur d'avance." }, modest: { name: "Préserver une enfance ordinaire", text: "Des amis, des jeux et des genoux écorchés." }, ignore: { name: "Ne rien faire de spécial", text: "Le don trouvera son chemin, ou non." } },
    },
    unsuitableLove: {
      title: ({ person, lover }) => `${person} et ${lover}`, text: ({ person, lover, house1 }) => `On a vu ${person} sur les marches du canal avec ${lover}, de la maison ${house1}, une famille qui aime peu le trône. La conversation ne portait pas sur l'irrigation.`,
      choices: { bless: { name: "Bénir le mariage", text: "L'amour gagne, et leur maison se rapproche du trône." }, forbid: { name: "L'interdire", text: "L'ordre est sauf. Un cœur ne l'est pas." }, distract: { name: "Les envoyer en mission, séparément", text: "Voyager coûte cher, et c'est souvent efficace." }, ignore: { name: "Détourner les yeux", text: "Les marches du canal ont une bonne acoustique." } },
    },
    houseFeud: {
      title: ({ house1, house2 }) => `La maison ${house1} contre la maison ${house2}`, text: ({ house1, house2 }) => `Deux cortèges se sont croisés sur un pont étroit et aucun n'a cédé. La circulation de ${CAPITAL_NAME} s'est arrêtée tout un après-midi. ${house1} et ${house2} attendent que vous disiez qui avait raison.`,
      choices: { mediate: { name: "Arbitrer", text: "Lent et coûteux, mais durable." }, sideFirst: { name: "Donner raison à la première", text: "Une amie gagnée, une amie perdue." }, sideSecond: { name: "Donner raison à la seconde", text: "Une amie gagnée, une amie perdue." }, ignore: { name: "Élargir le pont plus tard", text: "Aucune ne se sentira écoutée." } },
    },
    privilegeRequest: {
      title: ({ house1 }) => `La maison ${house1} demande un privilège`, text: ({ head, house1 }) => `${head} vous rappelle, poliment et longuement, tout ce que la maison ${house1} a fait pour ${CAPITAL_NAME}. La liste s'achève par une demande.`,
      choices: { grant: { name: "L'accorder", text: "Un cadeau généreux que d'autres appelleront faiblesse." }, bargain: { name: "Marchander", text: "Un privilège plus petit, et payé." }, refuse: { name: "Refuser", text: "La loi est la même pour tous." }, ignore: { name: "Laisser sans réponse", text: "Le silence est aussi une réponse." } },
    },
    merchantPower: {
      title: ({ house1 }) => `La fortune de la maison ${house1}`, text: ({ merchant, house1, house2 }) => `Les caravanes ont enrichi la maison ${house1}, et ${merchant} achète désormais des choses qui s'héritaient autrefois. La maison ${house2} y voit une insulte. Plusieurs personnes ont demandé un prêt.`,
      choices: { partner: { name: "S'associer", text: "Le trône partage les bénéfices. Les vieilles familles le remarquent." }, tax: { name: "Taxer la fortune", text: "La loi s'applique d'abord aux bourses pleines." }, balance: { name: "Équilibrer les maisons", text: "Des charges pour les vieux noms, des contrats pour les nouveaux." }, ignore: { name: "Laisser parler l'argent", text: "Il parlera. D'autres répondront." } },
    },
    elderCounsel: {
      title: ({ elder }) => `${elder} demande une heure de votre temps`, text: ({ elder }) => `${elder} a vu plus de règnes que la plupart des murs et voudrait vous parler de deux erreurs, de préférence avant que vous ne les commettiez.`,
      choices: { listen: { name: "Écouter", text: "Les vieilles amitiés ont de la valeur à la cour." }, honour: { name: "Donner un dîner en son honneur", text: "La maison montre qu'elle honore les siens." }, ignore: { name: "Remettre à plus tard", text: "On comprendra. On s'en souviendra aussi." } },
    },
    disputedThrone: {
      title: ({ rival }) => `${rival} dispute la couronne`, text: ({ rival }) => `Le nouveau règne est jeune et ${rival} compte ses partisans. Personne n'a encore tracé de ligne, mais chacun fait attention à l'endroit où il se tient.`,
      choices: { treat: { name: "Négocier un accord", text: "Des honneurs et des terres contre un serment public." }, oath: { name: "Exiger un serment devant la cour", text: "Ferme, et peu coûteux." }, exile: { name: `Éloigner cette personne de ${CAPITAL_NAME}`, text: "Sûr aujourd'hui. Amer pendant des années." }, ignore: { name: "Ignorer la prétention", text: "Une prétention laissée seule ressemble à une prétention admise." } },
    },
    foreignClaim: {
      title: ({ claimant, kingdom }) => `Une revendication de ${claimant} : ${kingdom}`, text: ({ claimant, kingdom }) => `Un nouveau règne commence chez ${kingdom}, et par le sang ${claimant} pourrait demander sa part. Leurs émissaires l'ont remarqué et se montrent d'une courtoisie inhabituelle.`,
      choices: { press: { name: "Faire valoir la revendication", text: "Vous gagnez une revendication sur une de leurs provinces, et leur méfiance." }, trade: { name: "Vendre la revendication", text: "Ils paient bien une signature discrète." }, renounce: { name: "Y renoncer avec grâce", text: "Un geste dont ils se souviendront." }, ignore: { name: "Ne rien dire", text: "Laissez-les se poser la question." } },
    },
    secretRumour: {
      title: ({ person, other }) => `Des murmures sur ${person} et ${other}`, text: ({ person, other }) => `On voit ${person} et ${other} sortir par la même porte, toujours à cinq minutes d'écart. Le palais a commencé à chronométrer. Le secret ne tiendra pas.`,
      choices: { confess: { name: "Dire la vérité", text: "La réputation en souffre, mais moins que dans un scandale." }, endIt: { name: "Y mettre fin sans bruit", text: "La rumeur s'efface, et une amitié avec elle." }, payOff: { name: "Acheter le silence", text: "La rumeur retombe. Elle ne disparaît pas." }, ignore: { name: "Ne rien dire", text: "Les murmures grandiront tout seuls." } },
    },
    secretChild: {
      title: ({ child }) => `La parenté de ${child}`, text: ({ child, parent, other }) => `${child} est l'enfant de ${parent} et de ${other}, hors mariage, et tout le monde le sait maintenant. La cour attend ce que dira le trône.`,
      choices: { acknowledge: { name: "Reconnaître l'enfant", text: "C'est honnête. L'enfant a un parent, et aucun droit au trône." }, legitimise: { name: "Légitimer l'enfant", text: "L'enfant entre dans la succession. Les héritiers et les vieilles maisons protesteront." }, deny: { name: "Tout nier", text: "L'enfant ne l'oubliera pas, et l'autre famille non plus." }, ignore: { name: "Refuser de répondre", text: "Tout le monde répondra à votre place." } },
    },
    risingHouse: {
      title: ({ founder }) => `${founder} demande un nom`, text: ({ founder }) => `${founder} a bien servi le trône sans grand nom pour signer. Quelques familles loyales suivent déjà. Les vieilles maisons surveillent la porte.`,
      choices: { raise: { name: "Fonder une maison", text: "Une maison reconnaissante, et des voisines jalouses." }, reward: { name: "Récompenser le service", text: "Du cobalt plutôt qu'un blason." }, refuse: { name: "Refuser", text: "L'ordre ancien est gardé." }, ignore: { name: "Remettre à plus tard", text: "C'est un refus, en plus poli." } },
    },
    fallingHouse: {
      title: ({ house1 }) => `La maison ${house1} s'éteint`, text: ({ head, house1 }) => `La moitié des chambres de la maison ${house1} sont fermées, et l'argenterie a été vendue en secret, deux fois. ${head} demande une audience et prétend vouloir parler du temps.`,
      choices: { save: { name: "Sauver la maison", text: "Elle vous devra son nom." }, absorb: { name: "Reprendre ses domaines", text: "La maison perd son rang, le trésor y gagne." }, ignore: { name: "Laisser le temps décider", text: "La maison perdra son rang." } },
    },
    brokenPromise: {
      title: ({ house1 }) => `La maison ${house1} se souvient d'une promesse`, text: ({ person, house1 }) => `Au mariage de ${person}, le trône a donné sa parole à la maison ${house1}. Le délai s'achève, et ils ont apporté le contrat, plié à la bonne page.`,
      choices: { repay: { name: "Offrir une compensation", text: "Règle la promesse en cobalt et en influence." }, explain: { name: "Expliquer le retard", text: "La promesse tient toujours, et le délai aussi." }, ignore: { name: "Changer de sujet", text: "Eux n'en changeront pas." } },
    },
    foreignCustoms: {
      title: ({ spouse }) => `${spouse} garde des usages étrangers`, text: ({ spouse, kingdom, house1 }) => `${spouse} a rapporté de la musique, des prières et un petit déjeuner très matinal. Origine : ${kingdom}. Une partie de la cour est sous le charme. La maison ${house1} ne l'est pas.`,
      choices: { embrace: { name: "Accueillir ces usages", text: "La cour s'ouvre un peu. Les gardiens des traditions protestent." }, blend: { name: "Mêler les deux traditions", text: "Deux fois plus de fêtes, et personne de vraiment content." }, refuse: { name: "Imposer les usages de Nephar", text: "La tradition est sauve, et le conjoint se glace." }, ignore: { name: "Laisser décider les cuisines", text: "Elles décideront mal." } },
    },
    traditionalists: {
      title: () => "Les gardiens des traditions protestent", text: ({ head, house1, kingdom }) => `${head}, de la maison ${house1}, parle pour ceux qui craignent que Nephar ne ressemble peu à peu à un autre royaume : ${kingdom}. Le discours fut long, et la salle pleine.`,
      choices: { reassure: { name: "Les rassurer", text: "De l'influence en moins, du calme en plus." }, oath: { name: "Jurer sur les anciennes lois", text: "La légitimité monte ici, la confiance baisse là-bas." }, dismiss: { name: "Les renvoyer chez eux", text: "Vous paraissez moderne. Ils cherchent des alliés." }, ignore: { name: "Les laisser parler", text: "Ils ne s'en priveront pas." } },
    },
    forbiddenFriend: {
      title: ({ child, friend }) => `L'amitié de ${child} et de ${friend}`, text: ({ child, friend, house1 }) => `${child} et ${friend} ne se quittent plus. Ce serait charmant si ${friend} n'appartenait pas à la maison ${house1}, qui ne vous aime pas, par tradition.`,
      choices: { allow: { name: "Bénir cette amitié", text: "Deux personnes plus proches, et peut-être deux maisons." }, forbid: { name: "L'interdire", text: "Elle continuera, ou elle manquera." }, listen: { name: "Demander ce qui s'y dit", text: "C'est utile, et un peu triste." }, ignore: { name: "Les laisser tranquilles", text: "Les amitiés demandent rarement la permission." } },
    },
    comingOfAge: {
      title: ({ person }) => `${person} atteint sa majorité`, text: ({ person }) => `C'est aujourd'hui la majorité de ${person}. La famille attend un geste, et le tailleur a déjà envoyé sa note.`,
      choices: { ceremony: { name: "Donner une grande cérémonie", text: "Toute la cour apprendra ce nom." }, journey: { name: "Offrir un premier voyage", text: "Les routes enseignent ce que les maîtres ne peuvent pas." }, duty: { name: "Parler de devoir", text: "C'est sérieux, utile et un peu décevant." }, ignore: { name: "Envoyer un mot", text: "Un mot assez court." } },
    },
    inheritanceQuarrel: {
      title: ({ first, second }) => `${first} et ${second} se disputent l'héritage`, text: ({ first, second }) => `Le règne passé laisse un trône, mais aussi des maisons, des chevaux et des bijoux. ${first} et ${second} ont chacun fait une liste. Les listes sont identiques.`,
      choices: { divide: { name: "Payer la différence", text: "Le trésor achète la paix de la famille." }, eldest: { name: "Tout donner au premier rang", text: "Une loi claire, un orgueil blessé." }, arbitrate: { name: "Juger pièce par pièce", text: "Une longue semaine, et moins de rancunes." }, ignore: { name: "Les laisser se disputer", text: "Ils le feront, pendant des années." } },
    },
    ageOfChange: {
      title: ({ elder }) => `${elder} n'aime pas le nouvel âge`, text: ({ elder, house1 }) => `Le nouvel âge va vite. ${elder}, à la tête de la maison ${house1}, demande à voix haute qui fut consulté, et si le temps passé était vraiment si mauvais.`,
      choices: { explain: { name: "Expliquer et associer", text: "C'est plus lent, et plus solide." }, push: { name: "Aller de l'avant", text: "Du prestige maintenant, de la rancune plus tard." }, slow: { name: "Ralentir les réformes", text: "On vous respecte, un peu en retard." }, ignore: { name: "Laisser grogner", text: "Ils ont de l'entraînement." } },
    },
    viceroyDemands: {
      title: ({ kingdom }) => `Des conditions venues de ${kingdom}`, text: ({ ruler, kingdom }) => `Le conseil de ${kingdom} reconnaît ${ruler}, mais veut que ses impôts restent au pays et que ses lois se lisent avec son propre accent.`,
      choices: { grant: { name: "Financer leurs projets", text: "Une bonne volonté qui coûte cher." }, confirmLaws: { name: "Confirmer leurs lois", text: "Cela les rassure. Vos juristes, moins." }, refuse: { name: "Refuser", text: "Une seule couronne donne les ordres. Ils l'ont remarqué." }, ignore: { name: "Retarder la réponse", text: "Ils y liront un refus." } },
    },
    unionUnrest: {
      title: ({ kingdom }) => `Des troubles : ${kingdom}`, text: ({ holder, kingdom }) => `Pays : ${kingdom}. La foule crie que la place de ${holder} est ailleurs. Si rien ne change, l'union finira dans la rue.`,
      choices: { concede: { name: "Céder du terrain", text: "Des charges, de l'argent et des excuses publiques." }, garrison: { name: "Envoyer des troupes", text: "L'ordre revient, l'affection non." }, ignore: { name: "Attendre", text: "Une foule rentre parfois chez elle. Pas celle-ci." } },
    },
  },
  records: {
    founded: (who) => `Maison fondée par ${who}`, head: (who) => `${who} prit la tête de la maison`, birth: (who, parent) => `Naissance de ${who}, enfant de ${parent}`, death: (who, age) => `Mort de ${who}, à ${nb(Number(age), "an")}`,
    marriage: (who, partner) => `Mariage de ${who} avec ${partner}`, wishMet: (_, wish) => `Le trône accorda ${wishes[wish as keyof typeof wishes].ask}`, wishLost: (_, wish) => `Le trône n'accorda pas ${wishes[wish as keyof typeof wishes].ask}`,
    plot: () => "Le trône enquêta sur la maison", privilege: (_, detail) => (detail === "honoured" ? "Le trône honora la maison" : "La maison reçut un privilège"), punished: () => "Le trône punit la maison", feud: (_, other) => `Querelle avec la maison ${other}`, peace: (_, other) => `Paix avec la maison ${other}`,
    landed: (_, land) => `La maison reçut une province : ${land}`, landless: (_, land) => (land ? `La maison perdit une province : ${land}` : "La maison perdit une province"), risen: () => "La maison entra dans la noblesse", fallen: () => "La maison perdit son rang",
  },
  stanceReasons: { head: "Opinion de son chef", offices: "Charges tenues", union: "Mariage avec la maison royale", reputation: "Votre réputation", legitimacy: "Votre légitimité", wealth: "Coffres vides" },
  matchReasons: {
    terms: "Les termes que vous offrez", wish: "La maison espère une union", bargain: "Humeur des négociations", standing: "Réputation de votre proche", lastOfLine: "Le dernier espoir de leur lignée", royalBlood: "Un sang royal ne se donne pas à la légère", birth: "Circonstances de la naissance", refused: "Un refus récent",
    relation: "Relations entre les royaumes", stance: "Attitude de la maison", prestige: "Prestige de votre maison", rank: "Rang à votre cour", affinity: "Accord de leurs caractères", age: "Différence d'âge", offer: "Votre offre", envoys: "Habileté de vos émissaires", noChildren: "Aucun enfant par le sang", scandal: "Scandales commerciaux" },
  odds: { likely: "Acceptation probable", uncertain: "Incertain", unlikely: "Acceptation peu probable" }, offers: { modest: "Modeste", fair: "Correcte", rich: "Riche" },
  refusals: {
    devotedHouse: "Cette maison est déjà proche du trône.", sameLaw: "C'est déjà la loi.", legitimacy: "Il vous faut 50 de légitimité pour changer la loi.", lawRest: "Le dernier changement est trop récent. Attendez quatre saisons.", notFree: "Cette personne ne peut pas se marier pour le moment.", noMatch: "Cette union n'est plus possible.", settled: "Cette affaire est déjà réglée.", searched: "Cette maison a été fouillée récemment. Attendez trois semaines.", noPlot: "Aucun complot connu n'attend de réponse.",
    weakThrone: "Il vous faut 45 de légitimité pour punir une grande maison.", notPupil: "Seuls les enfants de la maison, de 4 à 15 ans, peuvent recevoir un enseignement.", mentor: "Cet enseignant n'est plus disponible.", terms: "Ces termes ne peuvent pas se signer ensemble.",
  },
  house: (name) => `Maison ${name}`, openTree: "Montrer dans l'arbre généalogique",
  houses: {
    intro: "Les grandes maisons partagent la ville avec la vôtre. Une maison qui vous fait confiance vous prête sa force chaque semaine. Une maison négligée se met à comploter.", waiting: "En attente de votre parole", quiet: "Aucune affaire de famille n'attend de réponse.", head: "Chef", founder: "Fondation", members: "Membres", attitude: "Attitude envers le trône", settles: (value) => `Elle tend vers ${value}`, why: "Pourquoi cette attitude ?",
    prestige: "Prestige", influence: "Influence", wealth: "Richesse", allies: "Relations avec les autres maisons", records: "Annales de la maison", support: "Soutien à +40", active: "Soutien actif", wish: "Souhaite", until: (weeks) => `sous ${weeks}`, noWish: "Aucune demande pour le moment",
    honour: "Honorer cette maison", investigate: "Enquêter", investigateHelp: (chance) => `Environ ${chance} % de chances de trouver un complot s'il y en a un. Une maison qui ne cache rien s'en offense.`, whispers: "Les serviteurs baissent la voix à votre passage. Il se passe quelque chose dans cette maison.", details: "Membres et annales", living: (count) => `${count} en vie`,
    progress: "Avancée du complot", talks: (chance) => `Environ ${chance} % de chances d'y mettre fin.`, ends: "S'il réussit", deadline: (weeks) => `Sans réponse, l'affaire se règle d'elle-même dans ${weeks}.`,
  },
  matter: { cost: "Coûte", gain: "Rapporte", bond: "Leur lien", house: (name) => `Maison ${name}`, relation: "Relation", peace: "Entre les maisons" },
  marriage: {
    title: "Arranger un mariage", help: "Choisissez un parti et une offre. La dot n'est payée que s'ils acceptent, et un mariage ne crée pas d'alliance à lui seul.", none: "Aucun parti convenable n'est connu. Explorez, ou attendez que grandissent les jeunes des grandes maisons.", offer: "Dot", propose: "Envoyer la proposition", asked: (name) => `Une proposition est en route pour ${name}`, days: (days) => `réponse dans ${jours(days)}`,
    promises: "Si cela se fait", heirs: "Les enfants pourront hériter de votre trône.", noHeirs: "Aucun enfant par le sang.", claim: (kingdom) => `Vos petits-enfants auraient une revendication : ${kingdom}.`, stance: (house, points) => `Maison ${house} : ${points} envers vous.`, relation: (kingdom, points) => `Relation avec ${kingdom} ${points}.`, rivals: (houses) => `S'en offenseraient : ${houses}.`, why: "Comment ils pèsent l'offre",
    incoming: (person, partner, house) => `${house} offre la main de ${partner} à ${person}`, counter: (partner) => `La famille de ${partner} demande une meilleure dot`, theyPay: "Ils apportent", youPay: "Vous payez", accept: "Accepter", refuse: "Décliner", haggle: "Demander mieux", haggleHelp: (chance) => `Environ ${chance} %. En cas d'échec, l'offre est retirée.`, best: "Ce sont les meilleures conditions qu'ils accorderont.", waits: (days) => `Ils attendent encore ${jours(days)}.`,
  },
  education: {
    title: "Éducation", help: "La voie décide de ce qu'un enfant apprend, et un bon enseignant aide. Les résultats sont connus à 16 ans. Même la meilleure école ne peut promettre un adulte brillant.", tooYoung: "Les leçons commencent à 4 ans.", none: "Aucune voie choisie", teacher: "Enseignant", noTeacher: "Aucun enseignant attitré", quality: "Progrès", yearly: "Chaque année",
    outcome: (path, grade) => `Éducation ${path.toLowerCase()}, niveau ${grade.toLowerCase()}`, factors: { talent: "Talent naturel", mentor: "Enseignant", schools: "Écoles de l'empire", temper: "Caractère" }, switchNote: "Changer de voie conserve 60 % des progrès.",
  },
  person: { kinTitle: "Parenté", bondsTitle: "Liens", noBonds: "Aucun lien fort avec une personne en vie.", bondOf: (kind, value) => `${kind}, ${value}`, more: "Pourquoi ?", supporters: "Aurait le soutien de", noSupporters: "Aucune grande maison ne soutient ouvertement cette prétention.", foreignClaim: (names) => `Revendication par le sang : ${names}`, claimWhy: "Ce qui fonde la prétention" },
  claims: { title: "Titre d'héritier", legitimised: "Droit reçu par légitimation", kinship: "Place dans la famille", firstLine: "Premier rang de la lignée directe", designated: "Désigné par le souverain", charisma: "Présence", adopted: "Adoption", minor: "Pas encore adulte", prestige: "Prestige de la maison" },
  law: { title: "Changer la loi de succession", help: "Coûte de l'influence et 5 de légitimité. Les maisons réagissent selon leurs intérêts.", adopt: "Adopter cette loi", taste: (house, points) => `Maison ${house} ${points}`, rivals: "Qui pourrait disputer le trône", noRivals: "Personne n'a aujourd'hui à la fois le droit et le tempérament de disputer le trône." },
  tree: {
    show: "Montrer", modes: { near: "Famille proche", whole: "Toute la maison", ancestors: "Ancêtres", descendants: "Descendance" }, of: "de", house: "Maison", zoomIn: "Agrandir", zoomOut: "Réduire", centre: "Revenir au souverain", expandAll: "Ouvrir toutes les branches", expand: (name, count) => `Ouvrir la branche de ${name}, ${count} masqués`, collapse: (name) => `Fermer la branche de ${name}`,
    hint: "Glissez pour vous déplacer, choisissez une personne pour ouvrir sa fiche. La ligne turquoise mène à l'héritier, et les petits chiffres donnent l'ordre de succession.", rank: (rank) => `Rang ${rank} dans la succession`, legend: { line: "Ligne de succession", union: "Mariage", adopted: "Adoption", dead: "Mort" },
  },
};
