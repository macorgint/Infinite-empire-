import { CAPITAL_NAME } from "@/core/world/capital";
import { familyTextsFr } from "./fr/familyTexts";
import { live, type Full } from "./language";
import type { HonourRefusal, LawRefusal, MatchReason, MatchRefusal, MatterRefusal, Odds, PlotAnswer, PlotRefusal, StanceReason } from "@/core/families";
import type { BondKind, BondReason, EducationGrade, EducationPath, HouseKind, HouseRecordKind, Kin, LifeStage, MatterKind, OfferId, PlotKind, WishId } from "@/core/types";

type Names = Readonly<Record<string, string>>;
type Named = (names: Names) => string;

const houseKinds: Record<HouseKind, { name: string; text: string }> = {
  royal: { name: "Royal house", text: "The family that holds the throne." },
  noble: { name: "Noble house", text: "Old land, old rights, long memory." },
  political: { name: "House of scribes", text: "Its people write the laws and read them aloud." },
  merchant: { name: "Merchant house", text: "Caravans, warehouses and useful friends." },
  military: { name: "House of arms", text: "Its children learn the march before the dance." },
  religious: { name: "Temple house", text: "It keeps the rites and the calendars." },
  provincial: { name: "Provincial house", text: "Its power begins where the paved road ends." }, scholarly: { name: "Scholarly house", text: "It lends books, and remembers who returns them." }, rising: { name: "Rising house", text: "Its founder is still alive to tell the story." },
};

const kin: Record<Kin, string> = {
  spouse: "Spouse", formerSpouse: "Former spouse", parent: "Parent", adoptiveParent: "Adoptive parent", child: "Child", adoptiveChild: "Adopted child", sibling: "Sibling", halfSibling: "Half-sibling",
  grandparent: "Grandparent", grandchild: "Grandchild", auntUncle: "Aunt or uncle", nieceNephew: "Niece or nephew", cousin: "Cousin", sameHouse: "Same house",
};

const bonds: Record<BondKind, string> = {
  loving: "Loving", affectionate: "Affectionate", respectful: "Respectful", friendly: "Friendly", distant: "Distant", jealous: "Jealous", suspicious: "Suspicious", resentful: "Resentful", rivalrous: "Rivalrous", hostile: "Hostile",
};

const bondReasons: Record<BondReason | "kin" | "affinity" | "temper", string> = {
  kin: "Family tie", affinity: "How their characters match", temper: "Their nature", childhood: "Years growing up together", quarrel: "A quarrel", passedOver: "Passed over for the throne", rivalry: "Rivalry",
  wedding: "Their wedding", child: "A child together", grief: "A shared loss", favour: "A favour", slight: "A slight", journey: "A journey together", romance: "A love story", reconciled: "A reconciliation", plot: "A shared plot", guidance: "Lessons together", succession: "The succession",
  secret: "A secret revealed", friendship: "Friendship", promise: "A promise",
};

const stages: Record<LifeStage, string> = { infant: "Infant", child: "Child", adolescent: "Adolescent", adult: "Adult", elderly: "Elder" };

const paths: Record<EducationPath, { name: string; text: string }> = {
  political: { name: "Political", text: "Speeches, alliances and reading a room. Trains charisma, then diplomacy." },
  military: { name: "Military", text: "Command, supply and discipline. Trains military, then administration." },
  scientific: { name: "Scientific", text: "Machines, stars and method. Trains scholarship, then administration." },
  diplomatic: { name: "Diplomatic", text: "Languages and patience. Trains diplomacy, then charisma." },
  religious: { name: "Religious", text: "Rites, history and presence. Trains charisma, then scholarship." },
  economic: { name: "Economic", text: "Accounts, markets and risk. Trains administration, then diplomacy." },
  administrative: { name: "Administrative", text: "Law, order and fair decisions. Trains administration, then scholarship." },
  courtly: { name: "Courtly", text: "Manners, music and knowing when to laugh. Trains charisma, then diplomacy." },
  traditional: { name: "Traditional nobility", text: "Estates, horses and old stories. Trains administration, then military." },
};
const grades: Record<EducationGrade, string> = { poor: "Poor", fair: "Fair", good: "Good", brilliant: "Brilliant" };

const wishes: Record<WishId, { ask: string; how: string }> = {
  courtSeat: { ask: "a seat at court", how: "Appoint one of its members to a court role." },
  union: { ask: "a marriage with the royal house", how: "Arrange a wedding between one of its members and a royal relative." },
  governorship: { ask: "the government of a province", how: "Name one of its members governor." },
  command: { ask: "the command of an army", how: "Name one of its members commander." },
  scholar: { ask: "a place among the scholars", how: "Assign one of its members to the research team." },
  journey: { ask: "to lead an expedition", how: "Send one of its members to lead an expedition." },
  caravan: { ask: "to run a trade route", how: "Entrust one of its members with a caravan route." },
};

const plots: Record<PlotKind, { name: string; text: string; end: string }> = {
  claimant: { name: "Support for a claimant", text: "This house quietly gathers friends for {target}.", end: "Your legitimacy falls and the claimant grows bolder." },
  rumours: { name: "Harmful rumours", text: "Stories about the throne travel from kitchen to market.", end: "Your reputation and legitimacy fall." },
  privilege: { name: "Forged privileges", text: "Old documents appear that excuse this house from taxes.", end: "The treasury loses cobalt and the house grows richer." },
  powerBase: { name: "A private power base", text: "The people of {target}'s province now ask that house before they ask you.", end: "The house gains great influence and your legitimacy falls." },
  appointment: { name: "A campaign for office", text: "Someone works to have {target} removed from court.", end: "Your minister loses faith in you, and a lasting rivalry begins." },
};
const plotAnswers: Record<PlotAnswer, { name: string; text: string }> = {
  negotiate: { name: "Negotiate", text: "Talk before it ripens. It may fail, but it always slows the plot." },
  reward: { name: "Reward", text: "Buy peace. The house gains wealth and other houses take note." },
  punish: { name: "Punish", text: "Take back influence and wealth. The house will not forget." },
  ignore: { name: "Wait", text: "Do nothing for now. The plot goes on." },
};

interface MatterText {
  title: Named;
  text: Named;
  choices: Record<string, { name: string; text: string }>;
}
const matters: Record<MatterKind, MatterText> = {
  siblingRivalry: {
    title: ({ first, second }) => `${first} and ${second} no longer speak`,
    text: ({ first, second }) => `Servants carry messages between two rooms that share a wall. ${first} and ${second} each believe the other is preferred, and the court has started to choose sides.`,
    choices: {
      reconcile: { name: "Bring them together", text: "A long evening, no witnesses, and your full attention." }, favourFirst: { name: "Support the elder", text: "The quarrel ends in public and goes on in private." },
      separate: { name: "Give each a household", text: "Distance costs cobalt, and it helps." }, ignore: { name: "Let them settle it", text: "They will, one way or another." },
    },
  },
  coldMarriage: {
    title: ({ first, second }) => `A cold marriage: ${first} and ${second}`,
    text: ({ first, second }) => `${first} and ${second} dine at opposite ends of a very long table. The musicians have asked to be excused.`,
    choices: { counsel: { name: "Ask the temple to counsel them", text: "Patient words, twice a week." }, duty: { name: "Remind them of their duty", text: "They will appear together and resent it." }, ignore: { name: "Stay out of it", text: "It is their marriage. The city will still talk." } },
  },
  giftedChild: {
    title: ({ child }) => `${child} is remarkably gifted`,
    text: ({ child }) => `The tutors have run out of questions. ${child} has started to answer the ones they were keeping for next year.`,
    choices: { tutor: { name: "Appoint a renowned tutor", text: "The best free teacher takes the child, with a head start." }, modest: { name: "Keep an ordinary childhood", text: "Friends, games and scraped knees." }, ignore: { name: "Do nothing special", text: "The gift will find its own way, or not." } },
  },
  unsuitableLove: {
    title: ({ person, lover }) => `${person} and ${lover}`,
    text: ({ person, lover, house1 }) => `${person} has been seen on the canal steps with ${lover} of House ${house1}, a family that has little love for the throne. They were not discussing irrigation.`,
    choices: { bless: { name: "Bless the marriage", text: "Love wins, and their house comes closer to the throne." }, forbid: { name: "Forbid it", text: "Order is kept. A heart is not." }, distract: { name: "Send them on separate duties", text: "Travel is expensive, and often effective." }, ignore: { name: "Look away", text: "The canal steps have good acoustics." } },
  },
  houseFeud: {
    title: ({ house1, house2 }) => `House ${house1} against House ${house2}`,
    text: ({ house1, house2 }) => `Two retinues met on a narrow bridge and neither gave way. Traffic in ${CAPITAL_NAME} stopped for a whole afternoon. ${house1} and ${house2} both expect you to say who was right.`,
    choices: { mediate: { name: "Mediate", text: "Slow and costly, and it lasts." }, sideFirst: { name: "Side with the first", text: "One friend gained, one lost." }, sideSecond: { name: "Side with the second", text: "One friend gained, one lost." }, ignore: { name: "Widen the bridge later", text: "Both will feel unheard." } },
  },
  privilegeRequest: {
    title: ({ house1 }) => `House ${house1} asks for a privilege`,
    text: ({ head, house1 }) => `${head} reminds you, politely and at length, of everything House ${house1} has done for ${CAPITAL_NAME}. The list ends with a request.`,
    choices: { grant: { name: "Grant it", text: "A generous gift that others will call weakness." }, bargain: { name: "Bargain", text: "A smaller privilege, paid for." }, refuse: { name: "Refuse", text: "The law is the same for all." }, ignore: { name: "Leave it unanswered", text: "Silence is also an answer." } },
  },
  merchantPower: {
    title: ({ house1 }) => `The fortune of House ${house1}`,
    text: ({ merchant, house1, house2 }) => `The caravans have made House ${house1} rich, and ${merchant} has started buying things that used to be inherited. House ${house2} calls it an insult. Several people have asked for a loan.`,
    choices: { partner: { name: "Become their partner", text: "The throne shares the profits. Old families notice." }, tax: { name: "Tax the fortune", text: "The law applies to full purses first." }, balance: { name: "Balance the houses", text: "Offices for the old names, contracts for the new ones." }, ignore: { name: "Let money talk", text: "It will. Others will answer." } },
  },
  elderCounsel: {
    title: ({ elder }) => `${elder} asks for an hour of your time`,
    text: ({ elder }) => `${elder} has seen more reigns than most walls and would like to tell you about two mistakes, preferably before you make them.`,
    choices: { listen: { name: "Listen", text: "Old friendships are worth something at court." }, honour: { name: "Hold a dinner in their honour", text: "The house shows it honours its own." }, ignore: { name: "Too busy", text: "They will understand. They will also remember." } },
  },
  disputedThrone: {
    title: ({ rival }) => `${rival} disputes the crown`,
    text: ({ rival }) => `The new reign is young and ${rival} has been counting supporters. Nobody has drawn a line yet, but people are careful about where they stand.`,
    choices: { treat: { name: "Negotiate a settlement", text: "Honours and lands for a public oath." }, oath: { name: "Demand an oath before the court", text: "Firm, and cheap." }, exile: { name: `Send them away from ${CAPITAL_NAME}`, text: "Safe today. Bitter for years." }, ignore: { name: "Ignore the claim", text: "A claim left alone looks like a claim admitted." } },
  },
  foreignClaim: {
    title: ({ claimant, kingdom }) => `${claimant} has a claim in ${kingdom}`,
    text: ({ claimant, kingdom }) => `A new ruler sits in ${kingdom}, and by blood ${claimant} could ask for a share. The envoys there have noticed and are being unusually courteous.`,
    choices: { press: { name: "Press the claim", text: "You gain a claim on one of their provinces, and their distrust." }, trade: { name: "Sell the claim", text: "They pay well for a quiet signature." }, renounce: { name: "Renounce it with grace", text: "A gesture they will remember." }, ignore: { name: "Say nothing", text: "Let them wonder." } },
  },
  secretRumour: {
    title: ({ person, other }) => `Whispers about ${person} and ${other}`,
    text: ({ person, other }) => `${person} and ${other} are seen leaving by the same door, always five minutes apart. The palace has begun to time them. The secret will not last.`,
    choices: { confess: { name: "Tell the truth", text: "Reputation suffers, but less than in a scandal." }, endIt: { name: "End it quietly", text: "The rumour fades, and so does a friendship." }, payOff: { name: "Buy silence", text: "The rumour falls back. It is not erased." }, ignore: { name: "Say nothing", text: "The whispers will grow on their own." } },
  },
  secretChild: {
    title: ({ child }) => `The parentage of ${child}`,
    text: ({ child, parent, other }) => `${child} is the child of ${parent} and ${other}, born outside marriage, and now everyone knows it. The court waits to hear what the throne will say.`,
    choices: { acknowledge: { name: "Acknowledge the child", text: "Honest. The child has a parent, and no right to the throne." }, legitimise: { name: "Legitimise the child", text: "The child joins the line of succession. Heirs and old houses will object." }, deny: { name: "Deny everything", text: "The child will not forget, and neither will the other family." }, ignore: { name: "Refuse to comment", text: "Everyone will answer in your place." } },
  },
  risingHouse: {
    title: ({ founder }) => `${founder} asks for a name`,
    text: ({ founder }) => `${founder} has served the throne well without a great name to sign with. A few loyal families already follow. Older houses are watching the door.`,
    choices: { raise: { name: "Found a new house", text: "A grateful house, and jealous neighbours." }, reward: { name: "Reward the service", text: "Cobalt instead of a coat of arms." }, refuse: { name: "Refuse", text: "The old order is kept." }, ignore: { name: "Postpone", text: "Which is a refusal with better manners." } },
  },
  fallingHouse: {
    title: ({ house1 }) => `House ${house1} is fading`,
    text: ({ head, house1 }) => `Half the rooms of House ${house1} are closed, and the silver has been sold discreetly, twice. ${head} asks for an audience and pretends it is about the weather.`,
    choices: { save: { name: "Save the house", text: "They will owe you their name." }, absorb: { name: "Take over its estates", text: "The house loses its rank, the treasury gains." }, ignore: { name: "Let time decide", text: "The house will lose its rank." } },
  },
  brokenPromise: {
    title: ({ house1 }) => `House ${house1} remembers a promise`,
    text: ({ person, house1 }) => `When ${person} married, the throne gave its word to House ${house1}. The term is almost over, and they have brought the contract, folded at the right page.`,
    choices: { repay: { name: "Offer compensation", text: "Settles the promise in Cobalt and influence." }, explain: { name: "Explain the delay", text: "The promise still stands, and so does the deadline." }, ignore: { name: "Change the subject", text: "They will not." } },
  },
  foreignCustoms: {
    title: ({ spouse }) => `${spouse} keeps foreign customs`,
    text: ({ spouse, kingdom, house1 }) => `${spouse} has brought music, prayers and a very early breakfast from ${kingdom}. Part of the court is charmed. House ${house1} is not.`,
    choices: { embrace: { name: "Welcome these customs", text: "The court opens a little. Keepers of tradition object." }, blend: { name: "Mix both traditions", text: "Twice as many feasts, and nobody fully satisfied." }, refuse: { name: "Impose the customs of Nephar", text: "Tradition is safe, and your guest is cold." }, ignore: { name: "Let the kitchens decide", text: "They will decide badly." } },
  },
  traditionalists: {
    title: () => "The keepers of tradition protest",
    text: ({ head, house1, kingdom }) => `${head} of House ${house1} speaks for those who fear that Nephar is slowly turning into ${kingdom}. The speech was long, and well attended.`,
    choices: { reassure: { name: "Reassure them", text: "Influence spent, tempers calmed." }, oath: { name: "Swear on the old laws", text: "Legitimacy rises here, trust falls there." }, dismiss: { name: "Send them home", text: "You look modern. They look for allies." }, ignore: { name: "Let them talk", text: "They will." } },
  },
  forbiddenFriend: {
    title: ({ child, friend }) => `The friendship of ${child} and ${friend}`,
    text: ({ child, friend, house1 }) => `${child} and ${friend} are always together. It would be charming if ${friend} did not belong to House ${house1}, which dislikes you by tradition.`,
    choices: { allow: { name: "Bless the friendship", text: "Two people closer, and perhaps two houses." }, forbid: { name: "Forbid it", text: "It will continue, or it will be missed." }, listen: { name: "Ask what is said there", text: "Useful, and a little sad." }, ignore: { name: "Let them be", text: "Friendships rarely ask for permission." } },
  },
  comingOfAge: {
    title: ({ person }) => `${person} comes of age`,
    text: ({ person }) => `${person} is an adult today. The family expects a gesture, and the tailor has already sent a bill.`,
    choices: { ceremony: { name: "Hold a great ceremony", text: "The whole court will learn the name." }, journey: { name: "Offer a first journey", text: "Roads teach what tutors cannot." }, duty: { name: "Speak of duty", text: "Serious, useful and slightly disappointing." }, ignore: { name: "Send a note", text: "A short one." } },
  },
  inheritanceQuarrel: {
    title: ({ first, second }) => `${first} and ${second} dispute the inheritance`,
    text: ({ first, second }) => `The late ruler left one throne, and also houses, horses and jewels. ${first} and ${second} have both made lists. The lists are identical.`,
    choices: { divide: { name: "Pay the difference", text: "The treasury buys peace in the family." }, eldest: { name: "Give it to the first in line", text: "Clear law, wounded pride." }, arbitrate: { name: "Judge item by item", text: "A long week, and fewer grudges." }, ignore: { name: "Let them argue", text: "They will, for years." } },
  },
  ageOfChange: {
    title: ({ elder }) => `${elder} does not like the new age`,
    text: ({ elder, house1 }) => `The new age is moving fast. ${elder}, who leads House ${house1}, asks aloud who was consulted, and whether the old days were so very bad.`,
    choices: { explain: { name: "Explain and involve them", text: "Slower, and more solid." }, push: { name: "Move ahead", text: "Prestige now, resentment later." }, slow: { name: "Slow the reforms", text: "Respected, and a little behind." }, ignore: { name: "Let them grumble", text: "They have plenty of practice." } },
  },
  viceroyDemands: {
    title: ({ kingdom }) => `${kingdom} sets its conditions`,
    text: ({ ruler, kingdom }) => `The council of ${kingdom} recognises ${ruler}, but wants its taxes spent at home and its laws read in its own accent.`,
    choices: { grant: { name: "Fund their projects", text: "Expensive goodwill." }, confirmLaws: { name: "Confirm their laws", text: "They are reassured. Your own jurists are not." }, refuse: { name: "Refuse", text: "One crown gives the orders. They noticed." }, ignore: { name: "Delay the answer", text: "They will read it as a refusal." } },
  },
  unionUnrest: {
    title: ({ kingdom }) => `Unrest in ${kingdom}`,
    text: ({ holder, kingdom }) => `Crowds in ${kingdom} shout that ${holder} belongs elsewhere. If nothing changes, the union will end in the streets.`,
    choices: { concede: { name: "Give ground", text: "Offices, money and a public apology." }, garrison: { name: "Send troops", text: "Order returns, affection does not." }, ignore: { name: "Wait", text: "Crowds sometimes go home. Not these." } },
  },
};

const records: Record<HouseRecordKind, (who: string, detail: string) => string> = {
  founded: (who) => `${who} founded the house`, head: (who) => `${who} became head of the house`, birth: (who, parent) => `${who} was born to ${parent}`, death: (who, age) => `${who} died at ${age}`,
  marriage: (who, partner) => `${who} married ${partner}`, wishMet: (_, wish) => `The throne granted ${wishes[wish as WishId].ask}`, wishLost: (_, wish) => `The throne did not grant ${wishes[wish as WishId].ask}`,
  plot: () => "Investigated by the throne", privilege: (_, detail) => (detail === "honoured" ? "Honoured by the throne" : "Received a privilege"), punished: () => "Punished by the throne", feud: (_, other) => `Quarrel with House ${other}`, peace: (_, other) => `Peace with House ${other}`,
  landed: (_, land) => `Received the province of ${land}`, landless: (_, land) => (land ? `Lost the province of ${land}` : "Lost a province"), risen: () => "Entered the nobility", fallen: () => "Lost its rank",
};

const stanceReasons: Record<StanceReason, string> = { head: "Opinion of its head", offices: "Offices held", union: "Marriage with the royal house", reputation: "Your reputation", legitimacy: "Your legitimacy", wealth: "Empty coffers" };
const matchReasons: Record<MatchReason, string> = {
  relation: "Relations between the kingdoms", stance: "Attitude of the house", prestige: "Prestige of your house", rank: "Rank at your court", affinity: "How their characters match", age: "Difference in age", offer: "Your offer", envoys: "Skill of your envoys", noChildren: "No children by blood", scandal: "Commercial scandals",
  terms: "Terms you offer", wish: "The house hopes for a union", bargain: "Mood of the negotiations", standing: "Reputation of your relative", lastOfLine: "The last hope of their line", royalBlood: "Royal blood is not given lightly", birth: "Circumstances of birth", refused: "A recent refusal",
};
const odds: Record<Odds, string> = { likely: "Likely to accept", uncertain: "Uncertain", unlikely: "Unlikely to accept" };
const offers: Record<OfferId, string> = { modest: "Modest", fair: "Fair", rich: "Rich" };

const refusals: Record<Exclude<(HonourRefusal | LawRefusal | MatchRefusal | MatterRefusal | PlotRefusal)["reason"], "resources"> | "notPupil" | "mentor", string> = {
  devotedHouse: "This house is already close to the throne.", sameLaw: "This is already the law.", legitimacy: "You need 50 legitimacy to change the law.", lawRest: "The last change is too recent. Wait four seasons.",
  notFree: "This person cannot marry now.", noMatch: "This match is no longer possible.", settled: "This matter is already settled.", searched: "This house was searched recently. Wait three weeks.", noPlot: "There is no known plot to answer.",
  weakThrone: "You need 45 legitimacy to punish a great house.", notPupil: "Only children of the house from 4 to 15 can be taught.", mentor: "This teacher is no longer available.", terms: "These terms cannot be signed together.",
};

const englishFamilyTexts = {
  houseKinds, kin, bonds, bondReasons, stages, paths, grades, wishes, plots, plotAnswers, matters, records, stanceReasons, matchReasons, odds, offers, refusals,
  house: (name: string) => `House ${name}`,
  openTree: "Show in the family tree",
  houses: {
    intro: "The great houses share the city with yours. A house that trusts you lends its strength every week. A house you neglect starts to plot.",
    waiting: "Awaiting your word",
    quiet: "No family matter is waiting for an answer.",
    head: "Head", founder: "Founder", members: "Members", attitude: "Attitude to the throne", settles: (value: string) => `It is moving towards ${value}`, why: "Why this attitude?",
    prestige: "Prestige", influence: "Influence", wealth: "Wealth", allies: "Relations with other houses", records: "Records of the house", support: "Support at +40", active: "Support active",
    wish: "Wishes for", until: (weeks: string) => `within ${weeks}`, noWish: "No request at the moment",
    honour: "Honour this house", investigate: "Investigate", investigateHelp: (chance: number) => `About ${chance}% to find a plot if there is one. A house that hides nothing takes offence.`,
    whispers: "Servants lower their voices when you pass. Something is going on in this house.", details: "Members and records", living: (count: number) => `${count} living`,
    progress: "Progress of the plot", talks: (chance: number) => `About ${chance}% to end it.`, ends: "If it succeeds", deadline: (weeks: string) => `Without an answer, this settles itself in ${weeks}.`,
  },
  matter: { cost: "Costs", gain: "Brings", bond: "Their bond", house: (name: string) => `House ${name}`, relation: "Relation", peace: "Between the houses" },
  marriage: {
    title: "Arrange a marriage", help: "Choose a match and an offer. The dowry is paid only if they accept, and a marriage does not create an alliance by itself.", none: "No suitable match is known. Explore, or wait for the young people of the great houses to grow up.",
    offer: "Dowry", propose: "Send the proposal", asked: (name: string) => `A proposal to ${name} is on its way`, days: (days: number) => `answer in ${days} ${days === 1 ? "day" : "days"}`,
    promises: "If it happens", heirs: "Children may inherit your throne.", noHeirs: "No children by blood.", claim: (kingdom: string) => `Your grandchildren would have a claim in ${kingdom}.`, stance: (house: string, points: string) => `House ${house} moves ${points} towards you.`,
    relation: (kingdom: string, points: string) => `Relation with ${kingdom} ${points}.`, rivals: (houses: string) => `${houses} would take offence.`, why: "How they weigh it",
    incoming: (person: string, partner: string, house: string) => `${house} offers the hand of ${partner} to ${person}`, counter: (partner: string) => `The family of ${partner} asks for a better dowry`,
    theyPay: "They bring", youPay: "You pay", accept: "Accept", refuse: "Decline", haggle: "Ask for better terms", haggleHelp: (chance: number) => `About ${chance}%. If it fails, the offer is withdrawn.`, best: "These are the best terms they will give.",
    waits: (days: number) => `They wait ${days} more ${days === 1 ? "day" : "days"}.`,
  },
  education: {
    title: "Education", help: "The path decides what a child learns, and a good teacher helps. Results are known at 16. Even the best school cannot promise a brilliant adult.", tooYoung: "Lessons begin at 4.", none: "No path chosen", teacher: "Teacher", noTeacher: "No personal teacher",
    quality: "Progress", yearly: "Each year", outcome: (path: string, grade: string) => `${path} education, ${grade.toLowerCase()} results`, factors: { talent: "Natural talent", mentor: "Teacher", schools: "Schools of the empire", temper: "Character" },
    switchNote: "Changing path keeps 60% of the progress.",
  },
  person: { kinTitle: "Relatives", bondsTitle: "Bonds", noBonds: "No strong bond with anyone living.", bondOf: (kind: string, value: string) => `${kind}, ${value}`, more: "Why?", supporters: "Would be supported by", noSupporters: "No great house supports this claim openly.", foreignClaim: (names: string) => `Claim by blood in ${names}`, claimWhy: "What makes the claim" },
  claims: { title: "Heir of the Crown", legitimised: "Legitimised by law", kinship: "Place in the family", firstLine: "First of the direct line", designated: "Named by the ruler", charisma: "Presence", adopted: "Adopted", minor: "Not yet an adult", prestige: "Prestige of the house" },
  law: { title: "Change the law of succession", help: "Costs influence and 5 legitimacy. Houses react according to their interests.", adopt: "Adopt this law", taste: (house: string, points: string) => `House ${house} ${points}`, rivals: "Who could dispute the throne", noRivals: "Nobody has both the right and the temper to dispute the throne today." },
  tree: {
    show: "Show", modes: { near: "Close family", whole: "Whole house", ancestors: "Ancestors", descendants: "Descendants" }, of: "of", house: "House", zoomIn: "Zoom in", zoomOut: "Zoom out", centre: "Back to the ruler", expandAll: "Open every branch",
    expand: (name: string, count: number) => `Open the branch of ${name}, ${count} hidden`, collapse: (name: string) => `Close the branch of ${name}`,
    hint: "Drag to move, choose a person to open their record. The turquoise line leads to the heir, and small numbers give the order of succession.", rank: (rank: number) => `Number ${rank} in line`, legend: { line: "Line of succession", union: "Marriage", adopted: "Adoption", dead: "Deceased" },
  },
};
export const familyTexts = live(englishFamilyTexts, familyTextsFr);
export type FamilyTexts = Full<typeof englishFamilyTexts>;
