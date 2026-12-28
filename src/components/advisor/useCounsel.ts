"use client";

import type { IconName } from "@/components/ui/Icon";
import { newDraft } from "@/components/trade/newDraft";
import { listCounsel, visibleCounsel, type Counsel, type CounselPath, type SeenCounsel } from "@/core/advisor";
import { memsesId } from "@/core/cities";
import type { AdvisorId, Campaign, Character, CourtRole, WeekPlan } from "@/core/types";
import { describeCounsel, type CounselText } from "@/i18n/describeCounsel";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

export const ADVISOR_ICONS: Readonly<Record<AdvisorId, IconName>> = { economic: "economy", military: "military", diplomatic: "diplomacy", scientific: "technology", royal: "dynasty" };
/** Chaque conseiller parle par la voix du ministre qui tient sa charge. */
const ROLES: Readonly<Record<AdvisorId, CourtRole>> = { economic: "treasurer", military: "commander", diplomatic: "vizier", scientific: "scholar", royal: "priest" };
export const speakerOf = ({ dynasty }: Campaign, advisor: AdvisorId): Character | null => { const id = dynasty.court[ROLES[advisor]]; return id ? (dynasty.characters[id] ?? null) : null; };

/** La barre, la carte et la fenêtre lisent la même liste : elle n'est calculée qu'une fois par état de la partie. */
const heard = new WeakMap<Campaign, readonly Counsel[]>();
function counselNow(campaign: Campaign, plan: WeekPlan): readonly Counsel[] {
  let all = heard.get(campaign);
  if (!all) { all = listCounsel(campaign, plan); heard.set(campaign, all); }
  return all;
}

/** Mène à l'écran où un conseil peut être suivi. */
export function useCounselPath(): (path: CounselPath) => void {
  const { campaign } = useCampaign();
  const ui = useGameUi();
  return (path) => {
    switch (path.to) {
      case "city": return path.cityId === memsesId(campaign) ? ui.openCapital(path.tab, path.building) : ui.openCity(path.cityId, path.tab, path.building);
      case "economy": return ui.openEconomy("treasury");
      case "technology": return ui.navigate("technology");
      case "exploration": return ui.navigate("exploration");
      case "route": return ui.draftRoute(newDraft(campaign));
      case "council": return ui.openEconomy("council");
      case "market": return ui.openEconomy("market");
      case "armies": return ui.openMilitary("armies");
      case "province": return ui.openProvince(path.id);
      case "routes": return ui.openTrade("routes");
      case "summat": return ui.openTrade("summat");
      case "covert": return ui.openTrade("covert");
      case "accords": return ui.openDiplomacy("summat");
      case "blocs": return ui.openDiplomacy("blocs");
      case "spies": return ui.openDiplomacy("spies");
      case "heir": return ui.openDynasty("succession");
      case "site": return ui.site({ purpose: "city", landId: campaign.capital.provinceId, tile: null });
      case "kingdom": return ui.openKingdom(path.id);
      case "remedy": return ui.followRemedy(path.remedy);
      case "target": return ui.follow(path.target);
      case "dynasty": return ui.openDynasty(path.tab);
      case "ages": return ui.navigate("ages");
      case "person": return ui.openPerson(path.id);
      case "tech": return ui.openTech(path.tech);
    }
  };
}

export type CounselLine = SeenCounsel & CounselText & { open: () => void; dismiss: () => void };

/** Conseils du moment, en toutes lettres, avec le chemin vers l'action. */
export function useCounsel(): readonly CounselLine[] {
  const { campaign, plan, act } = useCampaign();
  const follow = useCounselPath();
  return visibleCounsel(campaign, counselNow(campaign, plan)).map((counsel) => ({
    ...counsel, ...describeCounsel(campaign, counsel.source, counsel.path), open: () => follow(counsel.path), dismiss: () => act({ kind: "dismissCounsel", counsel }),
  }));
}
