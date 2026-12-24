import { DAYS_PER_WEEK, dateOf } from "@/core/calendar";
import { BUILDING_TYPES } from "@/core/capital";
import { MODIFIERS, type Alert, type DecreeRefusal, type Remedy } from "@/core/economy";
import type { BuildingType, EventChoice, LineSource, ModifierId, ResourceAmounts, ResourceId } from "@/core/types";
import { amountEntries, describeAmounts, list } from "./capitalTexts";
import { formatChange, formatNumber, formatSigned, t } from "./index";

const nameOf = (id: ResourceId) => t.resources[id].name.toLowerCase();

const isBuilding = (source: LineSource): source is BuildingType => (BUILDING_TYPES as readonly string[]).includes(source);
export const sourceName = (source: LineSource): string => (isBuilding(source) ? t.buildings[source].name : t.economy.sources[source]);

/** Date d'une semaine, comptée depuis le début de la partie. */
export function describeWeek(week: number): string {
  const { season, week: ofSeason } = dateOf(week * DAYS_PER_WEEK);
  return t.economy.report.title(t.seasons[season], ofSeason);
}

/** La même semaine, avec son année. */
export const describeDatedWeek = (week: number): string => `${describeWeek(week)}, ${t.date(dateOf(week * DAYS_PER_WEEK).year).toLowerCase()}`;

export const describeAlert = ({ id, resource, weeks }: Alert): string => t.economy.alerts[id](resource ? nameOf(resource) : "", weeks ?? 0);

export function describeRemedy(remedy: Remedy): string {
  const { remedies } = t.economy;
  switch (remedy.kind) {
    case "build":
      return remedies.build(t.buildings[remedy.type].name);
    case "decree":
      return remedies.decree(t.economy.modifiers[remedy.id]);
    case "market":
      return remedy.good === null ? remedies.sellAny : remedies[remedy.side](nameOf(remedy.good));
    case "tax":
      return remedies.tax;
    case "expand":
      return remedies.expand;
  }
}

/** Effets d'un décret ou d'un événement, écrits à partir des règles : le texte ne peut pas mentir. */
export function describeModifier(id: ModifierId): string {
  const { modifier } = t.economy;
  const { percent = {}, flat = {}, satisfaction, drinking, upkeep, price = {} } = MODIFIERS[id];
  return list.format([
    ...amountEntries(percent).map(([resource, amount]) =>
      resource === "gold" ? modifier.percentIncome(formatSigned(amount)) : modifier.percent(formatSigned(amount), nameOf(resource)),
    ),
    ...amountEntries(flat).map(([resource, amount]) => modifier.flat(formatChange(resource, amount), nameOf(resource))),
    ...(satisfaction ? [modifier.satisfaction(formatSigned(satisfaction))] : []),
    ...(drinking ? [modifier.drinking(formatSigned(drinking))] : []),
    ...(upkeep ? [modifier.upkeep(formatSigned(upkeep))] : []),
    ...amountEntries(price).map(([resource, amount]) => modifier.price(formatSigned(amount), nameOf(resource))),
  ]);
}

/** Conséquences d'un choix, une par ligne. */
export function describeChoice({ cost, gain, residents, modifiers = [] }: EventChoice): readonly string[] {
  const { event, modifier } = t.economy;
  const lines = [
    ...(cost ? [event.costs(describeAmounts(cost))] : []),
    ...(gain ? [event.gains(describeAmounts(gain))] : []),
    ...(residents ? [event.residents(formatNumber(residents))] : []),
    ...modifiers.map(({ id, weeks }) => (weeks === null ? modifier.forever(describeModifier(id)) : modifier.during(describeModifier(id), weeks))),
  ];
  return lines.length > 0 ? lines : [event.nothing];
}

export function describeDecreeRefusal(refusal: DecreeRefusal): string {
  return refusal.reason === "resources" ? t.refusals.missing(describeAmounts(refusal.missing)) : t.economy.decreeRefusals[refusal.reason];
}

/** Changements non nuls, avec leur signe. */
export const describeChanges = (changes: ResourceAmounts): readonly string[] =>
  amountEntries(changes).map(([id, amount]) => `${formatChange(id, amount)} ${nameOf(id)}`);
