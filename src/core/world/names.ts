import type { randomFor } from "./seed";

type Random = ReturnType<typeof randomFor>;

/** Racines sonores de la langue népharienne, et une variante plus rude pour les peuples hostiles. */
const TONGUES = {
  nepharian: {
    onsets: ["n", "kh", "s", "t", "r", "m", "z", "d", "sh", "h", "v", "k", "l", "th", "az", "or", "el", "is"],
    vowels: ["a", "e", "i", "o", "u", "a", "e", "ei", "ua"],
    middles: ["r", "l", "n", "m", "sh", "k", "z", "dr", "th", "ph", "v", "rh", "ss", "mb"],
    endings: ["et", "aan", "is", "ur", "een", "oth", "ara", "emis", "une", "ai", "or", "iya", "esh", "uum", "al"],
  },
  outland: {
    onsets: ["g", "k", "dr", "v", "th", "r", "skh", "j", "b", "zh", "ur", "ok"],
    vowels: ["a", "o", "u", "a", "y", "oa"],
    middles: ["rg", "zh", "kk", "dr", "gr", "v", "rr", "lk", "nd"],
    endings: ["ak", "oth", "ur", "agh", "un", "ovar", "esk", "az", "ukh"],
  },
} as const;

export type Tongue = keyof typeof TONGUES;

/** Lieux et dieux réels, puis syllabes malheureuses. */
const FORBIDDEN =
  /amun|isis|osiri|horus|anubi|thoth|ptah|sobek|sekhm|hathor|bastet|rames|khufu|memphi|theb|luxor|karnak|giza|aswan|cairo|nile|egypt|sahara|israel|iran|arrak|dune|anus|semen|rape|nazi|shit|slut|dick|homo|retar|nig|fag|kak|kkk/;

export class NameSmith {
  private readonly used = new Set<string>();

  constructor(
    private readonly random: Random,
    reserved: readonly string[] = [],
  ) {
    reserved.forEach((name) => this.used.add(name.toLowerCase()));
  }

  /** Nom encore jamais donné dans ce monde. */
  create(tongue: Tongue = "nepharian"): string {
    const { onsets, vowels, middles, endings } = TONGUES[tongue];
    for (;;) {
      const { random } = this;
      let name: string = random.pick(onsets) + random.pick(vowels);
      if (random.chance(0.28)) name += random.pick(middles) + random.pick(vowels);
      name += random.pick(middles) + random.pick(endings);
      const readable = name.length >= 5 && name.length <= 10 && !/([a-z])\1\1|[aeiouy]{3}/.test(name);
      if (!readable || FORBIDDEN.test(name) || this.used.has(name)) continue;
      this.used.add(name);
      return name[0]!.toUpperCase() + name.slice(1);
    }
  }
}
