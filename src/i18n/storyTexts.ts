import type { LegacyId, StoryCategory, TaleId } from "@/core/types";
import { storyTextsFr } from "./fr/storyTexts";
import { live, type Full } from "./language";

/*
 * Récits. Une étape a son titre, ce qui se passe, et ses réponses : `[ce que propose le trône, ce que l'histoire
 * en garde]`, avec une seconde fin quand l'issue est incertaine. Les chiffres ne sont jamais écrits ici : la
 * fenêtre les tire des règles.
 */
export type ChoiceText = readonly [label: string, past: string] | readonly [label: string, win: string, lose: string];
export interface StageText { heading: string; text: string; choices: Readonly<Record<string, ChoiceText>> }
export interface TaleText { title: string; stages: Readonly<Record<string, StageText>> }

const tales: Readonly<Record<TaleId, TaleText>> = {
  crystalConspiracy: {
    title: "The crystal conspiracy",
    stages: {
      shortage: { heading: "Empty crates", text: "Crystals are scarce, yet someone buys every crate that reaches {capital}. The clerks cannot name the buyer. One of them whispers the name of House {house}, then asks to be forgotten.", choices: { inquire: ["Open a discreet inquiry", "The throne sent its clerks to follow the missing crystals."], buy: ["Buy what is left at any price", "The throne bought its own crystals back, and the hidden buyer grew bolder."], seize: ["Seize the private depots", "Soldiers emptied the private depots of {capital}."] } },
      trail: { heading: "The trail of House {house}", text: "The accounts lead to three empty warehouses and one signature. {person} speaks for House {house} and denies everything with great calm. The proof is real, but it is thin.", choices: { confront: ["Confront them before the court", "Faced with the accounts, House {house} lost its composure.", "House {house} answered every question, and the throne looked foolish."], watch: ["Watch them and wait", "The throne placed eyes in the halls of House {house}."], share: ["Ask for a share and keep quiet", "The throne took its share of the crystal ring and closed the file."] } },
      emboldened: { heading: "The price of silence", text: "House {house} no longer hides. It offers {capital} a steady supply of crystals, at its own price, under its own seal. Smaller merchants say they will not survive it.", choices: { charter: ["Sell them the charter", "House {house} received the monopoly of crystals, sealed by the throne."], break: ["Break the ring", "The throne outlawed the crystal ring and sent its officers."], rivals: ["Finance their rivals", "The throne armed the small merchants with cobalt, and new roads opened."] } },
      judgement: { heading: "The day of judgement", text: "The proof now fills a table. {person} waits in the antechamber and has brought no advisers. All of {capital} wants to know whether the law reaches the great houses.", choices: { trial: ["Hold a public trial", "House {house} was judged in public, and the ledgers of {capital} were cleaned."], fine: ["Settle it with a heavy fine", "House {house} paid its fine behind closed doors."], pardon: ["Pardon them, and be owed", "The throne pardoned House {house}, which has not forgotten its debt."] } },
    },
  },
  successionCrisis: {
    title: "The question of the throne",
    stages: {
      doubt: { heading: "A name too many", text: "At dinner, a guest toasted {person} as the future of the dynasty. No one corrected them. House {house} was seen smiling.", choices: { proclaim: ["Proclaim the order of succession", "The throne had the order of succession read in every square."], entrust: ["Give {person} real duties", "{person} received duties worthy of royal blood."], silence: ["Say nothing", "The throne let the toast pass, and the court drew its own conclusions."] } },
      bids: { heading: "Supporters gather", text: "House {house} now hosts {person} every week. Officers attend. No one speaks of the throne, which is precisely what worries your advisers.", choices: { oath: ["Demand an oath from every house", "The great houses swore loyalty to the chosen line.", "Some houses found reasons not to swear, and everyone counted them."], estate: ["Offer an estate far from court", "{person} accepted an estate, and House {house} accepted the hint."], guards: ["Place guards at every door", "Guards filled the palace, and the guests stopped smiling."] } },
      showdown: { heading: "The empty chair", text: "{person} did not come to the council. House {house} sent a letter instead: it asks for a promise, in writing, about the next reign.", choices: { exile: ["Send {person} away", "{person} left {capital} under escort, and half the family with them."], share: ["Share power with {person}", "{person} took a seat beside the throne, and the house held together."], council: ["Let a council of houses decide", "The great houses won a voice in the succession. They will not give it back."] } },
    },
  },
  hiddenHand: {
    title: "The hidden hand",
    stages: {
      signs: { heading: "Copied seals", text: "A messenger carried a letter with your seal that you never signed. The wax is good. The ink comes from {kingdom}.", choices: { guard: ["Double the palace guard", "The palace guard was doubled, and every letter checked."], bait: ["Prepare a false secret", "The bait was taken, and it left a trail.", "The false secret was ignored, and the true ones kept leaving."], ignore: ["Avoid a scandal", "The affair was hushed up, and the letters kept leaving."] } },
      trail: { heading: "An agent of {kingdom}", text: "The trail ends with a copyist of the archives, paid by {kingdom} for three seasons. They ask for a private word before the guards arrive.", choices: { expose: ["Expose {kingdom} to the world", "{kingdom} was named before every ambassador."], trade: ["Settle it in private with {kingdom}", "{kingdom} got its copyist back, and both courts learned to talk in private."], turn: ["Turn the copyist", "The copyist now writes for Nephar, and {kingdom} suspects nothing.", "The copyist fled to {kingdom} with one more secret."] } },
      breach: { heading: "Fire in the archives", text: "The archives of {capital} burned during the night. The flames were careful: only the military maps are gone. A rider left for {kingdom} before dawn.", choices: { retaliate: ["Answer in kind", "One night later, something burned in {kingdom} too."], repair: ["Rebuild and calm the city", "The archives rose again, and {kingdom} kept its maps."], demand: ["Demand reparations from {kingdom}", "{kingdom} paid without admitting anything.", "{kingdom} was deeply offended, and paid nothing."] } },
    },
  },
  summatScandal: {
    title: "The Summat scandal",
    stages: {
      leak: { heading: "Crates without a seal", text: "Crates of Summat without a crown seal were found in {kingdom}, where it is forbidden. The knots on the ropes are those of House {house}.", choices: { audit: ["Audit every depot", "Every Summat depot was counted, crate by crate."], smother: ["Pay for silence", "Cobalt bought a few weeks of silence."], admit: ["Admit the leak", "The throne admitted the leak before {kingdom} could accuse it."] } },
      hearing: { heading: "The hearing", text: "The envoy of {kingdom} lays a broken seal on the table and asks for a name. House {house} looks at the floor. Your answer will be repeated in every court.", choices: { nameHouse: ["Name House {house}", "House {house} was named, and carried the whole shame."], takeBlame: ["Take the blame", "The throne took the blame. House {house} knows what it owes."], blameAbroad: ["Accuse the smugglers of {kingdom}", "The throne blamed {kingdom} for its own smugglers, and few believed it."] } },
      reform: { heading: "After the scandal", text: "The affair is known, and {kingdom} is watching what you do next. Your officials bring three plans for the Summat trade.", choices: { license: ["License every merchant", "No crate of Summat leaves without a licence any more."], profit: ["Sell more while others hesitate", "While others debated, the depots of {capital} sold."], study: ["Fund a study of Summat", "Scholars were paid to say what Summat really does."] } },
    },
  },
  frontierRising: {
    title: "The anger of {land}",
    stages: {
      murmurs: { heading: "Closed shutters", text: "In {land}, shutters close when your officers pass. No one refuses the tax, but it comes in the smallest coins, counted very slowly.", choices: { hear: ["Send someone to listen", "An envoy sat for ten days in {land} and wrote everything down."], garrison: ["Strengthen the garrison", "More soldiers marched into {land}."], grain: ["Open the granaries", "Grain carts reached {land} before the envoys did."] } },
      demands: { heading: "Seven demands", text: "The elders of {land} bring seven demands on a single sheet. Six are reasonable. The seventh asks that {land} should name its own judges.", choices: { charter: ["Grant a charter", "{land} received a charter, and swore an oath on it."], refuse: ["Refuse all seven", "The seven demands were returned unopened."], hostages: ["Keep the elders as guests", "The elders of {land} stayed in {capital}, and did not choose to."] } },
      night: { heading: "The night of torches", text: "The tax house of {land} is burning. The crowd has stopped at the garrison gate, unsure what to do next. So has the captain.", choices: { pardon: ["Pardon everyone who goes home", "The crowd of {land} went home, pardoned before morning."], sword: ["Clear the streets", "The streets of {land} were cleared by force. The names are still remembered there."], divide: ["Buy the leaders, one by one", "The leaders of {land} received offices, one by one, and fell silent."] } },
    },
  },
  greatBreakthrough: {
    title: "A light in the workshop",
    stages: {
      anomaly: { heading: "The needle that moved", text: "{person} has not slept for two days. A needle moved in a sealed room, and it moved again when it was asked to. The priests want the room closed.", choices: { fund: ["Fund the research", "The throne paid for a larger room and thicker walls."], caution: ["Ask for more proof", "{person} was asked to begin again, slowly."], temple: ["Close the room", "The room was sealed by the priests, with the needle inside."] } },
      trial: { heading: "The great trial", text: "The machine now fills a hall. {person} believes it is ready. The assistants have begun to stand near the door.", choices: { push: ["Begin the trial", "The machine ran until dawn, and nothing was the same afterwards.", "The hall burned, and three years of notes with it."], slow: ["Take one step at a time", "The trial was done in small steps, and nobody was hurt."], close: ["Stop the work", "The work of {person} was stopped on the last day."] } },
      harvest: { heading: "What it is for", text: "It works. Farmers, generals and scholars have all asked for it on the same morning. {person} has only one, and time to build for one of them.", choices: { fields: ["Give it to the fields", "The discovery went to the canals, and the fields turned green."], forges: ["Give it to the forges", "The discovery went to the forges, which no longer sleep."], open: ["Share it with everyone", "The plans were copied and given to anyone who asked."] } },
    },
  },
  rivalThrone: {
    title: "The pride of {kingdom}",
    stages: {
      snub: { heading: "A seat too low", text: "At a feast in {kingdom}, your envoy was seated below the wine merchants. It was not a mistake. The whole hall was watching {capital}.", choices: { answer: ["Return the insult", "The next envoy of {kingdom} dined standing up."], gift: ["Send a splendid gift", "A splendid gift left for {kingdom}, and an apology came back with it."], ignore: ["Rise above it", "Nephar said nothing, and some took it for wisdom."] } },
      contest: { heading: "The contest", text: "{kingdom} announces the finest festival of the age. Artists of {capital} have been invited, with twice their usual fee.", choices: { patron: ["Pay artists to stay", "The artists stayed in {capital}, and so did their songs."], games: ["Challenge them to the games", "Nephar won the games in {kingdom}, and even its rivals applauded.", "Nephar lost the games in {kingdom}, before a very large crowd."], yield: ["Let them have the honour", "The honour of the age was left to {kingdom}, which was surprised, and touched."] } },
      reckoning: { heading: "Two crowns, one road", text: "The rulers must now meet at the border. {kingdom} has asked whether you come as a rival, as a friend, or as a merchant.", choices: { feud: ["As a rival", "The feud with {kingdom} became a tradition of the realm."], friendship: ["As a friend", "The rivals shared a meal, and {kingdom} became a friend of the realm."], wager: ["As a merchant", "Pride was traded for open roads between the two realms."] } },
    },
  },
  tariffWar: {
    title: "The war of tariffs",
    stages: {
      tariffs: { heading: "A new duty", text: "{kingdom} now taxes every cart that comes from Nephar. The letter speaks of protecting honest crafts. The merchants of {capital} speak more plainly.", choices: { match: ["Tax them in return", "Nephar answered with a duty of its own."], envoys: ["Send negotiators", "Negotiators left for {kingdom} with long tables of figures."], absorb: ["Help the merchants pay", "The crown paid the duty in place of its merchants."] } },
      squeeze: { heading: "Full warehouses", text: "Goods pile up on both sides of the border. {kingdom} seems to be waiting for you to blink. Its own merchants have started to complain.", choices: { redirect: ["Find other markets", "The caravans turned away from {kingdom} and found other roads."], crack: ["Hold until they give way", "{kingdom} gave way first, and asked to talk.", "{capital} suffered more than {kingdom}, and everyone knew it."], yield: ["Lower your tariffs first", "{capital} lowered its tariffs first. {kingdom} thanked you a little too warmly."] } },
      settlement: { heading: "The table of peace", text: "Both sides want an end. The envoys of {kingdom} suggest a lasting agreement. Your nobles would rather present a bill.", choices: { treaty: ["Sign a lasting agreement", "The tariff war ended with open roads to {kingdom}."], indemnity: ["Demand an indemnity", "{kingdom} paid the indemnity and kept the receipt."], handshake: ["Shake hands and sign nothing", "The tariffs fell quietly, and no one could say who had won."] } },
    },
  },
  newcomers: {
    title: "Those who came from {kingdom}",
    stages: {
      arrivals: { heading: "Lamps on the road", text: "Families are walking from {kingdom}, where life has become too hard. They carry tools, children and very little food. They will reach {capital} tomorrow.", choices: { welcome: ["Open the gates", "{capital} opened its gates to the families of {kingdom}."], choose: ["Admit only the craftspeople", "Only those with a trade were let into {capital}."], refuse: ["Close the gates", "The gates of {capital} stayed closed, and the lamps moved on."] } },
      quarter: { heading: "A quarter of tents", text: "The newcomers live in tents against the wall. Some have opened stalls. Others sleep four to a mat, and the old quarters are losing patience.", choices: { build: ["Build them a quarter", "A new quarter rose against the wall of {capital}."], levy: ["Offer them the uniform", "The strongest of the newcomers took the uniform."], leave: ["Let the city sort it out", "The tents remained, and so did the quarrels."] } },
      generation: { heading: "Born in {capital}", text: "Their children speak like {capital} and have never seen {kingdom}. Their elders ask what they are now: guests, or people of Nephar.", choices: { seat: ["Give them a seat in the assembly", "The newcomers took their seat among the people of Nephar."], home: ["Help those who wish to return", "Some went home to {kingdom}, with cobalt for the journey."], tax: ["Tax them as foreigners", "The newcomers paid the foreigners' tax, and did not forget it."] } },
    },
  },
  whisperingCourt: {
    title: "The court whispers",
    stages: {
      petition: { heading: "A polite petition", text: "House {house} presents a petition signed by many. The tone is perfect. The list of names is the threat.", choices: { receive: ["Receive them with honour", "The petition of House {house} was heard to the end."], refuse: ["Send it back", "The petition was returned without a word."], purchase: ["Buy the first signature", "House {house} withdrew its name, for a price."] } },
      ballot: { heading: "The vote", text: "The council has voted without being asked to. It wants to be consulted before any new tax. House {house} counted the votes twice, slowly.", choices: { concede: ["Accept the vote", "The council won the right to be consulted."], dissolve: ["Dissolve the council", "The council was dissolved, and its doors nailed shut."], arbitrate: ["Offer to arbitrate", "The throne found words that everyone could sign.", "The arbitration pleased no one, and satisfied the gossips."] } },
      aftermath: { heading: "Empty benches", text: "The benches are empty and the corridors are full. House {house} has stopped coming to court. {person} is said to be packing, or writing.", choices: { amnesty: ["Offer an amnesty", "House {house} came back to court, and brought its friends."], confiscate: ["Confiscate their estates", "The estates of House {house} went to the crown."], spies: ["Listen at their doors", "The throne learned to listen at doors."] } },
    },
  },
  veterans: {
    title: "The soldiers come home",
    stages: {
      homecoming: { heading: "Boots in the square", text: "The veterans fill the great square. They have scars, songs and no pay since the last season. They are patient, for now.", choices: { promise: ["Promise them land", "The veterans were promised land, in front of witnesses."], pay: ["Pay everything at once", "Every veteran was paid in full on the same day."], thanks: ["Offer the thanks of the realm", "The veterans received a fine speech."] } },
      camp: { heading: "The camp outside the walls", text: "The veterans have built a camp in good order, with streets and a watch. Shopkeepers are nervous. {land} has empty fields.", choices: { settle: ["Settle them in {land}", "The veterans settled in {land} and kept their swords above the door."], watchmen: ["Make them city watchmen", "The veterans now keep order in the streets, their own way."], disband: ["Order them to disperse", "The camp was taken down. Each veteran went home alone."] } },
    },
  },
  workshopStrike: {
    title: "The silent workshops",
    stages: {
      gathering: { heading: "Tools on the ground", text: "This morning the workshops of {capital} were silent. The workers sit in front of them with their tools on the ground. {person} advises you to answer before the market opens.", choices: { wages: ["Raise the wages", "The crown raised the wages, and the hammers started again."], dues: ["Lower the workshop dues", "The owners paid less, and promised to pass it on."], suppress: ["Clear the workshops", "Soldiers picked up the tools, and the workers went home angry."] } },
      table: { heading: "Around one table", text: "Workers and owners sit at the same table for the first time. The workers want a guild. The owners want contracts. Both look at the empty chair, which is yours.", choices: { guild: ["Recognize their guild", "The workers of {capital} founded a guild, under the crown's oath."], arbiter: ["Arbitrate in person", "The throne settled the quarrel, and both sides called it fair.", "The throne tried to settle the quarrel, and united both sides against it."], contracts: ["Side with the owners", "The owners wrote the contracts, and the workers signed."] } },
      night: { heading: "Broken machines", text: "During the night, someone broke the great press. Nobody saw anything, and forty people say so in the same words.", choices: { leaders: ["Meet their leaders", "The throne met the leaders at dawn, without guards."], arrest: ["Arrest the leaders", "The leaders were arrested, and their names were painted on the walls."], newHands: ["Hire hands from elsewhere", "New workers came to {capital}, and were not greeted."] } },
    },
  },
  distantArmy: {
    title: "An army far from home",
    stages: {
      thinRations: { heading: "Half rations", text: "The army abroad now eats once a day. {person} does not complain, but the letter is written on the back of an old supply list.", choices: { convoy: ["Send a great convoy", "A convoy of grain crossed the border and found the army."], forage: ["Let them live off the land", "The army fed itself, and the villages remember how."], endure: ["Tell them to hold on", "The army was asked to hold on."] } },
      defiance: { heading: "The third drum", text: "The drums sounded three times before the soldiers formed ranks. {person} asks for orders, and hopes that they are the right ones.", choices: { pay: ["Send their pay at once", "The pay arrived, and the drums needed to sound only once."], example: ["Punish the instigators", "Order returned to the ranks, and silence with it."], speech: ["Write to the soldiers yourself", "The letter of the throne was read aloud, twice, at their request.", "The letter of the throne was read aloud, and someone laughed."] } },
      homeward: { heading: "Lessons of the road", text: "The worst is over. {person} brings home a list of everything that was missing. It is a long list, and the season of feasts is near.", choices: { stores: ["Build roadside stores", "Stores were built along the army roads."], songs: ["Celebrate their endurance", "The hungry march became a song."], accounts: ["Look for those who profited", "The suppliers repaid what they could, and the officers were questioned too."] } },
    },
  },
  thinHarvest: {
    title: "The empty vats",
    stages: {
      emptyVats: { heading: "A cold furnace", text: "A Summat plant is short of supplies and its vats stand empty. House {house} claims to know where more can be found. {person} would rather know why it ran out.", choices: { purchase: ["Buy supplies at any price", "The crown bought crystals at a high price, and the vats filled."], study: ["Study the recipe", "Scholars were locked in with the vats, and came out with ideas."], furlough: ["Send the workers home", "The plant was closed for a time, and its workers sent home."] } },
      reserves: { heading: "Never again", text: "The vats are working again, but everyone remembers. House {house} offers a private contract. Your officials would prefer crown stores. The farmers only speak of water.", choices: { crownStock: ["Create crown stores", "The crown now counts its own Summ and crystals."], houseContract: ["Sign with House {house}", "House {house} supplies the plants, and holds the key."], fieldsFirst: ["Dig canals for the fields", "Canals were dug for the fields, and the harvest followed."] } },
    },
  },
  closedDepots: {
    title: "The closed depots",
    stages: {
      embassy: { heading: "They need it", text: "Three envoys of {kingdom} have come instead of one. Their country has grown used to Summat, and your depots are closed to them. They try not to say it.", choices: { ease: ["Make an exception", "Some crates left for {kingdom}, and were met with music."], price: ["Sell it at a high price", "{kingdom} paid the price, and wrote it down."], firm: ["Hold firm", "The depots stayed closed to {kingdom}."] } },
      answer: { heading: "The answer of {kingdom}", text: "{kingdom} no longer asks. Its merchants look for Summat elsewhere, its ministers for a way to make you pay. A last letter leaves the door half open.", choices: { envoys: ["Go through the door", "Envoys travelled to {kingdom}, and the two courts found a quiet way to talk."], smugglers: ["Shut down the smugglers", "The night roads to {kingdom} were closed."], leverage: ["Name your conditions", "{kingdom} accepted the conditions of Nephar.", "{kingdom} refused the conditions of Nephar, and tore them up in public."] } },
    },
  },
};

const legacies: Readonly<Record<LegacyId, { name: string; text: string }>> = {
  crystalGuild: { name: "Crystal ring", text: "A few merchants hold the crystal trade. The crown gets its share, and the people pay for it." },
  cleanLedgers: { name: "Clean ledgers", text: "The accounts are honest, and little is lost." },
  openRoads: { name: "New trade roads", text: "Merchants have found new roads, and thank you for them." },
  tariffWall: { name: "Tariff war", text: "Duties weigh on every caravan." },
  greatEngine: { name: "Great engine", text: "The forges work without rest. The priests disapprove." },
  greenCanals: { name: "Green canals", text: "New canals water the fields." },
  newQuarter: { name: "New quarter", text: "A welcoming city attracts new families each season." },
  closedGates: { name: "Closed gates", text: "The city feels safe. The roads say that it is hard." },
  dividedHouse: { name: "Divided house", text: "The dynasty does not speak with one voice, and plotters hear it." },
  ironWill: { name: "Rule of iron", text: "Order reigns. The army approves, the people endure." },
  summatStain: { name: "Summat scandal", text: "Foreign customs officers look twice at your crates." },
  burntHall: { name: "Burnt hall of learning", text: "The hall must be rebuilt, and confidence with it." },
  watchedCourt: { name: "Watched court", text: "Plots grow slowly under so many eyes. The nobles dislike it." },
  debtOfHonour: { name: "Debt of honour", text: "A great house owes you, and shows it a little too much." },
  settledLine: { name: "Settled succession", text: "Everyone knows who comes next." },
  charterOfVoices: { name: "Charter of voices", text: "The houses and the people are heard. The throne decides less alone." },
  namedRival: { name: "Declared rivalry", text: "A foreign court remembers the insult, season after season." },
  honouredRival: { name: "Honoured rival", text: "A foreign court remembers your courtesy." },
  quietChannel: { name: "Quiet channel", text: "Two courts write to each other without ceremony." },
  doubleAgent: { name: "Double agent", text: "A foreign court pays a copyist who works for you." },
  foreignShadow: { name: "Foreign shadow", text: "Someone abroad still knows too much about your house." },
  frontierOath: { name: "Frontier oath", text: "The province keeps its word, because you kept yours." },
  frontierWound: { name: "Frontier wound", text: "The province has not forgotten. It will take little to wake it." },
  openedArchives: { name: "Opened archives", text: "Knowledge circulates freely, to the regret of the temples." },
  veteransSettled: { name: "Settled veterans", text: "Old soldiers watch over their new fields." },
  forgottenVeterans: { name: "Forgotten veterans", text: "The army has seen how the realm thanks its soldiers." },
  guildOath: { name: "Workers' guild", text: "The workers have a voice, and the merchants have to listen." },
  brokenTools: { name: "Broken tools", text: "The workshops are running. Nobody sings in them." },
  hungryCourt: { name: "Hunger", text: "The granaries of this realm are nearly empty." },
  goldenSeason: { name: "Golden season", text: "This realm is calm, rich and proud of it." },
  courtScandal: { name: "Court scandal", text: "The court of this realm is tearing itself apart." },
  learnedCourt: { name: "Learned court", text: "The scholars of this realm are ahead of the others." },
  restlessLands: { name: "Restless provinces", text: "The distant provinces of this realm are stirring." },
};

const courts: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  hungryCourt: { bought: "Hunger threatens {kingdom}. Its ruler spends the treasury on grain.", endured: "Hunger spreads in {kingdom}, whose treasury cannot pay for grain." },
  courtScandal: { forgave: "A scandal shakes the court of {kingdom}. Its ruler has chosen to forgive.", purged: "A scandal shakes the court of {kingdom}. Its ruler has made heads roll." },
  restlessLands: { conceded: "A province of {kingdom} was close to revolt. Its ruler gave way.", crushed: "A province of {kingdom} was close to revolt. Its ruler sent soldiers." },
  learnedCourt: { taught: "The scholars of {kingdom} are now the envy of their neighbours." },
  goldenSeason: { feasted: "{kingdom} celebrates a golden season." },
};

const english = {
  tales, legacies, courts,
  categories: { economic: "Economy", population: "People", political: "Politics", dynastic: "Dynasty", diplomatic: "Diplomacy", military: "Military", scientific: "Science", summat: "Summat" } as Readonly<Record<StoryCategory, string>>,
  someone: "your envoy", stage: (count: number) => (count === 1 ? "A story begins" : `Part ${count} of the story`), earlier: "Earlier", facts: "The situation", now: "At once", later: "In the long run", choices: "Your answer", postpone: "Decide later",
  leaves: (name: string, weeks: string) => `Leaves a mark for ${weeks}: ${name}`, continues: "This story is not over", ends: "This closes the story",
  chance: (percent: number, attribute: string) => `${percent}% chance, with your ${attribute}`, win: "If it works", lose: "If it fails",
  effects: { house: (value: string, name: string) => `${value} attitude of House ${name}`, insight: (value: string) => `${value} insight for your scholars`, suspicion: (value: string, name: string) => `${value} suspicion in ${name}`, supply: (value: string) => `${value} supplies for your armies` },
  context: {
    crystals: (amount: string) => `Crystals in store: ${amount}`, house: (name: string, attitude: string) => `House ${name} is ${attitude}`, relation: (name: string, value: string) => `Relation with ${name}: ${value}`, land: (name: string, stability: string, integration: string) => `${name}: stability ${stability}, integration ${integration}`,
    satisfaction: (value: string) => `Satisfaction in the capital: ${value} out of 100`, supply: (value: string) => `Lowest supplies of an army abroad: ${value} out of 100`, legitimacy: (value: string) => `Legitimacy of the ruler: ${value} out of 100`, suspicion: (name: string, value: string) => `Suspicion in ${name}: ${value} out of 100`, person: (name: string) => `Person concerned: ${name}`,
  },
  attitudes: { warm: "loyal", calm: "neutral", cold: "distant", hostile: "hostile" },
  notes: { faded: (title: string) => `${title}: the people of this story are gone, and it ends without an answer.` },
  marks: { title: "Lasting marks", none: "No past decision weighs on the empire today.", until: (weeks: string) => `${weeks} left`, season: "Each season" },
};
export const storyTexts = live(english, storyTextsFr);
export type StoryTexts = Full<typeof english>;
