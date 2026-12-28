import { live } from "./language";

/*
 * Le glossaire du royaume. `forms` donne les formes reconnues dans un texte, séparées par une barre. Un mot n'y entre que
 * s'il cache une règle : le joueur qui le connaît décide mieux. Les mots ordinaires restent des mots.
 */

export interface TermText { name: string; forms: string; text: string }

const english = {
  legitimacy: { name: "Legitimacy", forms: "legitimacy", text: "How rightful your rule looks. Low legitimacy makes nobles restless, weakens laws and opens the way to rival claims. It rises with good reigns, marriages and recognised heirs." },
  prestige: { name: "Prestige", forms: "prestige", text: "The fame of your dynasty. It weighs in marriages and treaties, and it passes from one ruler to the next." },
  dynasty: { name: "Dynasty", forms: "dynasty|dynasties", text: "The family that holds the throne. You play the family, not one person: when a ruler dies, the heir continues." },
  heir: { name: "Heir", forms: "heir|heirs", text: "The person who takes the throne next. A realm without an adult, accepted heir risks a succession crisis." },
  successionCrisis: { name: "Succession crisis", forms: "succession crisis|succession crises|contested succession", text: "The throne changes hands and part of the realm refuses the new ruler. Stability falls, and rivals or houses may act. A clear adult heir and strong legitimacy prevent it." },
  regency: { name: "Regency", forms: "regency|regent", text: "When the heir is a child, a regent governs until adulthood. The realm holds, with less authority." },
  claim: { name: "Claim", forms: "claim|claims|blood claim", text: "A recognised right to a throne or a province. A claim gives a reason for war, or something to settle in a treaty." },
  vassal: { name: "Vassal", forms: "vassal|vassals|vassalage", text: "A kingdom that keeps its ruler but serves a stronger one. It pays tribute each week and is protected in return. Badly treated, it seeks its freedom." },
  tribute: { name: "Tribute", forms: "tribute", text: "Coin a vassal sends its overlord every week, taken from its own income." },
  alliance: { name: "Alliance", forms: "alliance|alliances", text: "Two crowns promise to join each other's wars. Refusing a call for help ruins trust with everyone." },
  defensivePact: { name: "Defensive pact", forms: "defensive pact|defensive pacts", text: "Each side helps only if the other is attacked. Lighter than an alliance, and easier to obtain." },
  truce: { name: "Truce", forms: "truce", text: "A fixed time after a war during which neither side may attack." },
  reparations: { name: "Reparations", forms: "reparations|war reparations", text: "Weekly payments the loser of a war owes the winner." },
  embargo: { name: "Embargo", forms: "embargo|embargoes", text: "A kingdom closes its markets to another. Routes stop earning until it is lifted." },
  sanctions: { name: "Sanctions", forms: "sanctions", text: "A penalty voted by the Council of Thrones. Members limit trade with the sanctioned kingdom." },
  bloc: { name: "Bloc", forms: "bloc|blocs", text: "Kingdoms bound by one shared interest, such as defence, trade or science. Members support each other and may stand against one rival." },
  dependency: { name: "Dependency", forms: "dependency|dependent on|depends on nephar", text: "How much a kingdom would lose if you closed your warehouses. A dependent court yields more easily, and looks for other partners." },
  casusBelli: { name: "Reason for war", forms: "reason for war|reasons for war", text: "What justifies a war in the eyes of others: a claim, an insult, a broken treaty. A war without one costs trust everywhere." },
  weariness: { name: "War weariness", forms: "war weariness|weariness", text: "How tired your people are of fighting. It grows with losses and long wars, and it lowers stability." },
  manpower: { name: "Manpower", forms: "manpower", text: "Men who can still be recruited. It refills slowly from your population and stops during a famine." },
  siege: { name: "Siege", forms: "siege|sieges", text: "An army surrounds walls until hunger or an assault opens them. The higher the walls, the longer it takes." },
  garrison: { name: "Garrison", forms: "garrison|garrisons", text: "Soldiers who stay to guard a province. They slow a siege and calm unrest." },
  integration: { name: "Integration", forms: "integration", text: "How far a conquered province feels part of your realm. Low integration means less income and more revolts. It grows with time, calm and a good governor." },
  stability: { name: "Stability", forms: "stability", text: "How calm the realm or a province is. Under 40, trouble begins. Food, fair taxes, legitimacy and garrisons raise it." },
  revolt: { name: "Revolt", forms: "revolt|revolts", text: "A province takes arms against its owner. It gives nothing until it is calmed, and it may break away." },
  faction: { name: "Faction", forms: "faction|factions", text: "A group of your realm with its own wishes: nobles, merchants, soldiers, priests. A satisfied faction gives a bonus, an angry one takes something away." },
  governor: { name: "Governor", forms: "governor|governors", text: "A person who runs a province for you. Talent raises its income and calm. A disloyal governor may plot." },
  famine: { name: "Famine", forms: "famine", text: "The granaries are empty. People die or leave, soldiers cannot be recruited and the throne loses its calm. Farms, storage, trade and purchases end it." },
  housing: { name: "Housing", forms: "housing", text: "How many people a city can lodge, by kind of home. Without a free home of the right kind, that group stops growing." },
  nobility: { name: "Nobility", forms: "nobility|nobles", text: "Old families, few and influential. They never come from ordinary homes: they need noble residences, legitimacy, and great houses to serve." },
  livingStandards: { name: "Living standards", forms: "living standards|standard of living", text: "How comfortable the homes are. Better homes bring happier people, healthier children and more newcomers." },
  workforce: { name: "Workforce", forms: "workforce", text: "Everyone able to work, by trade. A building without the right people works slowly or not at all." },
  upkeep: { name: "Upkeep", forms: "upkeep", text: "What a building or an army costs every week, for as long as it stands." },
  insight: { name: "Insight", forms: "insight", text: "What your scholars produce each week. It pays for technologies." },
  charter: { name: "Charter", forms: "charter|charters", text: "The act that turns an old town into a city you can manage and build like any other." },
  epithet: { name: "Epithet", forms: "epithet", text: "The name history gives a ruler, earned by what they did." },
  spyNetwork: { name: "Informants", forms: "informants|spy network", text: "Your eyes in a foreign kingdom. The more you have, the more of its army, treasury and plots you see." },
  plot: { name: "Plot", forms: "plot|plots|conspiracy", text: "People prepare something against the throne in secret. Informants, loyal servants and trust in the court uncover it." },
  blockade: { name: "Blockade", forms: "blockade|blockaded", text: "An enemy army stands on a trade route. Nothing passes, and nothing is earned, until it leaves." },
  councilOfThrones: { name: "Council of Thrones", forms: "council of thrones", text: "The assembly where kingdoms judge complaints and vote sanctions. Good relations win votes." },
  summ: { name: "Summ", forms: "Summ", text: "A rare plant that grows only on certain tiles. Refineries turn it into Summat." },
  summat: { name: "Summat", forms: "Summat", text: "A precious substance made from Summ. Everyone wants it, some kingdoms forbid it, and each kingdom writes its own law about it." },
} satisfies Record<string, TermText>;
export type TermId = keyof typeof english;

const french: Record<TermId, TermText> = {
  legitimacy: { name: "Légitimité", forms: "légitimité", text: "À quel point votre pouvoir paraît juste. Trop basse, elle agite les nobles, affaiblit les lois et ouvre la voie aux prétendants. Elle monte avec un bon règne, des mariages et des héritiers reconnus." },
  prestige: { name: "Prestige", forms: "prestige", text: "La renommée de votre dynastie. Il pèse dans les mariages et les traités, et passe d'un règne au suivant." },
  dynasty: { name: "Dynastie", forms: "dynastie|dynasties", text: "La famille qui tient le trône. Vous jouez la famille, pas une seule personne : à la mort du souverain, l'héritier continue." },
  heir: { name: "Héritier", forms: "héritier|héritière|héritiers|héritières", text: "La personne qui montera ensuite sur le trône. Un royaume sans héritier adulte et accepté risque une crise de succession." },
  successionCrisis: { name: "Crise de succession", forms: "crise de succession|crises de succession|succession disputée", text: "Le trône change de mains et une partie du royaume refuse le nouveau règne. La stabilité tombe, des rivaux ou des maisons peuvent agir. Un héritier adulte et reconnu l'évite." },
  regency: { name: "Régence", forms: "régence|régent|régente", text: "Quand l'héritier est un enfant, un régent gouverne jusqu'à l'âge adulte. Le royaume tient, avec moins d'autorité." },
  claim: { name: "Revendication", forms: "revendication|revendications", text: "Un droit reconnu sur un trône ou une province. Elle donne une raison de guerre, ou un sujet à régler dans un traité." },
  vassal: { name: "Vassal", forms: "vassal|vassaux|vassalité", text: "Un royaume qui garde son souverain mais en sert un plus fort. Il verse un tribut chaque semaine et reçoit une protection. Maltraité, il cherche sa liberté." },
  tribute: { name: "Tribut", forms: "tribut", text: "L'or qu'un vassal envoie chaque semaine à son suzerain, pris sur son propre revenu." },
  alliance: { name: "Alliance", forms: "alliance|alliances", text: "Deux couronnes promettent de se joindre aux guerres l'une de l'autre. Refuser un appel ruine la confiance de tous." },
  defensivePact: { name: "Pacte défensif", forms: "pacte défensif|pactes défensifs", text: "Chacun n'aide l'autre que s'il est attaqué. Plus léger qu'une alliance, et plus facile à obtenir." },
  truce: { name: "Trêve", forms: "trêve", text: "Un temps fixé après une guerre, pendant lequel aucun des deux camps ne peut attaquer." },
  reparations: { name: "Réparations", forms: "réparations|réparations de guerre", text: "Les versements hebdomadaires que le vaincu d'une guerre doit au vainqueur." },
  embargo: { name: "Embargo", forms: "embargo|embargos", text: "Un royaume ferme ses marchés à un autre. Les routes ne rapportent plus rien jusqu'à sa levée." },
  sanctions: { name: "Sanctions", forms: "sanctions", text: "Une peine votée par le Conseil des Trônes. Ses membres limitent leur commerce avec le royaume visé." },
  bloc: { name: "Bloc", forms: "bloc|blocs", text: "Des royaumes liés par un même intérêt : défense, commerce ou science. Ses membres se soutiennent, parfois contre un rival commun." },
  dependency: { name: "Dépendance", forms: "dépendance|dépend de nephar", text: "Ce qu'un royaume perdrait si vous fermiez vos entrepôts. Une cour dépendante plie plus facilement, et cherche d'autres partenaires." },
  casusBelli: { name: "Raison de guerre", forms: "raison de guerre|raisons de guerre", text: "Ce qui justifie une guerre aux yeux des autres : une revendication, un affront, un traité rompu. Sans elle, une guerre coûte la confiance de tous." },
  weariness: { name: "Lassitude de guerre", forms: "lassitude de guerre|lassitude", text: "À quel point votre peuple est las de se battre. Elle monte avec les pertes et les longues guerres, et fait baisser la stabilité." },
  manpower: { name: "Hommes mobilisables", forms: "hommes mobilisables|recrues disponibles", text: "Ceux qui peuvent encore être recrutés. Leur nombre remonte lentement avec la population et s'arrête pendant une famine." },
  siege: { name: "Siège", forms: "siège|sièges", text: "Une armée entoure des murs jusqu'à ce que la faim ou un assaut les ouvre. Plus ils sont hauts, plus il faut de temps." },
  garrison: { name: "Garnison", forms: "garnison|garnisons", text: "Les soldats qui restent garder une province. Ils ralentissent un siège et calment l'agitation." },
  integration: { name: "Intégration", forms: "intégration", text: "À quel point une province conquise se sent du royaume. Trop faible, elle donne moins et se révolte plus. Elle monte avec le temps, le calme et un bon gouverneur." },
  stability: { name: "Stabilité", forms: "stabilité", text: "Le calme du royaume ou d'une province. Sous 40, les troubles commencent. Les vivres, un impôt juste, la légitimité et les garnisons la relèvent." },
  revolt: { name: "Révolte", forms: "révolte|révoltes", text: "Une province prend les armes contre son maître. Elle ne donne plus rien tant qu'elle n'est pas calmée, et peut faire sécession." },
  faction: { name: "Faction", forms: "faction|factions", text: "Un groupe de votre royaume avec ses propres souhaits : nobles, marchands, soldats, prêtres. Satisfaite, elle donne un avantage ; en colère, elle en retire un." },
  governor: { name: "Gouverneur", forms: "gouverneur|gouverneure|gouverneurs", text: "La personne qui dirige une province pour vous. Son talent en relève le revenu et le calme. Déloyale, elle peut comploter." },
  famine: { name: "Famine", forms: "famine", text: "Les greniers sont vides. Le peuple meurt ou s'en va, on ne recrute plus et le trône perd son calme. Des champs, des réserves, une route ou des achats y mettent fin." },
  housing: { name: "Logements", forms: "logements|logement", text: "Combien d'habitants une ville peut loger, par sorte de foyer. Sans place libre de la bonne sorte, ce groupe ne grandit plus." },
  nobility: { name: "Noblesse", forms: "noblesse|nobles", text: "De vieilles familles, peu nombreuses et influentes. Elles ne naissent jamais des logements ordinaires : il leur faut des résidences nobles, de la légitimité et de grandes maisons à servir." },
  livingStandards: { name: "Niveau de vie", forms: "niveau de vie", text: "Le confort des foyers. De meilleurs logements rendent le peuple plus heureux, les enfants plus solides et attirent des arrivants." },
  workforce: { name: "Main-d'œuvre", forms: "main-d'œuvre", text: "Tous ceux qui peuvent travailler, par métier. Un bâtiment sans les bonnes personnes tourne au ralenti, ou pas du tout." },
  upkeep: { name: "Entretien", forms: "entretien", text: "Ce qu'un bâtiment ou une armée coûte chaque semaine, tant qu'il existe." },
  insight: { name: "Savoir", forms: "points de savoir", text: "Ce que vos savants produisent chaque semaine. Il paie les technologies." },
  charter: { name: "Charte", forms: "charte|chartes", text: "L'acte qui fait d'un vieux bourg une ville que vous gérez et bâtissez comme les autres." },
  epithet: { name: "Surnom", forms: "surnom", text: "Le nom que l'histoire donne à un souverain, gagné par ses actes." },
  spyNetwork: { name: "Informateurs", forms: "informateurs", text: "Vos yeux dans un royaume étranger. Plus vous en avez, mieux vous voyez son armée, son trésor et ses complots." },
  plot: { name: "Complot", forms: "complot|complots|conspiration", text: "Des gens préparent en secret quelque chose contre le trône. Des informateurs, des serviteurs loyaux et la confiance de la cour le révèlent." },
  blockade: { name: "Blocus", forms: "blocus", text: "Une armée ennemie se tient sur une route commerciale. Rien ne passe et rien ne rapporte tant qu'elle reste." },
  councilOfThrones: { name: "Conseil des Trônes", forms: "conseil des trônes", text: "L'assemblée où les royaumes jugent les plaintes et votent des sanctions. De bonnes relations y gagnent des voix." },
  summ: { name: "Summ", forms: "Summ", text: "Une plante rare qui ne pousse que sur certaines cases. Les raffineries en font du Summat." },
  summat: { name: "Summat", forms: "Summat", text: "Une substance précieuse tirée du Summ. Tous la veulent, certains royaumes l'interdisent, et chacun écrit sa propre loi." },
};

export const glossaryTexts = live({
  title: "Glossary", explain: (name: string) => `What is ${name.toLowerCase()}?`, legend: "Colours of names", homonyms: "crown plot|crown plots|city plot|city plots|free plot|empty plot|more plots|homes and plots|time, the plot",
  inks: { kingdom: "Kingdoms", person: "Characters", house: "Houses and dynasties", tech: "Technologies", resource: "Resources", threat: "Threats", place: "Cities" },
  terms: english as Record<TermId, TermText>,
}, {
  title: "Glossaire", explain: (name) => `Définition : ${name.toLowerCase()}`, legend: "Couleurs des noms", homonyms: "",
  inks: { kingdom: "Royaumes", person: "Personnages", house: "Maisons et dynasties", tech: "Technologies", resource: "Ressources", threat: "Menaces", place: "Villes" },
  terms: french,
});
export const TERM_IDS = Object.keys(english) as readonly TermId[];
/** Termes qui annoncent un danger : ils portent la couleur des menaces. */
export const THREAT_TERMS: ReadonlySet<TermId> = new Set<TermId>(["successionCrisis", "siege", "revolt", "famine", "plot", "blockade", "weariness"]);
