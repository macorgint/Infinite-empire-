import { CAPITAL_NAME } from "@/core/world/capital";
import { technologyTextsFr } from "./fr/technologyTexts";
import { live, type Full } from "./language";
import type { AdvancedGood, Funding, MilitaryPower, TechBranch, TechId, TransportId } from "@/core/types";
import type { ScienceFactorId, TechStatus } from "@/core/research";

interface TechText { name: string; text: string; story: string }
const tech = (name: string, text: string, story: string): TechText => ({ name, text, story });

const technologies: Record<TechId, TechText> = {
  solarCollection: tech("Sunwell Collectors", "Mirrored basins that gather sunlight and pour it into one point.", "Temple astronomers first used such basins to light the dawn rites. Engineers asked what else the light could do."),
  crystalCells: tech("Lattice Cells", "Dense energy cells grown inside a flawless crystal lattice.", "A cutter noticed that some offcuts stayed warm for a month. The guild kept the secret for eleven years."),
  atmosphericEnergy: tech("Storm Combs", "Tall combs of metal that draw charge and moisture from dry storms.", "The first comb was a flagpole struck forty times in one night. It is still standing."),
  powerGrid: tech("The Shared Current", "Buried conductors let every district draw from the same power.", "The palace was joined last, by order of the engineers, to prove that the current favoured nobody."),
  crystalConversion: tech("Crystalline Conversion", "Resonant crystals turn heat, light and motion into one another.", "Singers were hired to tune the first converters. Three of them became professors."),
  experimentalReactors: tech("The Contained Dawn", "Experimental reactors that hold a small, lasting sunrise.", "The trial chamber lies nine days from any city. Its keepers celebrate each uneventful year."),

  ceramicAlloys: tech("Kiln-Bound Alloys", "Metals fired with ceramic until they no longer fear heat or sand.", "Potters and smiths had not shared a street for centuries. This alloy forced them to share a kiln."),
  mineralProcessing: tech("Whispering Mills", "Mills that sort ore by the sound it makes when struck.", "Blind sorters outperformed every instrument for two generations. The mills learned from them."),
  adaptiveMaterials: tech("Patient Stone", "Building stone that settles, swells and closes its own joints.", "Masons call it patient because it corrects their mistakes without complaint."),
  crystalFabrication: tech("Grown Crystal", "Crystals grown to a chosen form, grain by grain.", "The first commissioned crystal was a cup for a child of the royal house. It took a season."),
  selfRepair: tech("Mending Walls", "Structures carry the means to repair small wounds.", "After the great storm of the founding years, one wall was found better than before."),
  livingForges: tech("Living Forges", "Forges that adjust each piece while it is still being made.", "No two objects from a living forge are identical, and none has ever been returned."),

  autonomousCargo: tech("Trail Minders", "Cargo sleds that follow a road and one another without a driver.", "Caravan guides trained the first minders by walking ahead of them for a year."),
  desertRail: tech("Sandline Rail", "Raised rails that keep heavy loads above the moving dunes.", "Surveyors laid the line where old caravans had turned, never where the maps said straight."),
  hoverTransport: tech("Skimmer Barges", "Broad barges that ride a cushion of air above open sand.", "River families, who had lost their river long ago, proved to be the best pilots."),
  magneticTransit: tech("Lodestone Transit", "Carriages held and driven by fields along a smooth channel.", "At full speed passengers hear nothing. Many ask to be let off, thinking it has stopped."),
  atmosphericFlight: tech("High Kites", "Experimental craft that fly above the storms.", "The first pilots returned with frost on their coats and could not explain it to their families."),

  precisionIrrigation: tech("Counted Water", "Each root receives a measured share, at a chosen hour.", "Estate keepers used to pour by song. The same verses now set the valves."),
  waterHarvesting: tech("Dew Towers", "Tall nets and cold stone that draw water from night air.", "Nomads had always slept beside certain rocks. Nobody had asked them why."),
  climateFarming: tech("Glass Gardens", "Fields under glass, with their own seasons.", "The first harvest under glass was delivered during a sandstorm. The market did not believe it."),
  desalination: tech("Salt Gates", "Membranes that let water pass and turn salt away.", "The salt is not wasted. It pays for the gates."),
  aquiferCare: tech("Stewardship of the Deep", "Deep water is measured, refilled and never taken blindly.", `A royal oath now protects the aquifer under ${CAPITAL_NAME}. Engineers swear it before masons.`),
  desertRestoration: tech("The Returning Green", "Whole valleys learn to hold soil and shade again.", "The last page of the plan is dated two centuries ahead. It was signed by children."),

  protectiveArmour: tech("Layered Plate", "Light armour of alternating plates that spreads every blow.", "Modelled on the shell of a dune beetle that had survived a cart wheel."),
  reconDrones: tech("Watchful Sentinels", "Small autonomous machines that scout, warn and harass.", "They are painted by the children of the garrison. No two carry the same eyes."),
  siegeEngineering: tech("The Measured Siege", "Walls are studied before they are struck.", "Its author won three sieges without a breach, by sending the defenders an accurate drawing of their own wall."),
  energyShields: tech("Veil Generators", "A field that slows whatever crosses it too quickly.", "Sand stops at the veil and slides down. On windy days the generators disappear behind small dunes."),
  energyWeapons: tech("Sunlances", "Experimental weapons that throw focused heat along a straight line.", "The tests lit the horizon for a week. Neighbouring courts asked politely what was being celebrated."),
  strategicDefence: tech("The Long Rampart", "Shields, sentinels and garrisons act as one defence.", "It is called a rampart although nobody can point to it."),

  diagnostics: tech("The Listening Hand", "Instruments that find an illness before the patient does.", "Healers objected until the instrument diagnosed one of them."),
  regeneration: tech("Renewal Baths", "Living solutions that close wounds and restore tissue.", "The recipe began as a remedy for cracked hands among the salt workers."),
  adaptation: tech("Bodies of the Desert", "Care and training that help people live where they should not.", "Volunteers spent a year in the deep dunes. Half of them asked to stay."),
  genetics: tech("The Inherited Page", "The hereditary script is read, and a few errors are corrected.", "A council of priests and healers decides which lines may be touched. Its debates are public."),
  syntheticOrgans: tech("Second Hearts", "Organs grown for one person and nobody else.", "The first recipient outlived the hospital that treated them."),

  predictiveAdministration: tech("The Foresight Ledgers", "Ledgers that warn of a shortage before it is felt.", "A clerk was accused of sorcery for ordering grain two months early. She was made minister."),
  scientificSimulation: tech("Worlds in Sand", "Experiments run a thousand times before anything is built.", "Early models were traced in real sand, and swept away each night to begin again."),
  imperialNetworks: tech("The Royal Threads", `Every province speaks with ${CAPITAL_NAME} in the same hour.`, "The first message sent was a complaint about the weather. The reply took one breath."),
  autonomousIndustry: tech("Unwatched Workshops", "Workshops that plan, supply and correct themselves.", "Someone still visits every evening. The machines work slightly better when greeted."),
  strategicIntelligence: tech("The Quiet Reading", "Scattered signs are gathered into one clear picture of a rival.", "Its readers are forbidden to write opinions. They list facts in an order that needs no opinion."),
  councilOfVoices: tech("The Council of Voices", "Nine reasoning engines advise the throne, and must disagree.", "A unanimous council is dismissed for the day. The law was proposed by the engines."),

  materialAnalysis: tech("Reading of Ancient Matter", "The composition of old objects tells where and how they were made.", "A cracked bowl in the royal kitchen proved to be older than the kingdom."),
  ancientEngineering: tech("The First Builders' Rule", "The proportions of the Halls Beneath are understood and used again.", "Every ancient door is exactly one hand too wide. The scholars finally know why."),
  forgottenInfrastructure: tech("Roads Remembered", "The old paved ways are found, cleared and joined to ours.", "In many places the modern road already ran beside the ancient one, a few steps to the left."),
  preDynasticArchives: tech("The Patient Library", "The sciences of the sealed archive enter the schools.", "Its first chapter warns the reader to rest. Scholars now obey it."),
  lostEnergy: tech("Warmth of the Deep", `The principle of the Warm Engine is reproduced in ${CAPITAL_NAME}.`, "The copy hums one tone lower than the original. The difference is still being studied."),

  climateBuildings: tech("Breathing Houses", "Buildings that cool themselves with shade, height and moving air.", "The poorest quarter had always built this way. The architects took notes there."),
  monumentalEngineering: tech("Weightless Stone", "Hidden frames let stone rise higher than stone should.", "The first arch was left unsupported for a year before anyone was allowed to walk under it."),
  urbanNetworks: tech("The Woven City", "Water, light, waste and movement are planned as one fabric.", "The city map was redrawn by a weaver, who saw the knots before the engineers did."),
  selfSustainingCity: tech("The Closed Circle", "A city that feeds, waters and renews itself.", `For one symbolic day each year, the gates of ${CAPITAL_NAME} are shut and nothing is missed.`),

  orbitalObservation: tech("Eyes Above the Haze", "Instruments lifted above the dust watch the ground and the stars.", `The first image showed ${CAPITAL_NAME} as a small bright ring. It hangs in every school.`),
  longRangeExploration: tech("The Far Kit", "Shelters, stills and guides made for a year away from any road.", "Everything in the kit has two uses, except the bell."),
  deepSpaceSignals: tech("The Long Voice", "Signals cross the planet, and the dark beyond it.", "Something answered once. It was our own voice, returned after four years from an unknown direction."),
  orbitalInfrastructure: tech("The High Harbour", "A first permanent platform above the world.", "Its lamps can be seen from every kingdom. Diplomats call it the most expensive letter ever sent."),
  focusedLight: tech("Focused Light", "Lenses that carry a killing beam across a valley.", "The first lens lit a cooking fire two dunes away. Nobody had asked it to."),
  pulseSystems: tech("Pulse Systems", "Capacitors that release a month of light in one breath.", "The testing ground is now a lake of glass. Children skate on it in winter."),
  resonanceWeapons: tech("Resonance Weapons", "Small flying voices that shake a formation apart.", "A choir master found the note. He asked that his name never be linked to it."),
  mirrorShields: tech("Mirror Shields", "Surfaces that give an attack back to its sender.", "The first soldier to carry one asked for a comb as well."),
  compositePlates: tech("Composite Plates", "Layers of crystal, cloth and metal that share a blow.", "The inventor wore the first set to dinner, every day, for a year."),
  hoverArmour: tech("Hover Armour", "Armoured riders that never touch the sand.", "The dunes keep no tracks of them. Neither do the enemy reports."),
  walkerEngineering: tech("Walker Engineering", "Legs of alloy for ground where wheels give up.", "The first walker refused to climb the palace steps. The engineers called it modest."),
  sentinelPlatforms: tech("Sentinel Platforms", "Moving bastions that carry their own shade and shield.", "A platform was once left on guard by mistake. It held an empty pass for six weeks."),
  adaptiveShells: tech("Adaptive Shells", "Armour that learns from each hit and hardens before the next.", "Old shells are kept in a hall. Their scars are read like letters."),
  modularWeapons: tech("Modular Weapons", "One frame, many tools. A soldier changes role in a minute.", "The parts fit so well that the armouries lost count of what they owned."),
  reinforcedWorks: tech("Reinforced Works", "Deep foundations, blast curtains and the charges that defeat them.", "The same guild builds the walls and the charges. It never says which are better."),
  tacticalPrediction: tech("Tactical Prediction", "Engines that play a battle a thousand times before dawn.", "It lost its first game to a shepherd. The shepherd now advises the general staff."),
  battlefieldCoordination: tech("Battlefield Coordination", "Every company hears the same order at the same instant.", "The silence of the first drill frightened the horses more than any trumpet."),
  droneNetworks: tech("Drone Networks", "A thousand small eyes that agree on what they see.", "They are called home at dusk by a bell that only they can hear."),
  supplyNetworks: tech("Supply Networks", "Depots, tallies and wells placed where an army will need them.", "A clerk redrew the map in meals instead of days. The generals never went back."),
  guidedConvoys: tech("Guided Convoys", "Caravans that follow a beacon and warn each other of danger.", "The beacons sing at night. Travellers use them to find sleep as well as the way."),
  expeditionaryLogistics: tech("Expeditionary Logistics", "Everything an army needs, carried by the army itself.", "The motto of the corps is short: nobody walks back for salt."),
  battlefieldMedicine: tech("Battlefield Medicine", "Tents, thread and calm hands close to the line.", "The first surgeon asked for silence and was given a drummer. It worked."),
  medicalNetworks: tech("Medical Networks", "Healers linked from the front to the great infirmaries.", `A wound seen at noon is discussed in ${CAPITAL_NAME} before evening.`),
  crystalResonance: tech("Crystal Resonance", "Old crystals hold a pattern. Struck gently, they give it back.", "The oldest one repeats a single word. Scholars disagree about its politeness."),
  lostNepharianEngineering: tech("Lost Nepharian Engineering", "Joints without mortar, cranes without rope, as the ancestors made them.", "The plans were on the back of a poem. The poem was better known."),
  precursorTechnology: tech("Precursor Technology", "A complete machine of the first builders, understood at last.", "It had been working all along. It was only waiting to be asked."),

  desertAgriculture: tech("Advanced Desert Agriculture", "Shade, mulch and patience: crops that live on dew.", "A gardener of the old wells was laughed at for watering stones. The stones kept the water."),
  summCultivation: tech("Summ Cultivation Techniques", "How to sow, thin and cut Summ without killing the root.", "The plant closes when it hears metal. The best cutters use bone knives."),
  summYieldOptimization: tech("Summ Yield Optimization", "Covered estates where every leaf gets the light it wants.", "The first estate was built around a single wild plant that refused to move."),
  advancedStorage: tech("Advanced Storage Systems", "Sealed vaults for goods that spoil, glow or disappear.", "The lock has three keys. The third one has never been found, which reassures everybody."),
  crystalSummInteraction: tech("Crystal–Summ Interaction Research", "Why a crystal darkens when Summ is laid beside it.", "The discovery was an accident, a cupboard and a very long holiday."),
  summatProcessing: tech("Improved Summat Processing", "Cleaner batches, and refineries that never cool.", "The master of the works counts to ninety before opening the vessel. Nobody has asked what happens at eighty-nine."),
  industrialRefining: tech("Industrial Refining", "Many vessels, one rhythm.", "Night workers say the hall hums a minor third."),
  qualityControl: tech("Advanced Quality Control", "Every lot tested, sealed and signed.", "A foreign buyer once sent a lot back. It was found to be better than the label."),
  genealogicalArchives: tech("Genealogical Archives", "Who is whose child, proved by seals and not by voices.", "The first archivist found out she was her own cousin's aunt."), monumentalGeometry: tech("Monumental Geometry", "Weights, angles and shadows, worked out before the first stone.", "The first model fell on a table. Nobody was hurt, except the table."),
  provincialCodes: tech("Provincial Codes", "Local customs gathered, compared and made to live together.", "One valley had eleven laws about goats and none about murder."), openScholarship: tech("Open Scholarship", "Knowledge shared between temples, workshops and schools.", "The first public lecture lasted nine hours. Four people stayed."),
  harmonicPlanning: tech("Harmonic Planning", "Cities drawn with wind, water and light as neighbours.", "The planner listened to an empty square for a week, then moved it."), crystalHarmony: tech("Crystal Harmony", "Crystal that answers crystal, across a room or across a realm.", "Two shards sang the same note. The room went very quiet."),
  commercialDistribution: tech("Commercial Distribution Networks", "Depots, seals and timetables that foreign buyers trust.", "The first timetable had a column for sandstorms."),
};

const branches: Record<TechBranch, { name: string; text: string }> = {
  energy: { name: "Energy and Power", text: "Refineries, treasury and crystals." },
  materials: { name: "Materials and Industry", text: "Stone, building costs and processed goods." },
  transport: { name: "Transportation and Logistics", text: "Caravans, provinces and movement." },
  agriculture: { name: "Agriculture and Environment", text: "Food and water in a dry world." },
  military: { name: "Military Engineering", text: "Defence, works and the art of war." },
  arms: { name: "Advanced Weapons", text: "Light, pulse and resonance." },
  armoured: { name: "Armoured Units", text: "Plates, walkers and moving bastions." },
  medicine: { name: "Medicine and Biology", text: "Longer lives and hardier people." },
  computing: { name: "Computing and Reasoning Engines", text: "Administration, research and intelligence." },
  archaeology: { name: "Archaeology and Ancient Technology", text: "What the first builders knew. Needs discoveries." },
  architecture: { name: "Architecture and Cities", text: "Homes, prosperity and monuments." },
  space: { name: "Space and Far Exploration", text: "Sight, expeditions and prestige." },
  heritage: { name: "Heritage of the Ages", text: "Knowledge that only a new age makes possible." },
};

const powers: Record<MilitaryPower, { name: string; text: string }> = {
  forecast: { name: "Battle forecast", text: "Estimates before a battle also show expected losses." },
  fieldHospital: { name: "Field hospitals", text: "Part of the wounded return to the ranks after a battle." },
  supplyDepots: { name: "Supply depots", text: "Armies near your land lose less supply." },
  breachCharges: { name: "Breach charges", text: "Siege engines open walls faster." },
  convoyGuard: { name: "Guarded convoys", text: "Bandits hesitate before attacking your routes." },
  rearguard: { name: "Rearguard", text: "Your armies retreat with fewer losses." },
  quickMuster: { name: "Quick muster", text: "New troops are ready one week sooner." },
};

const goods: Record<AdvancedGood, { name: string; text: string }> = {
  components: { name: "Construction components", text: "Frames, joints and fittings, ready to assemble." },
  alloys: { name: "Kiln-bound alloys", text: "Plates and beams that ignore the heat." },
  energyCells: { name: "Lattice cells", text: "A month of light in the palm of a hand." },
  equipment: { name: "Manufactured equipment", text: "Pumps, tools and instruments." },
  medicines: { name: "Medicines", text: "Renewal salts and sealed remedies." },
  provisions: { name: "Preserved provisions", text: "Dried fruit, grain cakes and oils that travel well." },
  rareMinerals: { name: "Rare minerals", text: "Colours and metals found in very few places." },
  goldwork: { name: "Goldwork", text: `Fine objects from the workshops of ${CAPITAL_NAME}.` },
  textiles: { name: "Glass-thread cloth", text: "Cool by day, warm by night, and never cheap." },
  resonators: { name: "Tuned resonators", text: "Precious components that every laboratory wants." },
  armaments: { name: "Armaments", text: "Lances, veils and their parts." },
  reactorParts: { name: "Conversion cores", text: "The heart of a power plant, or of something worse." },
  prototypes: { name: "Experimental materials", text: "Samples that no treaty has described yet." },
  summ: { name: "Summ", text: "A rare desert plant, freshly harvested. A raw crop, useless without crystals." },
  summat: { name: "Summat", text: "A psychoactive drug refined from Summ and crystals. Legal in Nephar, forbidden in many kingdoms." },
  relics: { name: "Ancient relics", text: "Working fragments of the first builders." },
};

const transports: Record<TransportId, { name: string; text: string }> = {
  caravan: { name: "Caravan", text: "Slow, sturdy and cheap." },
  rail: { name: "Sandline rail", text: "Heavy loads along known roads." },
  hover: { name: "Skimmer barges", text: "Fast over open sand." },
  air: { name: "High kites", text: "Very fast, very expensive, hard to stop." },
};

const factors: Record<ScienceFactorId, string> = {
  base: `Scholars of ${CAPITAL_NAME}`, team: "Your research team", ruler: "The ruler's learning", scholar: "The Royal Scholar", infrastructure: "Observatory and techniques", funding: "Funding",
  specialization: "Experience in this branch", insight: "Insight from discoveries", arrears: "Unpaid wages",
};
const statuses: Record<TechStatus, string> = { done: "Known", active: "In progress", available: "Available", locked: "Locked" };
const funding: Record<Funding, { name: string; text: string }> = {
  lean: { name: "Lean", text: "Costs nothing. Research is 40% slower." },
  steady: { name: "Steady", text: "18 cobalt each week. Normal pace." },
  generous: { name: "Generous", text: "60 cobalt and 0.6 crystals each week. Research is 35% faster." },
};

const englishTechnologyTexts = {
  technologies, branches, powers, goods, transports, factors, statuses, funding,
  tabs: { tree: "Technology tree", research: "Research", known: "Known techniques" },
  sections: "Technology sections",
  intro: "Twelve traditions of science. No branch is required, and each one leads the empire somewhere else.",
  hint: "Drag to move. Choose a technique to see what it opens. The turquoise lines are paths you have already travelled.",
  allBranches: "All branches", showBranch: "Show",
  ages: { 1: "Foundations", 2: "Craft", 3: "Mastery", 4: "Frontier", 5: "Wonder" },
  current: "Current research", none: "No research is under way.", choose: "Choose a technique in the tree to begin.",
  left: (days: number) => (days === 1 ? "1 day left" : `About ${days} days left`),
  takes: (days: number) => `About ${days} days at the current pace`,
  points: (now: string, cost: string) => `${now} of ${cost} points`,
  cost: (points: number) => `${points} points`, least: (days: number) => `at least ${days} days`,
  daily: (rate: string) => `${rate} points a day`, pace: "Research pace", why: "What sets this pace?",
  requires: "Needs", unlocks: "Opens", effects: "Lasting effects", story: "History", leadsTo: "Leads to",
  mystery: (name: string) => `Study of an ancient mystery: ${name}`, mysteryUnknown: "Study of an ancient mystery not yet heard of. Explore the world.",
  start: "Begin research", resume: "Resume research", queue: "Add to the queue", queuePath: (count: number) => `Plan the way there (${count} techniques)`, unqueue: "Remove from the queue",
  queueTitle: "Next in line", queueEmpty: "Nothing planned. Add techniques from the tree so that research never stops.",
  team: "Research team", teamSlots: (used: number, max: number) => `${used} of ${max} places. Each observatory level adds one.`, assign: "Assign", dismiss: "Release", teamEmpty: "Nobody is assigned.", candidates: "Free scholars",
  scholarship: (points: number) => `Scholarship ${points}`,
  insight: "Insight", insightText: (amount: string) => `${amount} insight in reserve. It speeds up research by 25% while it lasts.`, noInsight: "No insight in reserve. Expeditions and mysteries bring some back.",
  fundingTitle: "Funding",
  knownCount: (count: number, all: number) => `${count} of ${all} techniques`,
  learnedOn: (day: number) => `Day ${day}`, nothingKnown: "No technique has been completed yet.",
  ours: "Your empire", leaders: "Learning of the known world", leaderNote: "Estimates from envoys and merchants.",
  unlock: {
    building: (name: string) => `New building: ${name}`, level: (name: string) => `${name}: one more level`, unit: (name: string) => `New troops: ${name}`,
    power: (name: string) => `New military ability: ${name}`,
    good: (name: string) => `New goods: ${name}`, transport: (name: string) => `New transport: ${name}`, work: (name: string) => `City work: ${name}`,
  },
  refusals: {
    age: (name: string) => `This knowledge belongs to ${name}. The realm must reach that age first.`,
    known: "This technique is already known.", techs: (names: string) => `First learn ${names}.`, mystery: (name: string) => `First study ${name} on site.`,
    teamFull: "The research team is complete. Raise the Observatory to welcome more scholars.", unfound: "The mystery behind this technique has not been found yet. Explore the world.",
    teamBusy: "This person already has other duties.",
  },
  notes: {
    done: (name: string, opens: string) => `Scholars complete ${name}.${opens ? ` ${opens}.` : ""}`,
    idle: "The laboratories have finished their work and await a new project.", branch: (name: string) => `Everything known about ${name} has been mastered.`,
  },
};
export const technologyTexts = live(englishTechnologyTexts, technologyTextsFr);
export type TechnologyTexts = Full<typeof englishTechnologyTexts>;
