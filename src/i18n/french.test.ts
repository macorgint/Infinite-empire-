import { afterEach, describe, expect, it, vi } from "vitest";
import { peopleTexts } from "./peopleTexts";
import { diagnosisTexts } from "./diagnosisTexts";
import { worldTexts } from "./worldTexts";
import { glossaryTexts } from "./glossaryTexts";
import { formatNumber, t } from ".";
import { ageTexts } from "./ageTexts";
import { lineageTexts } from "./lineageTexts";
import { aimTexts } from "./aimTexts";
import { annalTexts } from "./annalTexts";
import { cityViewTexts } from "./cityViewTexts";
import { counselTexts } from "./counselTexts";
import { courtTexts } from "./courtTexts";
import { covertTexts } from "./covertTexts";
import { decisionTexts } from "./decisionTexts";
import { difficultyTexts } from "./difficultyTexts";
import { grandTexts } from "./grandTexts";
import { intelligenceTexts } from "./intelligenceTexts";
import { elide, languageNow, live, recallLanguage, setLanguage, subscribeLanguage } from "./language";
import { mentorTexts } from "./mentorTexts";
import { settingsTexts } from "./settingsTexts";
import { stageTexts } from "./stageTexts";
import { statecraftTexts } from "./statecraftTexts";
import { storyTexts } from "./storyTexts";
import { summatTexts } from "./summatTexts";
import { workforceTexts } from "./workforceTexts";

const BOOKS = { t, ageTexts, lineageTexts, aimTexts, annalTexts, counselTexts, difficultyTexts, storyTexts, cityViewTexts, courtTexts, covertTexts, decisionTexts, grandTexts, intelligenceTexts, mentorTexts, settingsTexts, stageTexts, statecraftTexts, summatTexts, workforceTexts, peopleTexts, diagnosisTexts, worldTexts, glossaryTexts };

/** Toutes les phrases d'un livre, avec leur chemin. */
function phrases(book: object, path: string, found = new Map<string, string>()): Map<string, string> {
  for (const key of Object.keys(book)) {
    const value: unknown = (book as Record<string, unknown>)[key];
    if (typeof value === "string") found.set(`${path}.${key}`, value);
    else if (typeof value === "object" && value !== null) phrases(value, `${path}.${key}`, found);
  }
  return found;
}
const readAll = (): Map<string, string> => new Map(Object.entries(BOOKS).flatMap(([name, book]) => [...phrases(book, name)]));
const inFrench = <T>(read: () => T): T => { setLanguage("fr"); const told = read(); setLanguage("en"); return told; };

afterEach(() => { setLanguage("en"); vi.unstubAllGlobals(); });

describe("les textes français", () => {
  const english = readAll();
  const french = inFrench(readAll);

  it("couvrent chaque phrase anglaise", () => {
    expect(english.size).toBeGreaterThan(2_500);
    expect([...french.keys()]).toEqual([...english.keys()]);
    // Une phrase de quatre mots ou plus, restée identique, n'a pas été traduite.
    const forgotten = [...english].filter(([path, text]) => french.get(path) === text && text.split(/\s+/).length >= 4);
    expect(forgotten).toEqual([]);
  });

  it.each(["Memses", "Nephar", "Summat", "Akhemar"])("gardent le nom de %s", (name) => {
    const told = new RegExp(`\\b${name}\\b`);
    const lost = [...english].filter(([path, text]) => told.test(text) && !told.test(french.get(path)!)).map(([path, text]) => [path, text, french.get(path)]);
    expect(lost).toEqual([]);
  });

  it("gardent les blancs à remplir des récits", () => {
    const gaps = (text: string) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort();
    const broken = [...english].filter(([path, text]) => gaps(french.get(path)!).some((gap) => !gaps(text).includes(gap)));
    expect(broken).toEqual([]);
  });

  it("emploient les termes attendus", () => {
    const { views } = inFrench(() => ({ views: { city: t.views.capital.title, tree: t.views.technology.title, routes: t.views.trade.title } }));
    expect(views).toEqual({ city: "Gestion de la ville", tree: "Arbre technologique", routes: "Routes commerciales" });
    expect(inFrench(() => counselTexts.title)).toBe("Conseil impérial");
  });

  it("élident devant une voyelle et suivent les nombres français", () => {
    expect(elide("la cour de Azamur, que Isilesh craint")).toBe("la cour d'Azamur, qu'Isilesh craint");
    expect(elide("la ville de Memses")).toBe("la ville de Memses");
    expect(inFrench(() => formatNumber(12_500))).toMatch(/^12\s500$/);
    expect(formatNumber(12_500)).toBe("12,500");
  });
});

describe("la langue", () => {
  it("vaut l'anglais, et l'anglais comble un texte français absent", () => {
    expect(languageNow()).toBe("en");
    const book = live({ known: "Known", missing: "Missing", deep: { missing: "Deep" } }, { known: "Connu" });
    expect(inFrench(() => [book.known, book.missing, book.deep.missing])).toEqual(["Connu", "Missing", "Deep"]);
  });

  it("se garde hors de la partie et revient à la visite suivante", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", { localStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value) } });
    const heard = vi.fn();
    const stop = subscribeLanguage(heard);
    setLanguage("fr");
    expect([...store]).toEqual([["infinite-empire.language", "fr"]]);
    expect(heard).toHaveBeenCalledTimes(1);
    stop();
    // Nouvelle visite : l'interface repart de l'anglais, puis relit le choix.
    setLanguage("en");
    store.set("infinite-empire.language", "fr");
    recallLanguage();
    expect(languageNow()).toBe("fr");
    store.set("infinite-empire.language", "klingon");
    setLanguage("en");
    recallLanguage();
    expect(languageNow()).toBe("en");
  });

  it("survit à un navigateur qui refuse d'écrire", () => {
    vi.stubGlobal("window", { localStorage: { getItem: () => { throw new Error("fermé"); }, setItem: () => { throw new Error("plein"); } } });
    setLanguage("fr");
    expect(languageNow()).toBe("fr");
    expect(() => recallLanguage()).not.toThrow();
  });
});
