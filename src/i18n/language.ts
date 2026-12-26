/*
 * Langue de l'interface. Elle vit hors de la partie : en changer ne touche ni la campagne ni sa sauvegarde.
 * Les textes sont lus au moment de l'affichage ; un texte français absent laisse voir l'anglais.
 */

export type Language = "en" | "fr";
export const LANGUAGES: readonly { id: Language; name: string }[] = [{ id: "en", name: "English" }, { id: "fr", name: "Français" }];
export const LOCALES: Readonly<Record<Language, string>> = { en: "en-US", fr: "fr-FR" };
const KEY = "infinite-empire.language";

let active: Language = "en";
const listeners = new Set<() => void>();

export const isLanguage = (value: unknown): value is Language => value === "en" || value === "fr";
export const languageNow = (): Language => active;
export const localeNow = (): string => LOCALES[active];
export function subscribeLanguage(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
/** Change la langue et s'en souvient. Un navigateur qui refuse d'écrire la garde le temps de la visite. */
export function setLanguage(language: Language): void {
  if (language === active) return;
  active = language;
  try { window.localStorage.setItem(KEY, language); } catch { /* navigation privée ou mémoire pleine */ }
  for (const listener of listeners) listener();
}
/** Relit le choix du joueur ; l'anglais vaut tant qu'il n'a rien choisi. */
export function recallLanguage(): void {
  try {
    const saved = window.localStorage.getItem(KEY);
    if (isLanguage(saved)) setLanguage(saved);
  } catch { /* mémoire du navigateur fermée */ }
}

/* ---------- Des textes vivants ---------- */

/** Traduction d'un ensemble de textes : tout y est facultatif, l'anglais comble les trous. */
export type Translation<T> = T extends (...args: infer A) => string ? (...args: A) => string : T extends (...args: never[]) => unknown ? T : T extends readonly unknown[] ? T : T extends object ? { readonly [Key in keyof T]?: Translation<T[Key]> } : T;

/** Traduction complète : le compilateur refuse un fichier français où il manque un texte. */
export type Full<T> = T extends (...args: infer A) => string ? (...args: A) => string : T extends (...args: never[]) => unknown ? T : T extends readonly unknown[] ? T : T extends object ? { readonly [Key in keyof T]: Full<T[Key]> } : T extends string ? string : T;

/** Le français élide « de » et « que » devant une voyelle, que le nom vienne du jeu ou du texte. */
export const elide = (text: string): string => text.replace(/(^|[^\p{L}'])([Dd]|[Qq]u|[Jj]usqu)e (?=[aeiouàâäéèêëîïôöûüœAEIOUÀÂÄÉÈÊËÎÏÔÖÛÜŒ])/gu, "$1$2'");
/** Accorde une phrase assemblée par un composant ; l'anglais passe tel quel. */
export const agreed = (text: string): string => (active === "fr" ? elide(text) : text);
type Teller = (...args: unknown[]) => unknown;
const tellers = new WeakMap<Teller, Teller>();
/** Une phrase à trous s'accorde une fois remplie. La même fonction donne toujours la même version accordée. */
function agree(tell: Teller): Teller {
  let agreed = tellers.get(tell);
  if (!agreed) {
    agreed = (...args) => { const said = tell(...args); return typeof said === "string" ? elide(said) : said; };
    tellers.set(tell, agreed);
  }
  return agreed;
}

const alive = new WeakSet<object>();
const isGroup = (value: unknown): value is object => typeof value === "object" && value !== null && !Array.isArray(value);

/** Rend un dictionnaire sensible à la langue active. Les groupes imbriqués le restent, même gardés dans une constante. */
export function live<T extends object>(english: T, french: Translation<NoInfer<T>> | undefined): T {
  if (alive.has(english)) return english;
  const groups = new Map<PropertyKey, object>();
  const proxy = new Proxy(english, {
    get(target, key, receiver) {
      const own: unknown = Reflect.get(target, key, receiver);
      if (typeof key === "symbol") return own;
      const told: unknown = (french as Record<PropertyKey, unknown> | undefined)?.[key];
      if (isGroup(own)) {
        let group = groups.get(key);
        if (!group) { group = live(own, isGroup(told) ? told : undefined); groups.set(key, group); }
        return group;
      }
      if (active !== "fr" || told === undefined) return own;
      return typeof told === "function" ? agree(told as Teller) : told;
    },
  });
  alive.add(proxy);
  return proxy;
}
