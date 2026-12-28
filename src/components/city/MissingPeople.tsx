"use client";

import { Rich } from "@/components/text/Rich";
import { Icon } from "@/components/ui/Icon";
import { WORKS, memsesId, schoolsFor } from "@/core/cities";
import type { CityId, PeopleId, StaffShortage } from "@/core/types";
import { cityTexts } from "@/i18n/cityTexts";
import { cityViewTexts } from "@/i18n/cityViewTexts";
import { describeShortage, workforceTexts as text } from "@/i18n/workforceTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import type { OptionType } from "./options";

/** Qui manque, combien, et par quel chemin les obtenir. */
export function MissingPeople({ cityId, missing, onPick }: { cityId: CityId; missing: StaffShortage; onPick?: (type: OptionType) => void }) {
  const { campaign, act } = useCampaign();
  const { openCity } = useGameUi();
  const groups = Object.keys(missing) as PeopleId[];
  const focus = campaign.workforce.focus[cityId];
  const pick = (type: OptionType) => (onPick ? onPick(type) : openCity(cityId, "build", type));
  return (
    <div className="missing-people" role="note">
      <p><Icon name="alert" size={18} /><strong><Rich text={describeShortage(missing)} plain /></strong></p>
      <h5>{text.howTo}</h5>
      <ul>
        {groups.map((id) => (
          <li key={id}>
            {(id === "nobles" ? (["nobleResidence"] as const) : schoolsFor(id, WORKS).slice(0, 2)).map((type) => <button key={type} type="button" className="text-button" onClick={() => pick(type)}>{text.trainAt(cityTexts.works[type].name)}</button>)}
            {focus !== id && id !== "nobles" && <button type="button" className="text-button" onClick={() => act({ kind: "peopleFocus", cityId, group: id })}>{text.encourage(text.groups[id].many)}</button>}
          </li>
        ))}
        <li><button type="button" className="text-button" onClick={() => openCity(cityId, "work")}>{cityViewTexts.build.help.workforce}</button></li>
      </ul>
      <p className="note">{text.grow}{cityId === memsesId(campaign) ? "" : ` ${text.freeSome}`}</p>
    </div>
  );
}
