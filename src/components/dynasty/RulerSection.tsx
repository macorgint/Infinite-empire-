"use client";

import { Rich } from "@/components/text/Rich";
import { Facts } from "@/components/ui/Facts";
import { Meter } from "@/components/ui/Meter";
import {
  ABILITIES, MAX_ABILITIES, ageAt, characterOf, checkAbdication, checkImprovement, courtBonus, experienceFor, governorOf, healthStateOf,
  heirOf, rulerBonus, seasonsBetween, yearsLeft,
} from "@/core/dynasty";
import type { Campaign } from "@/core/types";
import { t } from "@/i18n";
import { describeAmbition, describeBonus, describeOrigin, describeReign, describeSeason, nameOf } from "@/i18n/describeDynasty";
import { AttributeList } from "./AttributeList";
import { CharacterPortrait } from "./CharacterPortrait";
import { ConfirmButton } from "./ConfirmButton";
import { Explain } from "./Explain";
import { StandingMeters } from "./StandingMeters";
import { TraitList } from "./TraitList";
import { useDynasty } from "./useDynasty";

const { ruler: text, progress } = t.dynasty;

/** Le souverain régnant : qui il est, ce qu'il vaut, ce qu'il change et ce qu'il peut devenir. */
export function RulerSection() {
  const { campaign, dynasty, week, ruler, reign, command } = useDynasty();
  const age = ageAt(ruler, week);
  const state = healthStateOf(ruler.health);
  const left = yearsLeft(ruler.health, age);
  const governor = governorOf(dynasty);
  const { name } = governor;
  return (
    <>
      <section className="reign-head">
        <div className="royal-portrait">
          <span className="naos">
            <CharacterPortrait dynasty={dynasty} person={ruler} week={week} />
          </span>
          <h3 className="cartouche"><Rich text={nameOf(dynasty, ruler)} plain /></h3>
          <p><Rich text={t.dynasty.fullTitle} /></p>
        </div>
        <div className="reign-facts">
          <Facts
            items={[
              { label: t.dynasty.genderLabel, value: t.dynasty.genders[ruler.gender] },
              { label: t.dynasty.aged, value: <>{t.dynasty.years(age)} <Explain name={t.dynasty.aged}>{text.calendar}</Explain></> },
              { label: text.reign, value: text.reigning(seasonsBetween(reign.startWeek, week)) },
              { label: text.since, value: describeSeason(reign.startWeek) },
              { label: text.accession, value: t.dynasty.accessions[reign.accession] },
            ]}
          />
          <Meter label={text.healthLabel} value={ruler.health} max={100} display={t.dynasty.health[state].name} tone={ruler.health < 38 ? "carnelian" : "turquoise"} />
          <p className="note">
            {t.dynasty.health[state].text} {left !== null && ruler.health < 58 && text.yearsLeft(left)}
          </p>
        </div>
        <StandingMeters explained />
        {dynasty.regentId && <p className="regency-note"><Rich text={text.regency(nameOf(dynasty, governor), nameOf(dynasty, ruler))} /></p>}
      </section>

      <section>
        <h3><Rich text={progress.title} plain /></h3>
        <Progress />
      </section>

      <div className="split even">
        <section>
          <h3>{text.effects}</h3>
          <RealmEffects />
        </section>
        <section>
          <h3>{text.ambition}</h3>
          <Ambition campaign={campaign} />
        </section>
      </div>

      <section className="tablet-inset">
        <h3>{text.background}</h3>
        <p className="lore"><Rich text={describeOrigin(dynasty, ruler)} /></p>
        <h4>{text.story}</h4>
        <p><Rich text={describeReign(campaign, reign).join(" ")} /></p>
        <Abdication name={name} onConfirm={() => command({ kind: "abdicate" })} />
      </section>
    </>
  );
}

function Progress() {
  const { dynasty, ruler, reign, command } = useDynasty();
  const { level, experience, points, abilities } = reign;
  const needed = experienceFor(level);
  return (
    <div className="progress">
      <div className="progress-head">
        <span className="rank" aria-hidden="true">{level}</span>
        <Meter
          label={progress.level(level)} value={needed === null ? 1 : experience} max={needed ?? 1} tone="gold"
          display={needed === null ? progress.highest : `${experience} / ${needed} ${progress.experience.toLowerCase()}`}
        />
        <p className={points > 0 ? "points" : "note"}>{points > 0 ? progress.points(points) : progress.noPoints}</p>
        <Explain name={progress.experience}>{progress.how}</Explain>
      </div>
      <div className="split even">
        <AttributeList
          attributes={ruler.attributes} explained
          action={(id) =>
            checkImprovement(dynasty, { kind: "attribute", id }) === null && (
              <button type="button" className="round-button raise" aria-label={progress.raise(t.dynasty.attributes[id].name, ruler.attributes[id] + 1)} onClick={() => command({ kind: "improve", improvement: { kind: "attribute", id } })}>
                +1
              </button>
            )
          }
        />
        <div>
          <h4>{text.traits}</h4>
          <TraitList traits={governorOf(dynasty).traits} reigning />
        </div>
      </div>
      <div>
          <h4><Rich text={progress.abilities(abilities.length, MAX_ABILITIES)} plain /></h4>
          <ul className="abilities">
            {ABILITIES.map(({ id, requires, realm = {} }) => {
              const refusal = checkImprovement(dynasty, { kind: "ability", id });
              const { name, text: about } = t.dynasty.abilities[id];
              return (
                <li key={id} data-state={refusal === "known" ? "known" : refusal === null ? "open" : "closed"}>
                  <div>
                    <strong><Rich text={name} plain /></strong>
                    <span><Rich text={describeBonus(realm).join(", ") || about} plain /></span>
                    {refusal !== "known" && <small><Rich text={progress.requires(t.dynasty.attributes[requires.attribute].name.toLowerCase(), requires.min)} plain /></small>}
                  </div>
                  {refusal === null ? (
                    <button type="button" className="action" aria-label={progress.learn(name)} onClick={() => command({ kind: "improve", improvement: { kind: "ability", id } })}>
                      {progress.learn("").trim()}
                    </button>
                  ) : (
                    refusal === "known" && <em><Rich text={progress.refusals.known} plain /></em>
                  )}
                </li>
              );
            })}
          </ul>
      </div>
    </div>
  );
}

/** Effets réels sur les comptes, avec leur origine : les mêmes que dans l'économie. */
function RealmEffects() {
  const { dynasty } = useDynasty();
  const rows = [
    { label: text.fromRuler, lines: describeBonus(rulerBonus(dynasty)) },
    { label: text.fromCourt, lines: describeBonus(courtBonus(dynasty)) },
  ].filter(({ lines }) => lines.length > 0);
  if (rows.length === 0) return <p className="note"><Rich text={text.noEffects} /></p>;
  return (
    <dl className="realm-effects">
      {rows.map(({ label, lines }) => (
        <div key={label}>
          <dt>{label}</dt>
          {lines.map((line) => <dd key={line}><Rich text={line} /></dd>)}
        </div>
      ))}
    </dl>
  );
}

function Ambition({ campaign }: { campaign: Campaign }) {
  const { title, text: about, value, target, done } = describeAmbition(campaign);
  return (
    <div className="ambition">
      <Meter label={title} value={value} max={target} display={done ? text.ambitionDone : `${value} / ${target}`} tone="gold" />
      <p><Rich text={about} /></p>
    </div>
  );
}

function Abdication({ name, onConfirm }: { name: string; onConfirm: () => void }) {
  const { dynasty, week } = useDynasty();
  const refusal = checkAbdication(dynasty, week);
  const heir = heirOf(dynasty);
  if (refusal || !heir) return <p className="note">{text.abdicate}{t.colon}{text.abdicationRefusals[refusal ?? "heir"]}</p>;
  return (
    <ConfirmButton
      key={name} label={text.abdicate} warning={`${text.abdicateHelp} ${t.dynasty.succession.heir(characterOf(dynasty, heir.id).name)}.`}
      confirm={text.abdicateConfirm} keep={text.keep} onConfirm={onConfirm}
    />
  );
}

