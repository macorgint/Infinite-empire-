import { CAPITAL_NAME } from "@/core/world/capital";
import { decisionTextsFr } from "./fr/decisionTexts";
import { live, type Full } from "./language";
import type { DecisionId } from "@/core/types";

export interface DecisionText {
  title: string;
  /** `{nom}` cite une personne en scène ; `{ruler}` et `{house}` sont toujours connus. */
  text: string;
  /** `past` entre dans la chronique. Un pari a deux souvenirs possibles. */
  choices: Readonly<Record<string, { label: string; past: string | { win: string; lose: string } }>>;
}

/** Récits des décisions royales. Les conséquences chiffrées sont écrites par le jeu, à partir des règles. */
const englishDecisionTexts: Record<DecisionId, DecisionText> = {
  noblePrivileges: {
    title: "The price of old names",
    text: "{noble} speaks for the old families. They will fill part of the treasury today if their estates pay less tax in the seasons to come.",
    choices: {
      grant: { label: "Grant the exemption", past: "{ruler} freed the old families from part of their taxes, and took their coin in return." },
      bargain: { label: "Bargain for a smaller favour", past: "{ruler} bargained the old families down to a promise and a fair sum." },
      refuse: { label: "Refuse. The law is one", past: "{ruler} refused the old families: one law for every well." },
    },
  },
  nobleAnger: {
    title: "Empty seats at the feast",
    text: "Half the old families stayed away from the royal table tonight. {noble} came only to say why: your refusal has not been forgotten.",
    choices: {
      charm: { label: "Win them back with words", past: { win: "{ruler} went from door to door and brought the old families back to the table.", lose: "{ruler} tried to charm the old families. They smiled, and stayed away." } },
      yield: { label: "Give them what they wanted", past: "{ruler} gave in, and the old families paid less from that day." },
      seize: { label: "Seize a few estates", past: "{ruler} answered the old families with seals on their granaries." },
    },
  },
  waterPetition: {
    title: "The long walk to water",
    text: "Women, children and porters fill the audience hall with empty jars. The new quarters are an hour from the nearest well, and they ask the throne to walk it once.",
    choices: {
      build: { label: "Lay stone conduits to their streets", past: "{ruler} brought water to the new quarters. The conduits still carry it." },
      tanks: { label: "Send guards with water carts", past: "{ruler} sent water carts to the new quarters every morning." },
      dismiss: { label: "Clear the hall", past: "{ruler} had the hall cleared, and the jars left empty." },
    },
  },
  riskyVenture: {
    title: "A route nobody uses",
    text: "{merchant} unrolls a map with one line across the deep sand. If the skiffs come back, they come back heavy. If they do not, nobody will find them.",
    choices: {
      invest: { label: "Fund the whole expedition", past: { win: "{ruler} staked the treasury on a lost route, and the skiffs came home heavy.", lose: "{ruler} staked the treasury on a lost route. The sand kept the skiffs." } },
      share: { label: "Buy a modest share", past: "{ruler} bought a careful share in the caravans of {merchant}." },
      decline: { label: "Wish them luck and nothing more", past: "{ruler} let {merchant} go with good wishes and no coin." },
    },
  },
  protection: {
    title: "A village asks for a shield",
    text: "Elders of a free village beyond the border have walked nine days. Raiders take their harvest every year. They cannot pay, but they will remember.",
    choices: {
      guards: { label: "Send guards and grain", past: "{ruler} sent guards to a village that could not pay, and the whole border heard of it." },
      envoys: { label: "Send envoys to talk to the raiders", past: { win: "The envoys of {ruler} ended the raids on a free village without a blow.", lose: "The envoys of {ruler} came back from the raiders without their sandals." } },
      refuse: { label: "Your duty is to your own people", past: "{ruler} turned the village elders away: the guards were needed at home." },
    },
  },
  hungryQuarter: {
    title: "Stones on the palace stair",
    text: "The lower city has been quiet for weeks, and tonight it is not. A crowd stands before the palace. Nobody has gone up the stair yet.",
    choices: {
      feed: { label: "Open the granaries", past: "{ruler} opened the granaries to an angry crowd, and it went home fed." },
      speak: { label: "Go down and speak to them", past: { win: "{ruler} walked down the stair alone and talked until the crowd went home.", lose: "{ruler} walked down to the crowd, and was not listened to." } },
      guards: { label: "Close the gates and send the guard", past: "{ruler} sent the guard against the crowd at the palace stair." },
    },
  },
  borderRaiders: {
    title: "Smoke on the horizon",
    text: "Raiders have burned two outposts and taken a string of skiffs. They are not strong. They are testing how the throne answers.",
    choices: {
      strike: { label: "Ride out and hit them first", past: { win: "{ruler} sent the riders out before dawn, and the raiders did not come back that year.", lose: "{ruler} sent the riders out. They returned fewer, and empty-handed." } },
      patrol: { label: "Fortify the wells and patrol", past: "{ruler} had the desert wells walled and the roads patrolled." },
      pay: { label: "Pay them to go elsewhere", past: "{ruler} paid the raiders to leave. They counted it twice." },
      endure: { label: "Wait behind the walls", past: "{ruler} waited behind the walls while the outposts burned." },
    },
  },
  officerTrial: {
    title: "The collector's second purse",
    text: "A tax collector kept two sets of accounts: one for you, one for himself. He served for twenty years, and half the court dines with him.",
    choices: {
      judge: { label: "Judge him in public, by the law", past: "{ruler} had a thieving collector judged in public like anyone else." },
      fine: { label: "Take the coin and close the matter", past: "{ruler} took back the stolen coin and asked no more questions." },
      example: { label: "Make a frightening example", past: "{ruler} made an example of a thieving collector. People still lower their voice about it." },
      forgive: { label: "Forgive him, once", past: "{ruler} forgave a thieving collector in front of the whole court." },
    },
  },
  oldFriend: {
    title: "A face from before",
    text: "{friend} knew you before the crown, and the guards did not want to let this visitor in. There is a debt to pay, and nobody else to ask.",
    choices: {
      help: { label: "Pay the debt, and share a meal", past: "{ruler} paid the debts of an old friend and stayed at the table until dawn." },
      test: { label: "Offer work instead of coin", past: "{ruler} gave an old friend honest work instead of a gift." },
      send: { label: "Send the visitor away", past: "{ruler} had no time for {friend}, who had known the ruler before the crown." },
    },
  },
  monument: {
    title: "Something that will outlast us",
    text: "{architect} brings a model wrapped in cloth: a gate of pale stone, turned towards the first light. It would take a season, and everyone in the desert would see it.",
    choices: {
      grand: { label: "Build it as it was drawn", past: "{ruler} ordered the great gate of the first light." },
      modest: { label: "Build a smaller one", past: "{ruler} raised a modest gate of pale stone in the old quarter." },
      refuse: { label: "The city needs other things", past: "{ruler} sent the model of the great gate back to {architect}." },
    },
  },
  monumentDone: {
    title: "The gate stands",
    text: "The last scaffold came down in the night. At dawn the light passes through the gate and reaches the palace steps. The masons ask what to carve above it.",
    choices: {
      people: { label: "The names of those who built it", past: "{ruler} had the names of the masons carved above the great gate." },
      dynasty: { label: "The name of House {house}", past: "{ruler} had the name of House {house} carved above the great gate." },
      faith: { label: "A prayer to the first light", past: "{ruler} gave the great gate to the temples." },
    },
  },
  grandRite: {
    title: "The rite of deep water",
    text: "{priest} asks the throne to pay for the oldest rite of Nephar. It has not been held in full since the wells were first blessed.",
    choices: {
      fund: { label: "Hold it in full splendour", past: "{ruler} held the rite of deep water in full, for the first time in living memory." },
      simple: { label: "Hold it simply", past: "{ruler} held the rite of deep water with one lamp and few words." },
      refuse: { label: "The coin is needed elsewhere", past: "{ruler} refused to pay for the rite of deep water." },
    },
  },
  spendingWarning: {
    title: "The treasurer counts aloud",
    text: "{treasurer} empties a small bag of coins on your table and says nothing. It is what remains after this season's works.",
    choices: {
      austerity: { label: "Cut the expenses of the palace", past: "{ruler} closed half the palace kitchens to save the treasury." },
      sell: { label: "Sell a few royal titles", past: "{ruler} sold titles to fill the treasury. The new lords wear them loudly." },
      ignore: { label: "A throne does not count coins", past: "{ruler} told {treasurer} that a throne does not count coins." },
    },
  },
  slightedCourtier: {
    title: "A cold voice at council",
    text: "{courtier} answers every question with one word and leaves before the others. The court has noticed, and is waiting to see whether you have.",
    choices: {
      honour: { label: "Honour this service with a gift", past: "{ruler} honoured {courtier} before the whole court." },
      talk: { label: "Ask what is wrong, alone", past: { win: "{ruler} spoke with {courtier} alone, and a quarrel ended there.", lose: "{ruler} spoke with {courtier} alone. It did not help." } },
      warn: { label: "Remind them who wears the crown", past: "{ruler} reminded {courtier} who wears the crown." },
      dismiss: { label: "Ask for the seal of office back", past: "{ruler} took back the seal of {courtier}." },
    },
  },
  rivalMinisters: {
    title: "Two ministers, one door",
    text: "{first} and {second} no longer speak, except to contradict each other. Today each of them asks you to choose.",
    choices: {
      first: { label: "Support {first}", past: "{ruler} took the side of {first} against {second}." },
      second: { label: "Support {second}", past: "{ruler} took the side of {second} against {first}." },
      both: { label: "Give each a share of the matter", past: "{ruler} made peace between {first} and {second}." },
      scold: { label: "Send both of them out", past: "{ruler} sent {first} and {second} out of the council like children." },
    },
  },
  conspiracy: {
    title: "Lamps in the old archive",
    text: "A servant saw lamps in a wing nobody uses. {plotter} was there, with people who should not know one another. It has been a long time since that voice was friendly.",
    choices: {
      expose: { label: "Gather proof and accuse in public", past: { win: "{ruler} laid the proof before the council, and the plot of {plotter} ended in silence.", lose: "{ruler} accused {plotter} without enough proof, and the court took offence." } },
      purge: { label: "Dismiss everyone who was there", past: "{ruler} emptied a whole wing of the palace to break a plot." },
      pardon: { label: "Arrive with a lamp of your own, and listen", past: "{ruler} walked into a plot with a lamp, sat down, and listened. {plotter} never forgot it." },
    },
  },
  newSchool: {
    title: "A school beside the wells",
    text: "{scholar} wants a school where children of masons and children of lords learn from the same tablets. The temples ask who will choose the lessons.",
    choices: {
      found: { label: "Found the School of the Wells", past: `{ruler} founded the School of the Wells, open to every child of ${CAPITAL_NAME}.` },
      temple: { label: "Let the temples teach", past: "{ruler} gave the new school to the temples." },
      refuse: { label: "Children have work to do", past: "{ruler} refused {scholar} a school." },
    },
  },
  oldArchive: {
    title: "The tablet behind the wall",
    text: "{scholar} found a tablet sealed in the archive wall. It says the first wells were not dug by royal hands. The seal on it belongs to your own house.",
    choices: {
      publish: { label: "Read it aloud in the square", past: "{ruler} had the hidden tablet read aloud in the square, whatever it cost." },
      hide: { label: "Put it back behind the wall", past: "{ruler} had a certain tablet put back behind a certain wall." },
      rewrite: { label: "Commission a better tablet", past: "{ruler} had history carved again, more kindly." },
    },
  },
  archiveLeak: {
    title: "Everyone has read the tablet",
    text: "Copies of the hidden tablet are being sold in the market, three for a coin. People laugh, then look towards the palace.",
    choices: {
      admit: { label: "Tell the truth at last", past: "{ruler} admitted what the hidden tablet said." },
      deny: { label: "Call it a forgery", past: { win: "{ruler} called the tablet a forgery, and was believed.", lose: "{ruler} called the tablet a forgery. The market laughed for a season." } },
      silence: { label: "Buy every copy and burn it", past: "{ruler} bought every copy of a tablet and burned them all." },
    },
  },
  starOmen: {
    title: "A star over the palace",
    text: "A new star stands above the palace at noon. The city has stopped working to look at it, and wants to be told what it means.",
    choices: {
      fortune: { label: "It blesses this reign", past: "{ruler} told the city that the noon star blessed the reign." },
      study: { label: "Have it measured and written down", past: "{ruler} had the noon star measured, night after night." },
      warning: { label: "It asks us to be careful", past: "{ruler} read a warning in the noon star, and the city stored its grain." },
    },
  },
  royalLikeness: {
    title: "The face on the coin",
    text: "The mint is ready to strike coins with your face. The engraver has prepared two versions and is sweating a little.",
    choices: {
      ideal: { label: "Choose the more beautiful one", past: "The coins of {ruler} show a face that nobody in the palace had ever met." },
      true: { label: "Choose the more honest one", past: "The coins of {ruler} show every line of the face." },
      workers: { label: "Put a well digger on the coin", past: "{ruler} put a well digger on the coins instead of a crown." },
    },
  },
  matchmakers: {
    title: "The matchmakers arrive",
    text: "Three respectable elders have come to discuss your marriage. They have brought lists, portraits and a great deal of patience.",
    choices: {
      invite: { label: "Let them present suitors", past: "{ruler} let the matchmakers bring suitors to the palace." },
      later: { label: "Another season", past: "{ruler} asked the matchmakers to come back another season." },
      never: { label: "The crown is company enough", past: "{ruler} told the matchmakers that the crown was company enough." },
    },
  },
  giftedHeir: {
    title: "A quick child",
    text: "{child} finished the lesson before the tutor did, and has already taken the water clock apart. The tutors ask what to teach next.",
    choices: {
      scholars: { label: "Send {child} to the scholars", past: "{child} was sent to learn among the scholars." },
      barracks: { label: "Send {child} to the training yard", past: "{child} was sent to learn among the soldiers." },
      council: { label: "Let {child} sit behind the council", past: "{child} learned the business of the realm from a stool behind the council." },
      streets: { label: "Let {child} walk the city", past: `{child} was allowed to grow up in the streets of ${CAPITAL_NAME}.` },
    },
  },
  familyQuarrel: {
    title: "Voices behind the curtain",
    text: "{elder} and {younger} are quarrelling about who stands closer to the throne. The servants have started to take sides.",
    choices: {
      elder: { label: "Custom favours {elder}", past: "{ruler} settled a family quarrel by custom, in favour of {elder}." },
      listen: { label: "Bring both to one table", past: { win: "{ruler} brought {elder} and {younger} to one table, and they left it together.", lose: "{ruler} brought {elder} and {younger} to one table. It was a long evening." } },
      share: { label: "Give {younger} an estate and a title", past: "{ruler} gave {younger} an estate to end a family quarrel." },
    },
  },
  siblingAmbition: {
    title: "Not only a relative",
    text: "{sibling} grew up under the same roof as you and is tired of being introduced only as your relative. This is a request for something to do.",
    choices: {
      estate: { label: "Give {sibling} an estate", past: "{ruler} gave {sibling} an estate of royal land." },
      duty: { label: "Give {sibling} a task", past: "{ruler} gave {sibling} real work to do." },
      watch: { label: "Have {sibling} watched", past: "{ruler} had {sibling} followed through the palace." },
    },
  },
  consortCause: {
    title: "A cause of one's own",
    text: "{consort} has been visiting the healers of the lower city, without guards. The healers lack linen, clean water and beds. {consort} does not intend to stop going.",
    choices: {
      support: { label: "Pay for a house of healing", past: "{ruler} and {consort} opened a house of healing in the lower city." },
      together: { label: "Go together, once a week", past: "{ruler} and {consort} were seen among the healers, week after week." },
      refuse: { label: "It is not safe. Forbid it", past: "{ruler} forbade {consort} to visit the lower city." },
    },
  },
  heirMistake: {
    title: "What the heir did",
    text: "{heir} promised a merchant the toll of the north road, in writing, after a long dinner. The merchant is at the door with the paper.",
    choices: {
      repay: { label: "{heir} will repay it, publicly", past: "{ruler} made {heir} repay a foolish promise in public." },
      cover: { label: "Settle it quietly", past: "{ruler} quietly paid for a foolish promise of {heir}." },
      teach: { label: "Work through the contract together", past: "{ruler} spent a night teaching {heir} how to read a contract." },
    },
  },
  heirMarriage: {
    title: "{heir} has someone in mind",
    text: "{heir} asks to marry. There is a name, whispered with great care, and then a longer list from the council.",
    choices: {
      bless: { label: "Bless the name that was whispered", past: "{ruler} let {heir} marry for love." },
      alliance: { label: "Choose from the council's list", past: "{ruler} married {heir} to a useful house." },
      wait: { label: "It is too early", past: "{ruler} told {heir} to wait." },
    },
  },
  ward: {
    title: "The child in the archive",
    text: "The scribes have been feeding a child who lives among the shelves and has learned to read alone. No family has asked. You have no child of your own.",
    choices: {
      adopt: { label: "Adopt the child into House {house}", past: "{ruler} adopted a child found in the archive, and gave the child the name of the house." },
      sponsor: { label: "Pay for the child's schooling", past: "{ruler} paid for the schooling of a child found in the archive." },
      decline: { label: "Leave it to the scribes", past: "{ruler} left a child to the kindness of the scribes." },
    },
  },
  illness: {
    title: "A cough at council",
    text: "You stopped twice in the middle of a sentence today, and everyone pretended not to hear. The healers would like to be asked.",
    choices: {
      rest: { label: "Rest, and let the council work", past: "{ruler} rested for some weeks, and the council managed." },
      healers: { label: "Send for the best healers", past: "{ruler} sent across the desert for the best healers." },
      vigil: { label: "Keep a vigil in the temple", past: "{ruler} kept a vigil by the deep water and came back steadier." },
      hide: { label: "Hide it and keep working", past: "{ruler} hid an illness from everyone, and worked through it." },
    },
  },
  nameTheHeir: {
    title: "The question nobody asks",
    text: "The council has avoided the subject for seasons. {first} is next by custom. {second} has admirers too. The realm would sleep better with a name.",
    choices: {
      custom: { label: "Name {first}, as custom asks", past: "{ruler} named {first} as heir, as custom asks." },
      merit: { label: "Name the most gifted of the family", past: "{ruler} named the most gifted of the family as heir, whatever their rank." },
      silence: { label: "Say nothing", past: "{ruler} left the question of the heir unanswered." },
    },
  },
  rivalClaim: {
    title: "Another claim",
    text: "{rival} says in front of witnesses what others only think: that the crown went to the wrong head. Your reign is young, and people are listening.",
    choices: {
      reconcile: { label: "Offer {rival} a place beside you", past: "{ruler} answered the claim of {rival} with an open hand." },
      council: { label: "Let the council hear both of you", past: { win: "The council heard {ruler} and {rival}, and stood up for {ruler}.", lose: "The council heard {ruler} and {rival}, and took too long to answer." } },
      exile: { label: "Exile {rival} from the court", past: "{ruler} sent {rival} away from the court." },
    },
  },
  firstDays: {
    title: "The first morning",
    text: "The crown is heavier than it looked. The city is awake before you are, and waits to see what kind of reign this will be.",
    choices: {
      splendour: { label: "Hold a coronation to remember", past: "{ruler} opened the reign with three days of light and music." },
      bread: { label: "Give bread to every house", past: "{ruler} opened the reign with bread for every house." },
      work: { label: "Call the council before breakfast", past: "{ruler} opened the reign with a council before breakfast." },
    },
  },
  jubilee: {
    title: "Twelve seasons on the throne",
    text: "Children who were born under your reign now ask what came before it. The city wants to mark the day.",
    choices: {
      feast: { label: "A feast in every street", past: "{ruler} marked the jubilee with a feast in every street." },
      amnesty: { label: "Forgive old debts and quarrels", past: "{ruler} marked the jubilee by forgiving old debts and quarrels." },
      account: { label: "Tell the people what was done", past: "{ruler} marked the jubilee with an honest account of the reign." },
    },
  },
};
export const decisionTexts = live(englishDecisionTexts, decisionTextsFr);
export type DecisionTexts = Full<typeof englishDecisionTexts>;
