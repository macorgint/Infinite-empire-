import type {
  AcceptanceId, AffairReason, AffairRefusal, BenefitId, BirthFactorId, BranchRefusal, ClaimJudgeId, ClaimOutcome, ClaimProspect, ClaimRefusal, ComplicationId, HoldingRefusal, HouseholdRefusal, Standing5, SuitorKind, TitleRefusal, UnionCare, UnionNeedId, UnionRefusal,
} from "@/core/lineage";
import type { BirthStatus, GoalId, HouseRank, InheritanceId, LifeMarkId, MarriageWill, MeasureId, NoticeTopic, OpeningReason, ParentageAnswer, TermId, TieKind, TitleId, TraditionId, UnionEnd, UnionKind } from "@/core/types";
import { lineageTextsFr } from "./fr/lineageTexts";
import { live } from "./language";

type Named<K extends string> = Readonly<Record<K, { name: string; text: string }>>;
type Words<K extends string> = Readonly<Record<K, string>>;

const goals: Named<GoalId> = {
  wearCrown: { name: "Wear a crown", text: "Any crown would do, but one is close by." }, leadArmies: { name: "Lead armies", text: "Wants a command, and a horizon." }, seekKnowledge: { name: "Seek knowledge", text: "Wants a seat among the scholars, or their books." }, seeWorld: { name: "See the world", text: "Looks at maps the way others look at desserts." },
  raiseHouse: { name: "Raise the family", text: "Wants the family name to be spoken with care." }, buildFortune: { name: "Build a fortune", text: "Counts well, and dreams in columns." }, findLove: { name: "Find love", text: "Hopes for a marriage that is also a friendship." }, keepPeace: { name: "Keep the peace", text: "Wants to serve in a realm without wars." },
  leaveName: { name: "Leave a name", text: "Wants to be remembered, preferably well." }, holdOffice: { name: "Hold office", text: "Believes the realm would run better with one more signature." },
};
const titles: Named<TitleId> = {
  crownHeir: { name: "Heir of the Crown", text: "Makes the line of succession official. The claim gains 6." }, wardenOfProvinces: { name: "Warden of the Provinces", text: "The voice of the throne outside the capital." }, masterOfHosts: { name: "Master of Hosts", text: "First among those who carry a sword for the crown." },
  keeperOfArchives: { name: "Keeper of the Archives", text: "Holds the keys, and knows what is behind the doors." }, voiceAbroad: { name: "Voice Abroad", text: "Speaks for the family in foreign courts." }, stewardOfMemses: { name: "Steward of Memses", text: "Everything in the palace passes under this eye." },
};
const marks: Words<LifeMarkId> = {
  friendship: "A friendship in childhood", grief: "An early loss", ruins: "A day among the ruins", games: "Victory in the games", humiliation: "A public humiliation", fever: "A fever that nearly won", journey: "A first journey", kindness: "An act of kindness", duel: "A duel", hiddenBooks: "Forbidden books", oath: "An oath", wedding: "A wedding", scandal: "A scandal",
};
const births: Named<BirthStatus> = {
  lawful: { name: "Born in marriage", text: "Full rights to the family name." }, natural: { name: "Born out of marriage", text: "No right to the throne, unless the ruler grants it." }, legitimised: { name: "Legitimised", text: "Recognised by law. The claim to the throne is weaker by 14." },
};
const ties: Words<TieKind> = { friend: "Friend", rival: "Rival", ally: "Ally", mentor: "Mentor", love: "Love" };
const measures: Named<MeasureId> = {
  residence: { name: "Family residence", text: "A house of their own, away from the audience hall. It lasts, and people notice the marble." }, allowance: { name: "Household allowance", text: "Cooks, nurses and quiet evenings for the whole family." }, timeTogether: { name: "Time together", text: "The ruling couple leaves the court for a while. The court does not love it." },
  ceremony: { name: "Family ceremony", text: "A day for the ancestors and the children. Noble and temple houses like it." }, healers: { name: "Palace healers", text: "Good care before, during and after." },
};
const traditions: Named<TraditionId> = {
  openHearth: { name: "The Open Hearth", text: "Large families are honoured. More births, and more heirs to satisfy." }, chosenFew: { name: "The Chosen Few", text: "Few children, carefully raised. Fewer births, and scholarly houses approve." }, ancestorRites: { name: "Rites of the Ancestors", text: "The dead have a place at table. Legitimacy rises every season." }, freeHearts: { name: "Free Hearts", text: "Marriage follows affection first. Noble and temple houses object." },
};
const inheritances: Named<InheritanceId> = {
  undivided: { name: "Undivided inheritance", text: "The first in line receives everything. Clear, and bitter for the others." }, shares: { name: "Equal shares", text: "Every child receives something. Siblings stay closer, and the throne a little weaker." }, appanages: { name: "Titles for all", text: "Each branch receives a title and duties. Titled relatives win renown." },
};
const wills: Named<MarriageWill> = {
  court: { name: "Leave it to the court", text: "The court may arrange a match when a good one appears." }, free: { name: "Let them choose", text: "They will marry someone they like, of any rank. They will be grateful." }, encouraged: { name: "Encourage a good match", text: "They choose, with an eye on respected houses." }, delayed: { name: "Delay for politics", text: "Nobody marries this person without your word. They will resent it." },
};
const terms: Named<TermId> = {
  courtPost: { name: "A court office", text: "Give one of them an office within 3 seasons." }, landGrant: { name: "A province to hold", text: "Entrust a province to the house within 4 seasons." }, privileges: { name: "Privileges", text: "Tax exemptions, paid today. Legitimacy −1." }, support: { name: "Political support", text: "Your voice behind them at court." },
  pension: { name: "A pension", text: "A personal income for the bride or groom." }, tradeAccess: { name: "Open markets", text: "Signs a trade agreement on the wedding day." }, sharedKnowledge: { name: "Shared knowledge", text: "Signs a scientific agreement on the wedding day." }, defenceVow: { name: "A vow of defence", text: "Signs a defensive pact. You must honour it." },
  renounceClaims: { name: "Renounce the claims", text: "Your line gives up any right to their throne." }, childrenRights: { name: "Rights for the children", text: "They confirm the children's right to their throne. They will hesitate." },
};
const suitors: Named<SuitorKind> = {
  imperialBlood: { name: "Imperial bloodline", text: "A branch that left the palace, and has not forgotten it." }, greatHouse: { name: "Great noble house", text: "Old influence, and old expectations." }, provincial: { name: "Provincial nobility", text: "Lands, harvests and loyal tenants." }, military: { name: "Military aristocracy", text: "Officers in every branch." },
  administrative: { name: "Administrative nobility", text: "They know which law applies, because they wrote it." }, scholarly: { name: "Scholarly elite", text: "More books than rooms." }, temple: { name: "Temple family", text: "Respected, and slow to forgive." }, merchant: { name: "Merchant family", text: "Rich enough to be polite." }, rising: { name: "Rising family", text: "Merit first, ancestors later." },
  foreignRoyal: { name: "Foreign royal house", text: "Blood that can carry a claim to another throne." }, foreignNoble: { name: "Foreign noble house", text: "A friend abroad, without a crown." },
};
const benefits: Words<BenefitId> = {
  heirs: "Children could inherit your throne", houseSupport: "The house would give its lasting support", wealth: "A wealthy family", lands: "The house holds provinces", armies: "Influence in the armies", learning: "Scholars and teachers", faith: "The respect of the temple", trade: "Better trade", relation: "Better relations with a kingdom",
  claim: "Children would have a claim to a foreign throne", talent: "Uncommon talent", calmRival: "Could calm a hostile house", newBlood: "A grateful family, without old quarrels",
};
const complications: Words<ComplicationId> = {
  rivals: "Rival houses will be offended", tooClose: "This house would stand very close to the throne", clash: "Their characters clash", ageGap: "A wide difference in age", poorName: "The court will find the name too new", hostileHouse: "The house dislikes you today", foreignCourt: "Local houses hoped for this place", lastOfLine: "The last heir of a foreign house: they will refuse almost anything",
  oldCustoms: "Different customs, and defenders of the old ones", natural: "Born out of marriage: people will talk", costly: "A foreign dowry is expensive", jealousHouses: "Other houses will be jealous",
};
const birthFactors: Words<BirthFactorId> = {
  motherAge: "Age of the mother", fatherAge: "Age of the father", bond: "Their relationship", health: "Health", temper: "Their characters", residence: "Family residence", allowance: "Household allowance", timeTogether: "Time together", ceremony: "Family ceremony", healers: "Palace healers",
  tradition: "Family tradition", inheritance: "Inheritance custom", calm: "Mood of the realm", war: "War", absence: "One of them is away", siblings: "Children already born", delay: "Recent birth",
};
const affairFactors: Words<AffairReason> = { affinity: "How their characters match", opinion: "What they feel for you", temper: "Their nature", faithful: "Loyalty to a spouse or to their principles", standing: "Your personal reputation", ageGap: "Difference in age" };
const claimJudges: Words<ClaimJudgeId> = {
  blood: "Closeness of blood", relation: "Relations between the kingdoms", treaty: "Treaties", legitimacy: "Your legitimacy", prestige: "Prestige of your house", strength: "Balance of power", institutions: "Their form of government", culture: "Shared or foreign culture", age: "Age of your empire", standing: "Reputation of the claimant",
  opening: "State of their throne", rival: "A rival claimant nearby", ruler: "One head for two crowns, or a relative who would live there", resistance: "Fear of foreign rule", war: "Wars under way", support: "Local support",
};
const needs: Words<UnionNeedId> = { bloodTie: "A living blood tie", alliance: "An alliance", relation: "Relations", age: "Rank of your age", personal: "One ruler for both crowns", years: "Weeks since the union", acceptance: "Acceptance", legitimacy: "Legitimacy", peace: "Peace", free: "No other confederation in place" };
const acceptance: Words<AcceptanceId> = {
  tended: "Recent attention from the throne", relation: "Relations between the kingdoms", legitimacy: "Your legitimacy", culture: "Shared culture", age: "Institutions of your age", integrating: "Fear of losing the kingdom", war: "Your wars", foreignness: "Distant rule", bond: "Loyalty of your relative", home: "Disorder in the country",
};
const cares: Named<UnionCare> = { visit: { name: "Visit the country", text: "Be seen, and listen a little longer than planned." }, honourLaws: { name: "Honour their laws", text: "Swear on their code. Legitimacy −1 at home." }, shareOffices: { name: "Share offices", text: "Their nobles gain posts. Yours complain." } };
const unionKinds: Named<UnionKind> = {
  personal: { name: "Personal union", text: "One ruler, two crowns, two governments." }, confederation: { name: "Dynastic confederation", text: "Two rulers, one family, and a common policy." }, kinThrone: { name: "A relative on the throne", text: "One of your own rules there. Friendly, and independent." },
};
const unionEnds: Words<UnionEnd> = { integrated: "The two realms became one", dissolved: "Ended by agreement", rebellion: "Ended by rebellion", succession: "Ended by a succession", war: "Ended by war", fallen: "The kingdom disappeared" };
const openings: Words<OpeningReason> = { noHeir: "no recognised heir", contested: "a contested succession", weakHeir: "an heir too young or too weak" };
const prospects: Named<ClaimProspect> = { welcomed: { name: "Likely to be accepted", text: "The court there would find it reasonable." }, contested: { name: "Would divide the country", text: "The crown is within reach, and so is a crisis." }, rejected: { name: "Likely to be refused", text: "A public refusal costs prestige, and may lead to war." } };
const claimMeasures: Named<keyof Standing5> = {
  right: { name: "Legal right", text: "What the law of succession says." }, legitimacy: { name: "Dynastic legitimacy", text: "What the present throne passes on." }, prestige: { name: "Personal prestige", text: "Deeds, title and renown." }, support: { name: "Political support", text: "Great houses, weighed by their influence." }, acclaim: { name: "Popular acceptance", text: "What the streets would say." },
};
const ranks: Words<HouseRank> = { gentle: "Gentle", titled: "Titled", great: "Great", princely: "Princely" };
const topics: Named<NoticeTopic> = {
  ages: { name: "Ages", text: "When a new age comes within reach." }, heirs: { name: "Heirs and succession", text: "Missing heirs and weak claims." }, marriages: { name: "Marriages", text: "Good matches, here and abroad." }, children: { name: "Children and talents", text: "Lessons, gifts and coming of age." }, houses: { name: "Noble houses", text: "Houses that rise, fall or wait for a promise." }, realms: { name: "Foreign thrones", text: "Claims, openings and unions." },
};
const refusals: Words<Exclude<(HouseholdRefusal | AffairRefusal | TitleRefusal | ClaimRefusal | UnionRefusal | HoldingRefusal | BranchRefusal)["reason"], "resources">> = {
  running: "This is already under way.", noCouple: "The ruler has no spouse.", sameCustom: "This is already the custom.", customRest: "Customs need time. The last change is too recent.", notFree: "This person is not free.", refusedLately: "They said no recently. Give them two seasons.", notAdult: "This title needs an adult.", sameTitle: "They already hold this title.",
  notHeir: "Only a member of the royal family can be heir.", notRoyal: "This person does not belong to the right family.", closed: "This throne is no longer open.", notClaimant: "This person has no right to that throne.", atWar: "Nobody accepts a ruler from an enemy.", needs: "Some conditions are not met.", tendedLately: "One gesture a season is enough.", none: "This union no longer exists.",
  notOurs: "This province is not yours.", seat: "Memses belongs to the crown.", taken: "Another house already holds this province.", unsettled: "The province must be calm and at least 40% integrated.", supportedLately: "You did this recently. Wait two seasons.",
};
const outcomes: Words<ClaimOutcome> = { crowned: "The claim is accepted. Two countries celebrate, in different languages.", contested: "The claim is accepted by some, and the country is divided.", rejected: "The claim is refused in public.", war: "The claim is refused, and their armies are moving." };
const answers: Words<ParentageAnswer> = { acknowledged: "Acknowledged", legitimised: "Legitimised", denied: "Denied by the throne", silenced: "Never confirmed" };

const englishLineageTexts = {
  goals, titles, marks, births, ties, measures, traditions, inheritances, wills, terms, suitors, benefits, complications, birthFactors, affairFactors, claimJudges, needs, acceptance, cares, unionKinds, unionEnds, openings, prospects, claimMeasures, ranks, topics, refusals, outcomes, answers,
  counsel: {
    ageReady: { title: "{age} is within reach", text: "The realm meets the conditions of a new age. The throne can proclaim it.", why: "A new age opens institutions, technologies and works that nothing else gives.", go: "See the age" },
    ageNear: { title: "{age} is close: {progress}%", text: "Still missing, among other things: {need}, {value} of {target}.", why: "A small effort in the right place is worth a season of waiting.", go: "See the conditions" },
    institution: { title: "An institution is waiting", text: "{age} has begun, but its institution was never chosen.", why: "The choice costs nothing, and its effects last for the whole game.", go: "Choose an institution" },
    soleHeir: { title: "{name} is the only heir", text: "One fever, and the throne belongs to whoever speaks loudest.", why: "A dynasty with one heir is one accident away from a crisis.", go: "See the household" },
    closeClaims: { title: "Two claims are too close", text: "{name} and {other} have almost the same right to the throne.", why: "When rights are equal, supporters decide, and they rarely agree.", go: "Look at the claims" },
    royalMatch: { title: "A royal match for {name}", text: "{other}, of the royal family of {kingdom}, would probably accept.", why: "Foreign royal heirs are few, and their children carry rights to a throne.", go: "Open the registry" },
    houseMatch: { title: "{name} could marry", text: "House {house} would welcome the match. Families likely to accept: {count}.", why: "A marriage gives heirs, and a great house that owes you something.", go: "Open the registry" },
    schooling: { title: "{name} is old enough to study", text: "A tutor chosen now decides much of the adult to come.", why: "Childhood does not come back, and lessons take years.", go: "Choose an education" },
    talent: { title: "{name} has a rare gift", text: "Such talent for {attribute} deserves an office or a title.", why: "Gifted relatives without duties find their own, and you may not like them.", go: "See the profile" },
    risingInfluence: { title: "House {house} is growing powerful", text: "No other great house weighs as much at court today.", why: "A strong house makes a strong friend, or a patient rival.", go: "See the houses" },
    vowDue: { title: "A promise is due", text: "You promised {term} for {name}. Weeks left: {weeks}.", why: "A broken promise is remembered by the family for years.", go: "See the promise" },
    throneOpen: { title: "The throne of {kingdom} is shaken", text: "Cause: {reason}. By blood, {name} could claim it.", why: "The court there will decide soon, with or without you.", go: "Study the claim" },
    unionWeak: { title: "The union with {kingdom} is fragile", text: "Acceptance has fallen to {acceptance}%.", why: "At zero, the country rebels and the bond is lost.", go: "Care for the union" },
    confederation: { title: "A confederation with {kingdom} is possible", text: "Blood, alliance and trust are all there.", why: "Two crowns with one policy are harder to threaten.", go: "See the conditions" },
  },
  profile: {
    sections: { overview: "Overview", personality: "Personality", family: "Family", bonds: "Relationships", education: "Education", ambitions: "Ambitions", influence: "Influence", titles: "Titles and offices", marriages: "Marriages", claims: "Claims", chronicle: "Chronicle" }, sectionLabel: "Sections of the profile",
    familyName: "Family name", standing: "Reputation", renown: "Renown", origin: "Origin", birth: "Birth", goal: "Ambition", goalMet: "Fulfilled", goalOpen: "Still pursued", noGoal: "None known yet", talents: "Strongest", weakness: "Weakest", marks: "Moments that counted", noMarks: "Nothing has marked this life yet.", tiesTitle: "Friends, rivals and mentors", noTies: "No strong tie yet.", pupil: "Pupil", temper: "Their characters",
    title: "Title", noTitle: "No title", grant: "Grant a title", grantCost: "Cost", fit: "Suited to this title", unfit: "Not suited: legitimacy −2", holder: (name: string) => `Held today by ${name}, who would lose it`, foreign: "Foreign claims", noForeign: "No claim abroad.", claim: (kingdom: string, degree: string) => `${kingdom}: ${degree}`, degrees: { "1": "child of its royal family", "2": "close descendant", "3": "distant relative" }, renounced: "renounced by contract",
    why: "A claim sleeps while that throne has a sure heir. If the succession is shaken, you can plead it.", measuresTitle: "Five sides of a claim", backingHelp: "Noble support, public acceptance and personal prestige move the first legitimacy by up to 8 points.", support: "Support this branch", supportHelp: "Reputation +5, opinion +12. Other claimants resent it.", will: "Marriage policy", unknownParent: "The other parent is not known.", secretChild: (name: string, other: string) => `${name}, child of ${other}. The court does not know.`, secrets: "What the court does not know", rumour: "Rumour", parentage: "Parentage",
    acknowledge: "Acknowledge this child", legitimise: "Legitimise this child", legitimiseHelp: "The child enters the line of succession, behind a weaker claim. Legitimacy −3.", house: "House", noRecord: "The chronicle does not mention this person yet.", formerMarriages: "Marriages", neverMarried: "Never married.", influenceHouse: (name: string, share: string) => `House ${name}, influence ${share}`, reconcile: (name: string) => `Reconcile with ${name}`, reconcileHelp: "Costs 10 influence and 90 Cobalt.",
  },
  affair: {
    title: "A private matter", help: "Get closer to an adult of the court, outside marriage. A child may be born. If it becomes known, your reputation, your legitimacy and your marriage will suffer.", start: "Get closer", chances: { likely: "Would probably agree", unlikely: "Would probably refuse" }, none: "Nobody at court is free for this.", current: (name: string) => `You are secretly close to ${name}.`, currentKnown: (name: string) => `Everyone knows about ${name} and you.`, end: "End it", rumour: (share: string) => `Rumour: ${share}. At 100%, everyone knows.`, reveal: "Tell the truth", revealHelp: "Costs reputation, but less than a scandal.", accepted: (name: string) => `${name} returns your affection. Be careful.`, refused: (name: string) => `${name} would rather remain a loyal subject.`,
  },
  registry: {
    title: "Dynastic Marriage Registry", intro: "Real people, from your great houses and from the courts you know. Foreign royal families are small, so their heirs are rare.", for: "Match for", noOne: "Nobody in the family is free to marry.", none: "No match corresponds to these filters.", count: (count: number) => (count === 1 ? "1 candidate" : `${count} candidates`),
    filters: { origin: "Origin", age: "Age", rank: "Rank", temper: "Character", sort: "Sort by" }, origins: { all: "All", local: "Nephar", noble: "Noble", royal: "Royal", foreign: "Foreign" }, ages: { all: "Any age", young: "16 to 24", grown: "25 to 34", mature: "35 and over" }, ranks: { all: "Any rank", high: "High rank", modest: "Modest rank" }, sorts: { value: "Political value", compatibility: "Compatibility", age: "Age", prestige: "Prestige" }, anyTemper: "Any character",
    house: "House", kingdom: "Kingdom", rank: "Rank", education: "Learning", prestige: "Prestige", influence: "Influence", family: "Family", value: "Political value", compatibility: "Compatibility", benefits: "What it could bring", complications: "What could go wrong", open: "Negotiate", child: (parents: string) => `Child of ${parents}`, rankOf: (rank: number) => `${rank} of 5`, terms: "Terms of the contract", termsHelp: "Up to three. Promises must be kept, or the family will remember.", answer: "Likely answer", choice: "Choose a match",
  },
  household: {
    title: "Household and customs", intro: "Nothing here guarantees a child. These choices change the odds, and each has a price.", odds: (share: string) => `Chance of a birth this season: ${share}`, noOdds: "No birth is possible in this couple for now.", why: "What weighs on it", measures: "Family life", active: "Active", until: (weeks: string) => `${weeks} left`, start: "Begin", traditions: "Family tradition", inheritances: "Inheritance custom", current: "In force", adopt: "Adopt", birthEffect: (points: string) => `Births ${points}%`, couple: (a: string, b: string) => `${a} and ${b}`, others: "Other couples of the family",
  },
  unions: {
    title: "Foreign crowns", intro: "A marriage never annexes a kingdom. It gives children a right, and that right can only be used when a throne is shaken.", openings: "Thrones in question", noOpenings: "No foreign throne that concerns your family is open.", opening: (kingdom: string, reason: string) => `${kingdom}: ${reason}`, until: (weeks: string) => `Decision within ${weeks}`, claimants: "Who could claim it", press: "Press the claim", back: "Support their own heir", backHelp: "Relations improve and the matter closes.", asRuler: "You would wear both crowns", asKin: "Your relative would rule there", score: "Judgement of their court",
    current: "Unions", noUnions: "No crown is tied to yours.", acceptance: "Acceptance", seasonal: "Each season", holder: "Bond held by", tend: "Care for the union", dissolve: "Dissolve the union", dissolveHelp: "Prestige −8. The two crowns separate in peace.", integrate: "Prepare full integration", integrating: (weeks: string) => `Integration: ${weeks} left`, integrateHelp: "Rare and slow. The provinces join your empire, with the unrest that acceptance leaves.", confederation: "Found a confederation", conditions: "Conditions", past: "Past unions", claims: "Claims of the family", noClaims: "Nobody in the family has a claim abroad.",
    marriages: "Foreign marriages", noMarriages: "No marriage with a foreign court yet.", marriage: (person: string, partner: string, kingdom: string) => `${person} and ${partner}, ${kingdom}`, families: "Foreign royal families", familyOf: (kingdom: string) => `Royal family of ${kingdom}`, free: "Free to marry", taken: "Married", unknownCourts: "You do not know any foreign court yet. Explore or send envoys.",
  },
  houses: {
    rank: "Rank", holdings: "Lands held", noHoldings: "No province.", grant: "Entrust a province", grantHelp: "Attitude +14. The province gains stability while the house is loyal, and loses it otherwise.", revoke: "Take back", revokeHelp: "Attitude −26, legitimacy −2.", vows: "Promises to keep", vow: (term: string, weeks: string) => `${term}, within ${weeks}`, ended: "House without rank", fallen: "Fallen houses", raise: "Found a house",
  },
  tree: { filters: { all: "Everyone", present: "Present generation", living: "Living", gone: "Departed", heirs: "Direct heirs", married: "Married", houses: "Noble branches" }, label: "Show", natural: "Born out of marriage" },
  notices: { title: "Family and history notices", help: "Choose what the council tells you about in this game." },
  succession: { title: "Legal", supportFor: "Support" },
  entries: {
    residence: { title: "A home for the family", text: "The ruling family received a residence of its own." }, tradition: { title: "A new family tradition", text: "The house adopted {a}." }, inheritance: { title: "A new inheritance custom", text: "The house now follows this rule: {a}." },
    natural: { title: "Birth of {name}", text: "{name}, child of {other}, was born out of marriage. The name of the other parent was not written down." }, affairKnown: { title: "A scandal at court", text: "The secret of {name} and {other} became known. Everyone had suspected it since yesterday." }, childKnown: { title: "The parentage of {name}", text: "It became known that {name} is the child of {other} and {third}." },
    childDenied: { title: "The throne denies", text: "The throne declared that {name} is not the child of {other}. Few people changed their mind." }, legitimised: { title: "{name} is legitimised", text: "The law now gives {name} a place in the family and in the succession." }, acknowledged: { title: "{name} is acknowledged", text: "{other} publicly acknowledged {name}." },
    vowBroken: { title: "A promise broken", text: "The promise made to {name} was not kept: {a}. {b} will remember." }, holding: { title: "{b} entrusted to House {a}", text: "The throne entrusted {b} to House {a}." }, revoked: { title: "{b} returns to the crown", text: "The throne took {b} back from House {a}." }, houseRisen: { title: "Birth of House {a}", text: "{name} founded House {a}, with the blessing of the throne." }, houseFallen: { title: "End of House {a}", text: "House {a} lost its rank. Its members kept their name, and little else." }, houseEnnobled: { title: "House {a} enters the nobility", text: "Nobody calls House {a} new any more. At least not aloud." },
    title: { title: "{name}, {a}", text: "The throne granted {name} the title: {a}." }, throneOpen: { title: "The throne of {a} is shaken", text: "{a} went through {b}. By blood, {name} could claim that throne." }, union: { title: "{b} and Nephar are bound", text: "{a} with {b}. The bond was carried by {name}." }, claimRejected: { title: "{a} refuses {name}", text: "The court of {a} rejected the claim of {name} in public." }, backedHeir: { title: "Support for the heir of {a}", text: "The throne supported the local heir of {a}, and asked for nothing." }, integration: { title: "{a} prepares to join the empire", text: "Clerks of both countries began to compare their laws. It will take a while." },
    unionEnd: { title: "End of the union with {b}", text: "{a}: {b} and Nephar went their own way." }, integrated: { title: "{b} and Nephar are one realm", text: "By right, by patience and by agreement, {b} joined the empire." }, royalWedding: { title: "A royal wedding with {a}", text: "{name} married {other}, of the royal family of {a}. No province changed hands, and every court took note." },
  },
  notes: {
    tieFriend: "{first} and {second} have become friends.", tieAlly: "{first} and {second} now stand together at court.", tieRival: "{first} and {second} have become rivals. Keep them apart in your council.",
    goalMet: "{name} has fulfilled an ambition: {goal}.", goalLost: "{name} gives up an ambition ({goal}) and turns to another: {next}.", secretBirth: "{name} is born, your child with {other}. The court does not know yet.", childKnown: "The true parentage of {name} is known. {parent} is the parent. The throne must answer.", vowKept: "Promise kept to {name}: {term}.", vowBroken: "Promise broken to {name}: {term}. The family is offended.",
    houseRisen: "A new house joins the court: House {house}, founded by {name}.", houseFallen: "House {house} has lost its rank.", throneOpen: "The throne of {kingdom} is shaken: {reason}. {name} has a claim.", union: "{kind} with {kingdom}, through {name}.", claimRejected: "The court of {kingdom} rejects the claim of {name}.", unionEnd: "Union with {kingdom}. {how}.", integrationStopped: "Resistance in {kingdom} has stopped the integration.",
  },
  news: { throneContested: "The throne of {k} is shaken: {reason}.", crownsUnited: "{k} and {o} are bound: {kind}.", unionEnded: "The union between {k} and {o} is over. {how}." },
};
export type LineageTexts = typeof englishLineageTexts;
export const lineageTexts = live(englishLineageTexts, lineageTextsFr);
