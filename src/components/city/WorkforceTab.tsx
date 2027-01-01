"use client";

import { Rich } from "@/components/text/Rich";
import { t } from "@/i18n";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { PEOPLE, WORKS, schoolsFor, staffPlan, worksOf } from "@/core/cities";
import type { CityId, PeopleId, StaffPriority } from "@/core/types";
import { formatNumber } from "@/i18n";
import { cityTexts } from "@/i18n/cityTexts";
import { cityViewTexts } from "@/i18n/cityViewTexts";
import { peopleTexts } from "@/i18n/peopleTexts";
import { workforceTexts as text } from "@/i18n/workforceTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { BuildingThumb } from "./BuildingThumb";
import { optionName, postsText } from "./options";

const words = cityViewTexts.work;
const RANKS: readonly { rank: StaffPriority | 0; id: "first" | "normal" | "last" }[] = [{ rank: 1, id: "first" }, { rank: 0, id: "normal" }, { rank: -1, id: "last" }];

/** Qui vit ici, qui travaille où, et ce qui manque. Tous les nombres viennent du même plan que la production. */
export function WorkforceTab({ cityId }: { cityId: CityId }) {
  const { campaign, act } = useCampaign();
  const { openCity } = useGameUi();
  const plan = staffPlan(campaign, cityId);
  const { totals } = plan;
  const focus = campaign.workforce.focus[cityId];
  const short = PEOPLE.filter((id) => plan.short[id] > 0);
  const posts = plan.posts.filter(({ wanted }) => Object.keys(wanted).length > 0).toSorted((a, b) => a.rate - b.rate);
  const weak = posts.filter(({ rate }) => rate < 0.6);
  const works = worksOf(campaign, cityId);
  return (
    <div className="stack">
      <dl className="tallies">
        <div><dt>{text.population}</dt><dd><Rich text={formatNumber(plan.population)} /></dd></div>
        <div><dt>{text.labour}</dt><dd><Rich text={formatNumber(totals.labour)} /></dd><small>{text.labourNote}</small></div>
        <div><dt>{text.employed}</dt><dd><Rich text={formatNumber(totals.employed)} /></dd></div>
        <div><dt>{text.unemployed}</dt><dd><Rich text={formatNumber(totals.unemployed)} /></dd></div>
        <div><dt>{text.openings}</dt><dd data-trend={totals.openings > 0 ? "down" : undefined}>{formatNumber(totals.openings)}</dd></div>
      </dl>

      <section>
        <h3>{words.table}</h3>
        <div className="table-scroll">
          <table className="records workforce-table">
            <thead><tr><th scope="col">{text.profession}</th>{[text.total, text.canWork, text.needed, text.assigned, text.free, text.shortage, text.planned, words.learn].map((label) => <th key={label} scope="col" className="number">{label}</th>)}<th scope="col">{text.focus}</th></tr></thead>
            <tbody>
              {PEOPLE.map((id) => {
                const people = Math.round(peopleShare(campaign, cityId, id));
                return (
                  <tr key={id} data-short={plan.short[id] > 0}>
                    <th scope="row"><strong>{cityTexts.people[id]}</strong><small>{text.groups[id].role}</small></th>
                    <td className="number">{formatNumber(people)}</td><td className="number">{formatNumber(plan.labour[id])}</td><td className="number">{formatNumber(plan.jobs[id])}</td><td className="number">{formatNumber(plan.assigned[id])}</td><td className="number">{formatNumber(plan.free[id])}</td>
                    <td className="number" data-trend={plan.short[id] > 0 ? "down" : undefined}>{plan.short[id] > 0 ? formatNumber(plan.short[id]) : "0"}</td><td className="number">{formatNumber(plan.planned[id])}</td><td className="number">{formatNumber(plan.training[id])}</td>
                    <td>{id === "nobles" ? <button type="button" className="chip" onClick={() => openCity(cityId, "people")}>{peopleTexts.nobility}</button> : <button type="button" className="chip" aria-pressed={focus === id} aria-label={focus === id ? words.stop : words.encourageLabel(cityTexts.people[id])} onClick={() => act({ kind: "peopleFocus", cityId, group: focus === id ? null : id })}>{focus === id ? words.encouraged : words.encourage}</button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="note">{text.encourageNote} {text.plannedNote}</p>
      </section>

      <div className="split">
        <section>
          <h3>{text.shortage}</h3>
          {short.length === 0 ? <p className="note"><Icon name="check" size={17} /> {text.noShortage}</p> : (
            <ul className="shortages">
              {short.map((id) => (
                <li key={id}>
                  <p className="warning"><Icon name="alert" size={18} />{text.short(formatNumber(plan.short[id]), text.groups[id].many)}</p>
                  <div className="work-orders">{(id === "nobles" ? (["nobleResidence"] as const) : schoolsFor(id, WORKS).slice(0, 2)).map((type) => <button key={type} type="button" className="text-button" onClick={() => openCity(cityId, "build", type)}>{text.trainAt(cityTexts.works[type].name)}</button>)}</div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <h3>{text.schools}</h3>
          <p className="note"><Rich text={text.schoolsNote} /></p>
          <ul className="ledger">
            {PEOPLE.filter((id) => schoolsFor(id, WORKS).length > 0).map((id) => (
              <li key={id}><strong>{cityTexts.people[id]}</strong><div className="work-orders">{schoolsFor(id, WORKS).slice(0, 3).map((type) => { const level = works.reduce((sum, work) => sum + (work.type === type ? work.level : 0), 0); return <button key={type} type="button" className="text-button" onClick={() => openCity(cityId, "build", type)}>{cityTexts.works[type].name}{level > 0 && ` (${level})`}</button>; })}</div></li>
            ))}
          </ul>
        </section>
      </div>

      <section>
        <h3>{words.posts}</h3>
        <p className="note">{words.postsNote} {text.priorityNote}</p>
        {weak.length > 0 && <p className="warning"><Icon name="alert" size={18} />{text.understaffed}{t.colon}{weak.length}. {text.understaffedNote}</p>}
        {posts.length === 0 ? <p className="note"><Rich text={text.none} /></p> : (
          <ul className="staff-list">
            {posts.map(({ id, type, level, wanted, rate, priority }) => (
              <li key={id} data-low={rate < 0.6}>
                <BuildingThumb type={type} size={48} />
                <div><button type="button" className="text-button" aria-label={`${words.see}${t.colon}${optionName(type)}`} onClick={() => openCity(cityId, "build", type)}>{optionName(type)}</button><small>{cityTexts.city.level(level)}. {postsText(wanted)}</small></div>
                <Meter label={text.output(Math.round(rate * 100))} value={Math.round(rate * 100)} max={100} display={`${Math.round(rate * 100)}${t.percent}`} tone={rate < 0.6 ? "carnelian" : "turquoise"} />
                <div className="segments" role="group" aria-label={`${text.priority}${t.colon}${optionName(type)}`}>{RANKS.map(({ rank, id: name }) => <button key={name} type="button" aria-pressed={priority === rank} onClick={() => act({ kind: "staffPriority", id, priority: rank })}>{text[name]}</button>)}</div>
              </li>
            ))}
          </ul>
        )}
        <p className="note"><Rich text={text.automatic} /></p>
      </section>
    </div>
  );
}
const peopleShare = (campaign: Parameters<typeof staffPlan>[0], cityId: CityId, id: PeopleId): number => (campaign.cities.list.find((city) => city.id === cityId)?.people ?? campaign.workforce.capital)[id];
