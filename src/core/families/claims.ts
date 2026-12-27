import { weekOf } from "@/core/calendar";
import { missingFor, spend } from "@/core/economy/inventory";
import { withDynasty } from "@/core/dynasty/edit";
import { canInherit } from "@/core/dynasty/succession";
import { everyone, isAlive, reignOf, rulerOf } from "@/core/dynasty/query";
import { changeStanding } from "@/core/dynasty/standing";
import { isAdult } from "@/core/dynasty/time";
import { note } from "@/core/journal";
import type { Campaign, Character, CharacterId, House, HouseKind, KingdomId, ResourceAmounts, SuccessionLaw } from "@/core/types";
import { bloodOf } from "@/core/lineage/life";
import { bondBetween } from "./bonds";
import { changeStance, greatHouses, houseOfPerson } from "./houses";

/** Maisons qui soutiendraient une personne si le trône était vide : celle de ses parents, et celles dont le chef lui est attaché. */
export function backersOf(campaign: Campaign, id: CharacterId): readonly House[] {
  const { dynasty, families } = campaign;
  const person = dynasty.characters[id];
  if (!person) return [];
  const kin = new Set([...person.parents, ...(person.spouse ? [person.spouse] : [])].map((relative) => houseOfPerson(campaign, relative)?.id));
  return greatHouses(families).filter((house) => kin.has(house.id) || families.plots.some(({ kind, targetId, houseId, known }) => known && kind === "claimant" && targetId === id && houseId === house.id) || (dynasty.characters[house.headId] && bondBetween(campaign, house.headId, id).value >= 30));
}

/** Royaumes étrangers sur lesquels le sang d'une personne lui donne une prétention. */
export function foreignClaims({ dynasty, realm }: Campaign, person: Character): readonly KingdomId[] {
  const blood = bloodOf(dynasty, person);
  return blood && !blood.renounced && realm.kingdoms[blood.kingdomId]?.fallenWeek === null ? [blood.kingdomId] : [];
}

/** Adultes qui pourraient disputer le trône : un droit sérieux, et un caractère ou des appuis pour le défendre. */
export function rivalsOf(campaign: Campaign): readonly Character[] {
  const { dynasty, day } = campaign;
  const week = weekOf(day);
  const { rulerId } = reignOf(dynasty);
  return everyone(dynasty).filter((person) => person.id !== rulerId && canInherit(dynasty, person) && isAlive(person) && isAdult(person, week) &&
    (person.opinion < -12 || (person.traits.includes("ambitious") && person.opinion < 22) || campaign.families.plots.some(({ kind, targetId }) => kind === "claimant" && targetId === person.id)));
}

/* ---------- Changer la loi ---------- */

export const SUCCESSION_LAWS: readonly SuccessionLaw[] = ["eldestChild", "chosenHeir", "seniority", "designation"];
export const LAW_COST: ResourceAmounts = { influence: 35 };
export const LAW_LEGITIMACY = 50;
const LAW_REST = 36;
/** Ce que chaque sorte de maison pense de chaque loi. */
export const LAW_TASTES: Readonly<Record<SuccessionLaw, Readonly<Record<Exclude<HouseKind, "royal">, number>>>> = {
  eldestChild: { noble: 8, political: 0, merchant: 0, military: 0, religious: 8, provincial: 6, scholarly: 0, rising: -2 }, chosenHeir: { noble: -10, political: 6, merchant: 6, military: 4, religious: -6, provincial: -4, scholarly: 8, rising: 8 },
  seniority: { noble: 6, political: -4, merchant: -6, military: 2, religious: 4, provincial: 5, scholarly: -4, rising: -6 }, designation: { noble: -8, political: 8, merchant: 2, military: -2, religious: -8, provincial: -6, scholarly: 4, rising: 6 },
};

export type LawRefusal = { reason: "sameLaw" } | { reason: "legitimacy" } | { reason: "lawRest" } | { reason: "resources"; missing: ResourceAmounts };

export function checkLaw({ dynasty, families, stocks, day }: Campaign, law: SuccessionLaw): LawRefusal | null {
  if (dynasty.law === law) return { reason: "sameLaw" };
  if (reignOf(dynasty).legitimacy < LAW_LEGITIMACY) return { reason: "legitimacy" };
  if (families.lawChange && weekOf(day) - families.lawChange.week < LAW_REST) return { reason: "lawRest" };
  const missing = missingFor(stocks, LAW_COST);
  return missing && { reason: "resources", missing };
}

export function changeLaw(campaign: Campaign, law: SuccessionLaw): { ok: true; campaign: Campaign } | { ok: false; refusal: LawRefusal } {
  const refusal = checkLaw(campaign, law);
  if (refusal) return { ok: false, refusal };
  const paid = spend(campaign, LAW_COST, "fortune");
  let { families } = paid;
  for (const house of greatHouses(families)) families = changeStance(families, house.id, LAW_TASTES[law][house.kind as Exclude<HouseKind, "royal">]);
  families = { ...families, lawChange: { week: weekOf(campaign.day), from: campaign.dynasty.law } };
  const next = withDynasty({ ...paid, families }, changeStanding({ ...paid.dynasty, law }, { legitimacy: -5 }));
  return { ok: true, campaign: note(next, "lawChanged", { params: { law, name: rulerOf(paid.dynasty).name }, weight: 2, link: { to: "view", view: "families" } }) };
}
