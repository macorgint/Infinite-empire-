import { CAPITAL_NAME } from "@/core/world/capital";
import { TECHNOLOGIES } from "@/core/research/technologies";
import type { Campaign } from "@/core/types";
import { kingdomName } from "./describeRealm";
import { glossaryTexts, TERM_IDS, THREAT_TERMS, type TermId } from "./glossaryTexts";
import { languageNow } from "./language";
import { CURRENCY_NAME } from "./names";
import { technologyTexts } from "./technologyTexts";
import { t } from ".";

/*
 * Un seul endroit décide de la couleur d'un nom. Le lexique réunit les noms propres de la partie, les techniques, les
 * ressources chiffrées et les termes du glossaire ; tout texte de l'interface passe par lui et se découpe de la même façon.
 */

export type Ink = "kingdom" | "person" | "house" | "tech" | "resource" | "threat" | "place";
export interface Piece { text: string; ink: Ink | null; term: TermId | null }
export interface Lexicon { signature: string; inks: ReadonlyMap<string, Ink>; terms: ReadonlyMap<string, TermId>; pattern: RegExp }

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** Un nom plus court se confondrait avec un mot. */
const SHORTEST = 3;

function* namesOf(campaign: Campaign): Generator<readonly [string, Ink]> {
  const { realm, dynasty, families, lineage } = campaign;
  // Le premier inscrit garde le nom : un royaume passe avant la ville ou la personne qui le porterait aussi.
  for (const { id, name, ruler, heir, house } of Object.values(realm.kingdoms)) {
    yield [kingdomName(realm, id), "kingdom"];
    yield [name, "kingdom"];
    yield [t.living.family.house(house), "house"];
    if (ruler) yield [ruler.name, "person"];
    if (heir) yield [heir.name, "person"];
  }
  for (const { name } of Object.values(families.houses)) { yield [t.living.family.house(name), "house"]; yield [t.living.family.house(name).toLowerCase().replace(name.toLowerCase(), name), "house"]; }
  yield [t.dynasty.house(dynasty.house), "house"];
  for (const { name } of Object.values(dynasty.characters)) yield [name, "person"];
  for (const { royals, nobles, noble } of Object.values(lineage.courts)) {
    yield [t.living.family.house(noble), "house"];
    for (const { name } of [...royals, ...nobles]) yield [name, "person"];
  }
  yield [CAPITAL_NAME, "place"];
  for (const { name } of campaign.cities.list) yield [name, "place"];
}

/** Ce qui change le lexique : la langue et les noms. Un jour ordinaire garde le même. */
export function createLexicon(campaign: Campaign, last: Lexicon | null = null): Lexicon {
  const inks = new Map<string, Ink>();
  for (const [name, ink] of namesOf(campaign)) if (name.length >= SHORTEST && !inks.has(name)) inks.set(name, ink);
  const signature = `${languageNow()}|${[...inks.keys()].join()}`;
  if (last?.signature === signature) return last;
  for (const { id } of TECHNOLOGIES) { const { name } = technologyTexts.technologies[id]; if (!inks.has(name)) inks.set(name, "tech"); }
  const terms = new Map<string, TermId>();
  for (const id of TERM_IDS) for (const form of glossaryTexts.terms[id].forms.split("|")) { terms.set(form, id); terms.set(capital(form), id); }
  // « Plot » dit aussi un emplacement à bâtir : ces tournures se lisent sans couleur ni explication.
  const homonyms = glossaryTexts.homonyms.split("|").filter(Boolean).flatMap((form) => [form, capital(form)]).map(escaped).join("|");
  const goods = [...Object.values(t.resources).map(({ name }) => name), ...Object.values(t.living.technology.goods).map(({ name }) => name)];
  const words = [...new Set(goods.flatMap((name) => [name, name.toLowerCase()]))].toSorted((a, b) => b.length - a.length).map(escaped).join("|");
  const listed = [...new Set([...inks.keys(), ...terms.keys(), CURRENCY_NAME])].toSorted((a, b) => b.length - a.length).map(escaped).join("|");
  // Une ressource ne se colore qu'avec sa quantité : « 120 food », jamais le mot « food » tout seul.
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(?:${homonyms ? `(?<other>${homonyms})|` : ""}(?<amount>[+−-]?\\d[\\d\\s.,\\u202f\\u00a0]*[kM]?\\s?(?:${words}))|(?<name>${listed}))(?![\\p{L}])`, "gu");
  return { signature, inks, terms, pattern };
}

const plain = (text: string): Piece => ({ text, ink: null, term: null });

/** Découpe un texte en morceaux ordinaires, colorés ou expliqués. Un terme ne s'explique qu'une fois par texte. */
export function readText(text: string, lexicon: Lexicon | null): readonly Piece[] {
  if (!lexicon || text.length < SHORTEST) return [plain(text)];
  const pieces: Piece[] = [];
  const told = new Set<TermId>();
  let end = 0;
  for (const match of text.matchAll(lexicon.pattern)) {
    const [found] = match;
    if (match.groups!.other) continue;
    const term = lexicon.terms.get(found) ?? null;
    const ink = match.groups!.amount ? "resource" : lexicon.inks.get(found) ?? (found === CURRENCY_NAME || term === "summat" || term === "summ" ? "resource" : term && THREAT_TERMS.has(term) ? "threat" : null);
    const isNew = term !== null && !lexicon.inks.has(found) && !told.has(term);
    if (isNew) told.add(term);
    if (ink === null && !isNew) continue;
    if (match.index > end) pieces.push(plain(text.slice(end, match.index)));
    pieces.push({ text: found, ink, term: isNew ? term : null });
    end = match.index + found.length;
  }
  if (end < text.length) pieces.push(plain(text.slice(end)));
  return pieces;
}
