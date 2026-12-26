import type { TechUnlock } from "@/core/types";
import { t } from ".";
import { cityTexts } from "./cityTexts";
import { technologyTexts as text } from "./technologyTexts";

/** Ce qu'une technique ouvre, en une expression. */
export function describeUnlock(unlock: TechUnlock): string {
  switch (unlock.kind) {
    case "building": return text.unlock.building(t.buildings[unlock.type].name);
    case "level": return text.unlock.level(t.buildings[unlock.type].name);
    case "unit": return text.unlock.unit(t.realm.units[unlock.unit].name);
    case "good": return text.unlock.good(text.goods[unlock.good].name);
    case "power": return text.unlock.power(text.powers[unlock.power].name);
    case "work": return text.unlock.work(cityTexts.works[unlock.work].name);
    case "transport": return text.unlock.transport(text.transports[unlock.transport].name);
  }
}
