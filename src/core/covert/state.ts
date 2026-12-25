import { CATALOGUE } from "@/core/trade/goods";
import type { Campaign, Covert } from "@/core/types";

export const NO_COVERT: Covert = { nextId: 1, offers: [], operations: [], incidents: [], suspicion: {}, detained: {}, done: 0, profit: 0 };

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
export function isSoundCovert(covert: Covert | undefined, { dynasty, realm }: Pick<Campaign, "dynasty" | "realm">): boolean {
  if (!covert || ![covert.nextId, covert.done, covert.profit].every(isNumber)) return false;
  const person = (id: string | null) => id === null || id in dynasty.characters;
  return (
    [...covert.offers, ...covert.operations, ...covert.incidents].every(({ kingdomId, good, quantity }) => kingdomId in realm.kingdoms && good in CATALOGUE && isNumber(quantity) && quantity > 0) &&
    covert.operations.every(({ agentId, path, days, start, arrives, risk }) => person(agentId) && path.length > 0 && [days, start, arrives, risk].every(isNumber)) &&
    covert.incidents.every(({ agentId, told }) => person(agentId) && told.every((id) => id in realm.kingdoms)) &&
    Object.values(covert.suspicion).every(isNumber) && Object.entries(covert.detained).every(([id, until]) => person(id) && isNumber(until))
  );
}
