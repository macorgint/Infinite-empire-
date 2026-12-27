import { currentAge, outlook } from "@/core/ages";
import { INSTITUTIONS, ageDefinition } from "@/core/ages/definitions";
import { weekOf } from "@/core/calendar";
import { ATTRIBUTES } from "@/core/dynasty/attributes";
import { everyone, isAlive, rulerOf } from "@/core/dynasty/query";
import { claimOf, heirOf, successionOrder } from "@/core/dynasty/succession";
import { ageAt, isAdult } from "@/core/dynasty/time";
import type { DynastyTab } from "@/core/dynasty/briefing";
import { SCHOOL_AGE } from "@/core/families/education";
import { greatHouses } from "@/core/families/houses";
import { isRoyalMatch, matchOdds, matchScore, matchesFor } from "@/core/families/matches";
import { activeUnions, confederationNeeds, willOf } from "@/core/lineage";
import type { AdvisorId, Campaign, Character, CounselSeverity, NoticeTopic } from "@/core/types";

/*
 * Ce que le Conseil sait des âges et des familles. Chaque sujet se lit dans la partie, donne sa raison, mène à
 * l'écran où l'on peut agir, et se tait si le joueur a coupé son thème.
 */

export type LineageCounselId =
  | "ageReady" | "ageNear" | "institution" | "soleHeir" | "closeClaims" | "royalMatch" | "houseMatch" | "schooling" | "talent" | "risingInfluence" | "vowDue" | "throneOpen" | "unionWeak" | "confederation";
export interface LineageCounsel {
  id: LineageCounselId;
  topic: NoticeTopic;
  key: string;
  signature: string;
  advisor: AdvisorId;
  severity: CounselSeverity;
  weight: number;
  params: Readonly<Record<string, string | number>>;
  path: { to: "ages" } | { to: "dynasty"; tab: DynastyTab } | { to: "person"; id: string };
}

const GIFTED = 8;
/** Écart de droits sous lequel deux prétendants peuvent se disputer le trône. */
const CLOSE = 6;

export function listLineageCounsel(campaign: Campaign): readonly LineageCounsel[] {
  const { dynasty, families, lineage, realm, day } = campaign;
  const week = weekOf(day);
  const found: LineageCounsel[] = [];
  const add = (id: LineageCounselId, topic: NoticeTopic, severity: CounselSeverity, weight: number, path: LineageCounsel["path"], params: LineageCounsel["params"] = {}, about = "", signature = "", advisor: AdvisorId = "royal") => {
    if (!lineage.quiet.includes(topic)) found.push({ id, topic, key: ["lineage", id, about].join("-"), signature, advisor, severity, weight, params, path });
  };
  const nameOf = ({ name }: Character) => name;
  const kingdomName = (id: string) => realm.kingdoms[id]?.name ?? "";

  const { next, ready, progress, needs } = outlook(campaign);
  if (next && ready) add("ageReady", "ages", "decision", 84, { to: "ages" }, { age: next }, next);
  else if (next && progress >= 90) {
    const missing = needs.find(({ kind, met }) => kind === "foundation" && !met) ?? needs.find(({ met }) => !met);
    if (missing && missing.id !== "maturity") add("ageNear", "ages", "opportunity", 58, { to: "ages" }, { age: next, progress, need: missing.id, value: missing.value, target: missing.target }, next, missing.id);
  }
  const waiting = campaign.ages.log.find(({ id, institution }) => institution === null && ageDefinition(id).institutions.some((option) => option in INSTITUTIONS));
  if (waiting && !(waiting.id === currentAge(campaign).id && waiting.id === "firstCrowns")) add("institution", "ages", "decision", 70, { to: "ages" }, { age: waiting.id }, waiting.id);

  const ruler = rulerOf(dynasty);
  const line = successionOrder(dynasty);
  const [first, second] = line;
  if (line.length === 1 && week > 60) add("soleHeir", "heirs", "warning", 66, { to: "dynasty", tab: "household" }, { name: nameOf(first!) }, "", first!.id);
  if (first && second && isAdult(second, week) && claimOf(dynasty, first, week) - claimOf(dynasty, second, week) < CLOSE) add("closeClaims", "heirs", "warning", 63, { to: "dynasty", tab: "succession" }, { name: nameOf(first), other: nameOf(second) }, "", `${first.id}|${second.id}`);

  // Le souverain et son héritier d'abord : ce sont leurs mariages qui engagent la maison.
  const suitor = [ruler, heirOf(dynasty)].find((person) => person && isAlive(person) && !person.spouse && isAdult(person, week) && willOf(campaign, person.id) !== "delayed" && !families.proposals.some(({ personId }) => personId === person.id));
  if (suitor) {
    const likely = matchesFor(campaign, suitor.id).filter((match) => matchOdds(matchScore(campaign, suitor, match, "fair")) === "likely");
    const royal = likely.find(isRoyalMatch);
    const house = likely.find(({ houseId }) => houseId !== null);
    if (royal) add("royalMatch", "marriages", "opportunity", 64, { to: "dynasty", tab: "registry" }, { name: nameOf(suitor), other: royal.partner.name, kingdom: kingdomName(royal.kingdomId!) }, suitor.id, royal.partner.id, "diplomatic");
    else if (house) add("houseMatch", "marriages", "opportunity", 54, { to: "dynasty", tab: "registry" }, { name: nameOf(suitor), house: families.houses[house.houseId!]!.name, count: new Set(likely.map(({ houseId }) => houseId)).size }, suitor.id, house.houseId!);
  }

  const posts = new Set(Object.values(dynasty.court));
  const royals = everyone(dynasty).filter((person) => person.royal && isAlive(person) && person.id !== ruler.id);
  const pupil = royals.find((person) => ageAt(person, week) >= SCHOOL_AGE && !isAdult(person, week) && !families.education[person.id]);
  if (pupil) add("schooling", "children", "opportunity", 57, { to: "person", id: pupil.id }, { name: nameOf(pupil) }, pupil.id);
  const gifted = royals.filter((person) => isAdult(person, week) && !posts.has(person.id) && !person.life?.title && ageAt(person, week) < 30).map((person) => ({ person, best: ATTRIBUTES.toSorted((a, b) => person.attributes[b] - person.attributes[a])[0]! })).find(({ person, best }) => person.attributes[best] >= GIFTED);
  if (gifted) add("talent", "children", "opportunity", 49, { to: "person", id: gifted.person.id }, { name: nameOf(gifted.person), attribute: gifted.best }, gifted.person.id);

  const houses = greatHouses(families).toSorted((a, b) => b.influence - a.influence || a.id.localeCompare(b.id));
  const [strong, next2] = houses;
  if (strong && next2 && strong.influence >= next2.influence * 1.4 && strong.influence >= 40 && strong.stance < 30) add("risingInfluence", "houses", "opportunity", 53, { to: "dynasty", tab: "houses" }, { house: strong.name }, strong.id);
  for (const { id, term, until, houseId, characterId } of lineage.vows) {
    if (until - week <= 12) add("vowDue", "houses", "warning", 68, { to: "dynasty", tab: "houses" }, { term, name: dynasty.characters[characterId]?.name ?? "", house: houseId ? (families.houses[houseId]?.name ?? "") : "", weeks: Math.max(0, until - week) }, id);
  }
  for (const { id, kingdomId, reason, claimants } of lineage.openings) add("throneOpen", "realms", "decision", 86, { to: "dynasty", tab: "unions" }, { kingdom: kingdomName(kingdomId), reason, name: dynasty.characters[claimants[0]!]?.name ?? "" }, id, "", "diplomatic");
  for (const { id, kingdomId, acceptance } of activeUnions(campaign)) if (acceptance < 35) add("unionWeak", "realms", "warning", 69, { to: "dynasty", tab: "unions" }, { kingdom: kingdomName(kingdomId), acceptance: Math.round(acceptance) }, id, acceptance < 15 ? "grave" : "", "diplomatic");
  const kin = lineage.marriages.find(({ kingdomId, isRoyal }) => isRoyal && confederationNeeds(campaign, kingdomId).every(({ isMet }) => isMet));
  if (kin) add("confederation", "realms", "opportunity", 60, { to: "dynasty", tab: "unions" }, { kingdom: kingdomName(kin.kingdomId) }, kin.kingdomId, "", "diplomatic");
  return found;
}
