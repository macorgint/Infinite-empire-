import { afterEach, describe, expect, it } from "vitest";
import { fresh } from "@/core/realm/fixtures";
import { foreignKingdoms } from "@/core/realm";
import { rulerOf } from "@/core/dynasty/query";
import { tellLineageNote } from "./describeLineage";
import { kingdomName } from "./describeRealm";
import { glossaryTexts, TERM_IDS } from "./glossaryTexts";
import { setLanguage } from "./language";
import { createLexicon, readText } from "./lexicon";
import { technologyTexts } from "./technologyTexts";

afterEach(() => setLanguage("en"));
const [kingdom] = foreignKingdoms(fresh.realm);
const inkOf = (text: string, word: string) => readText(text, createLexicon(fresh)).find((piece) => piece.text === word)?.ink ?? null;

describe("le lexique", () => {
  it("donne à chaque sorte de nom sa couleur", () => {
    const { name } = rulerOf(fresh.dynasty);
    const tech = technologyTexts.technologies[Object.keys(technologyTexts.technologies)[0] as keyof typeof technologyTexts.technologies].name;
    const realm = kingdomName(fresh.realm, kingdom!.id);
    expect(inkOf(`${realm} fears you.`, realm)).toBe("kingdom");
    expect(inkOf(`A letter for ${kingdom!.name}.`, kingdom!.name)).toBe("kingdom");
    expect(inkOf(`${name} smiles.`, name)).toBe("person");
    expect(inkOf(`Study ${tech} first.`, tech)).toBe("tech");
    expect(inkOf(`Costs 120 food today.`, "120 food")).toBe("resource");
    expect(inkOf(`Memses is calm.`, "Memses")).toBe("place");
    expect(inkOf(`A famine begins.`, "famine")).toBe("threat");
  });

  it("laisse les mots ordinaires, et ne coupe jamais un mot plus long", () => {
    expect(readText("The food is good and the water is clear.", createLexicon(fresh))).toEqual([{ text: "The food is good and the water is clear.", ink: null, term: null }]);
    const longer = `${rulerOf(fresh.dynasty).name}ien`;
    expect(inkOf(`A ${longer} vase.`, rulerOf(fresh.dynasty).name)).toBeNull();
  });

  it("ne prend pas un emplacement à bâtir pour un complot", () => {
    const lexicon = createLexicon(fresh);
    for (const text of ["Crown plots 9 of 10", "A free plot", "Lists the cost, the time, the plot and the people."]) expect(readText(text, lexicon)).toMatchObject([{ ink: null, term: null }]);
    expect(inkOf("A plot in House Sun grows.", "plot")).toBe("threat");
  });

  it("rend le texte entier et n'explique un terme qu'une fois", () => {
    const text = "Legitimacy matters: low legitimacy opens the way to a succession crisis, and a vassal may leave.";
    const pieces = readText(text, createLexicon(fresh));
    expect(pieces.map((piece) => piece.text).join("")).toBe(text);
    expect(pieces.flatMap(({ term }) => term ?? [])).toEqual(["legitimacy", "successionCrisis", "vassal"]);
  });

  it("garde le même lexique tant qu'aucun nom ne change, et le refait dans l'autre langue", () => {
    const lexicon = createLexicon(fresh);
    expect(createLexicon({ ...fresh, day: 40 }, lexicon)).toBe(lexicon);
    setLanguage("fr");
    const french = createLexicon(fresh, lexicon);
    expect(french).not.toBe(lexicon);
    expect(readText("La légitimité baisse, et la famine menace.", french).flatMap(({ term }) => term ?? [])).toEqual(["legitimacy", "famine"]);
  });

  it("explique chaque terme dans les deux langues", () => {
    for (const language of ["en", "fr"] as const) {
      setLanguage(language);
      for (const id of TERM_IDS) {
        const { name, forms, text } = glossaryTexts.terms[id];
        expect(name.length).toBeGreaterThan(2);
        expect(text.length).toBeGreaterThan(30);
        expect(forms.split("|").every((form) => form.trim() === form && form.length > 2)).toBe(true);
      }
    }
  });
});

it("chaque lien de famille a sa phrase dans le registre", () => {
  for (const language of ["en", "fr"] as const) {
    setLanguage(language);
    for (const kind of ["friend", "ally", "rival"]) expect(tellLineageNote({ event: "tie", kind, first: "Haris", second: "Loval" })).toMatch(/Haris.*Loval/);
  }
});
