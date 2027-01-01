import type { BlocKind, Campaign, CouncilCause, CouncilMeasure, Decision, DiplomaticActionId, GoodId, KingdomId, LandWorkId, TechId, TreatyKind, UnitId } from "@/core/types";
import type { CouncilRefusal } from "@/core/council";
import { describeAmounts } from "./capitalTexts";
import { fill } from "./describeDynasty";
import { kingdomName } from "./describeRealm";
import { goodName } from "./goodNames";
import { grandTexts } from "./grandTexts";
import { statecraftTexts } from "./statecraftTexts";
import { technologyTexts } from "./technologyTexts";
import { t } from ".";

const { courts, council } = grandTexts;

export const describeCouncilRefusal = (refusal: CouncilRefusal): string => (refusal.reason === "resources" ? t.realm.missing(describeAmounts(refusal.missing)) : council.refusals[refusal.reason]);

/** Une décision d'une cour étrangère, avec sa vraie raison : celle que les règles ont enregistrée. */
export function describeDecision({ realm }: Campaign, kingdomId: KingdomId, { kind, reason, targetId, detail }: Decision): string {
  const x = targetId ? kingdomName(realm, targetId) : "";
  const say = courts.decisions;
  const act = (): string => {
    switch (kind) {
      case "war": return say.war(x);
      case "peace": return say.peace(x);
      case "treaty": return detail === "summit" ? say.summit : say.treaty(x, t.realm.treaties[detail as TreatyKind].name);
      case "refusal": return say.refusal(x, t.realm.actions[detail as DiplomaticActionId]?.name ?? "");
      case "recruit": return say.recruit(t.realm.units[detail as UnitId].name);
      case "work": { const [work, land] = detail!.split("|"); return say.work(land!, t.realm.works[work as LandWorkId].name); }
      case "expand": return say.expand(detail!);
      case "study": return say.study(technologyTexts.technologies[detail as TechId].name);
      case "lane": return say.lane(x, goodName(detail as GoodId));
      case "rivalry": return say.rivalry(x);
      case "complaint": return say.complaint(x, council.causes[detail as CouncilCause]);
      case "vote": return say.vote(x);
      case "embassy": return say.embassy(x);
      case "aid": return say.aid(x);
      case "breach": return say.breach(x, t.realm.treaties[detail as TreatyKind].name);
      case "bloc": return say.bloc(x, statecraftTexts.blocs.kinds[detail as BlocKind].name);
      case "embargo": return say.embargo(x);
      case "secret": return say.secret;
      case "grain": return say.grain(x);
      case "wedding": return say.wedding(detail!);
      case "heir": return say.heir(detail!);
      case "newRuler": return targetId ? say.withdrew(x, t.realm.treaties[detail as TreatyKind].name) : say.newRuler(detail!);
    }
  };
  return courts.because(kingdomName(realm, kingdomId), act(), fill(courts.reasons[reason], { x: x || courts.others }));
}

/** Détails des nouvelles du Concile, prêts à entrer dans une phrase. */
export const councilNews = (detail: string): Readonly<Record<string, string>> => {
  const [first, measure] = detail.split("|") as [string, CouncilMeasure];
  return { cause: council.causes[first as CouncilCause] ?? "", verdict: council.verdicts[first as "adopted"] ? `${council.verdicts[first as "adopted"]}${first === "adopted" ? ` ${council.measures[measure].name}.` : ""}` : "" };
};
