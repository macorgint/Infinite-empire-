import { cityById, type CityWarning } from "@/core/cities";
import type { Counsel, CounselSource, Debate } from "@/core/advisor";
import type { Campaign, GrowthFactorId, LegacyId, PeopleId, SummatAffairId, TechId, WorkId } from "@/core/types";
import { CAPITAL_NAME } from "@/core/world/capital";
import type { ScienceBrake, StateMatterId, TechNeed } from "@/core/advisor";
import type { PlantStatus } from "@/core/summat";
import { tellLineageCounsel } from "./describeLineage";
import { cityTexts } from "./cityTexts";
import { counselTexts as text } from "./counselTexts";
import { describeMatter, fill } from "./describeDynasty";
import { describeAlert, describeRemedy } from "./describeEconomy";
import { describeAdvice, kingdomName, landName } from "./describeRealm";
import { formatNumber, formatTenth, t } from "./index";
import { mentorTexts } from "./mentorTexts";
import { storyTexts } from "./storyTexts";
import { summatTexts } from "./summatTexts";
import { technologyTexts } from "./technologyTexts";

export interface CounselText { title: string; text: string; why: string; go: string }

type Params = Readonly<Record<string, string | number>>;

/** Noms et nombres d'un conseil de développement, tels que le joueur les lit. */
function growthParams(campaign: Campaign, params: Params): Record<string, string> {
  const told: Record<string, string> = Object.fromEntries(Object.entries(params).map(([key, value]) => [key, typeof value === "number" ? formatNumber(value) : value]));
  if (told.cityId) told.city = cityById(campaign, told.cityId)?.name ?? CAPITAL_NAME;
  if (told.kingdomId) told.kingdom = kingdomName(campaign.realm, told.kingdomId);
  if (told.warning) told.need = t.living.cities.warnings[told.warning as CityWarning];
  if (told.group) told.group = cityTexts.people[told.group as PeopleId].toLowerCase();
  return told;
}

function describeState(campaign: Campaign, id: StateMatterId, params: Params): Pick<CounselText, "title" | "text"> {
  const { realm } = campaign;
  const kingdom = params.kingdomId ? kingdomName(realm, String(params.kingdomId)) : "";
  switch (id) {
    case "plantStopped": return { title: text.plantTitle(cityTexts.works[params.work as WorkId].name), text: summatTexts.statuses[params.status as PlantStatus].text };
    case "techFocus": return { title: text.techTitle(technologyTexts.technologies[params.tech as TechId].name), text: text.needs[params.need as TechNeed] };
    case "summatAffair": { const { title, text: about } = summatTexts.affairs[params.affair as SummatAffairId]; return { title, text: about(kingdom) }; }
    default: {
      const { title, text: about } = text.state[id];
      const legacy = params.legacy ? storyTexts.legacies[params.legacy as LegacyId] : null;
      const values = {
        kingdom, merchant: String(params.merchant ?? ""), friend: params.friendId ? kingdomName(realm, String(params.friendId)) : "", house: String(params.house ?? ""),
        place: params.landId ? landName(realm, String(params.landId)) : kingdom, legacy: legacy?.name ?? "", about: legacy?.text ?? "",
        city: params.cityId ? (cityById(campaign, String(params.cityId))?.name ?? CAPITAL_NAME) : "", amount: formatNumber(Number(params.amount ?? 0)), days: formatNumber(Number(params.days ?? 0)),
        cause: params.cause ? text.mainCause(t.economy.growth[params.cause as GrowthFactorId].toLowerCase()) : "", brake: params.brake ? text.brakes[params.brake as ScienceBrake] : "", tech: params.tech ? technologyTexts.technologies[params.tech as TechId].name : "",
      };
      return { title: fill(title, values), text: fill(about, values) };
    }
  }
}

/** Situation, raison et action d'un conseil. `path` manque pour un conseil passé : il ne propose plus rien. */
export function describeCounsel(campaign: Campaign, source: CounselSource, path?: Counsel["path"]): CounselText {
  const { why, go } = text;
  switch (source.from) {
    case "alert":
      return { title: describeAlert(source.alert), text: "", why: why.alert[source.alert.id], go: path?.to === "remedy" ? describeRemedy(path.remedy) : go.economy };
    case "realm":
      return { ...describeAdvice(campaign, source.advice), why: why.realm[source.advice.id], go: go.realm[source.advice.id] };
    case "dynasty": {
      const { matter } = source;
      if (matter.kind === "decision" || matter.kind === "succession") throw new Error(`Une question ouverte n'est pas un conseil : ${matter.kind}`);
      return { ...describeMatter(campaign.dynasty, matter), why: why.dynasty[matter.kind], go: go.dynasty[matter.kind] };
    }
    case "growth": {
      const { development: { id, params, path: first } } = source;
      const told = mentorTexts.developments[id];
      const values = growthParams(campaign, params);
      // Le bâtiment idéal ne peut pas s'élever aujourd'hui : on mène à la ville, sans le promettre.
      const isOut = path?.to === "city" && !path.building && first.to === "city" && first.building !== undefined;
      return { title: told.title(values), text: told.text(values), why: why.growth[id], go: isOut ? go.city : told.go };
    }
    case "lineage": return tellLineageCounsel(source.id, source.params);
    case "state":
      return { ...describeState(campaign, source.id, source.params), why: why.state[source.id], go: go.state[source.id] };
  }
}

export function describeDebate(campaign: Campaign, { id, params }: Debate): { title: string; sides: readonly [string, string] } {
  const { realm } = campaign;
  const land = (value: string | number | undefined) => (value === undefined ? "" : landName(realm, String(value)));
  const values = {
    ...Object.fromEntries(Object.entries(params).map(([key, value]) => [key, typeof value === "number" ? (key === "leaked" ? formatTenth : formatNumber)(value) : value])),
    kingdom: params.kingdomId ? kingdomName(realm, String(params.kingdomId)) : "", land: land(params.landId), other: land(params.otherId), tech: params.tech ? technologyTexts.technologies[params.tech as TechId].name : "",
  };
  const { title, sides } = text.debates[id];
  return { title: fill(title, values), sides: [fill(sides[0], values), fill(sides[1], values)] };
}
