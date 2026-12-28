"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { Order, Price } from "@/components/realm/parts";
import { Meter } from "@/components/ui/Meter";
import { Icon } from "@/components/ui/Icon";
import { ageDefinition, checkProclaim, outlook } from "@/core/ages";
import { knows } from "@/core/research";
import type { AgeId, AgeNeed, InstitutionId } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { ageTexts as text } from "@/i18n/ageTexts";
import { describeBoons } from "@/i18n/capitalTexts";
import { cityTexts } from "@/i18n/cityTexts";
import { describeLineageRefusal } from "@/i18n/describeLineage";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { AgeEmblem } from "./AgeEmblem";
import { InstitutionChoice } from "./InstitutionChoice";

/** Le prochain âge : ce qu'il demande, ce qu'il apporte, et la cérémonie qui l'ouvre. */
export function AgeProgress() {
  const { campaign, act } = useCampaign();
  const [chosen, setChosen] = useState<InstitutionId | null>(null);
  const { next, needs, choose, progress, ready } = outlook(campaign);
  if (!next) return <section className="tablet-inset"><p><Rich text={text.last} /></p></section>;
  const { cost, institutions, boons, strain, works } = ageDefinition(next);
  const picked = chosen && institutions.includes(chosen) ? chosen : null;
  const refusal = checkProclaim(campaign);
  const reason = refusal ? describeLineageRefusal({ reason: "lineage", area: "age", refusal }) : picked ? null : text.refusals.institution;
  const { name, motto } = text.ages[next];
  return (
    <section className="next-age" data-ready={ready}>
      <header>
        <AgeEmblem age={next} size={68} />
        <div><small>{text.next}</small><h3><Rich text={name} plain /></h3><p><Rich text={motto} /></p></div>
        <span className="age-state"><Rich text={ready ? text.ready : text.notReady} plain /></span>
      </header>
      <Meter label={text.progress} value={progress} max={100} display={`${progress}${t.percent}`} tone="gold" />
      <div className="age-needs">
        <div><h4>{text.foundations}</h4><ul>{needs.filter(({ kind }) => kind === "foundation").map((need) => <Need key={need.id} need={need} />)}</ul></div>
        <div><h4><Rich text={text.pathsTitle(choose)} plain /></h4><ul>{needs.filter(({ kind }) => kind === "path").map((need) => <Need key={need.id} need={need} />)}</ul></div>
      </div>
      <div className="age-gifts">
        <div><h4>{text.gives}</h4><p className="effect"><Rich text={describeBoons(boons).join(", ")} /></p></div>
        <div><h4>{text.costs}</h4><p className="drawback"><Rich text={describeBoons(strain).join(", ")} /></p></div>
        <div><h4>{text.works}</h4><p><Rich text={works.map((id) => cityTexts.works[id].name).join(", ")} /></p></div>
        <div><h4>{text.techs}</h4><p><NewTechs age={next} /></p></div>
      </div>
      <Traits age={next} />
      <h4>{text.institution}</h4>
      <p className="note"><Rich text={text.chooseInstitution} /></p>
      <InstitutionChoice age={next} chosen={picked} onChoose={setChosen} />
      <h4>{text.consequences}</h4>
      <ul className="plain-list">{text.consequenceList.map((line) => <li key={line}><Rich text={line} /></li>)}</ul>
      <p><strong>{text.ceremony}</strong></p>
      <Price cost={cost} />
      <Order label={text.proclaim(name)} refusal={reason} onOrder={() => picked && act({ kind: "proclaimAge", institution: picked })} />
    </section>
  );
}

function Need({ need: { id, value, target, met, techs } }: { need: AgeNeed }) {
  const { research } = useCampaign().campaign;
  const { openTech } = useGameUi();
  return (
    <li data-met={met}>
      <Icon name={met ? "check" : "minus"} size={16} />
      <span>{text.measures[id]}<span className="visually-hidden">. {met ? text.met : text.missing}</span></span>
      <b>{formatNumber(value)} / {formatNumber(target)}</b>
      <span className="need-bar" style={{ inlineSize: `${Math.min(100, (value / Math.max(1, target)) * 100)}%` }} aria-hidden="true" />
      {techs && (
        <span className="need-techs">
          {techs.map((tech) => <button key={tech} type="button" className="text-button" data-known={knows(research, tech)} onClick={() => openTech(tech)}>{t.living.technology.technologies[tech].name}<small> ({knows(research, tech) ? text.known : text.unknown})</small></button>)}
        </span>
      )}
    </li>
  );
}

export function NewTechs({ age }: { age: AgeId }) {
  const { openTech } = useGameUi();
  return <>{ageDefinition(age).techs.map((id) => <button key={id} type="button" className="text-button" onClick={() => openTech(id)}>{t.living.technology.technologies[id].name}</button>)}</>;
}

const TRAITS = Object.keys(text.traits) as (keyof typeof text.traits)[];
/** Visage d'un âge : ce qu'il change dans chaque domaine de la vie. */
export function Traits({ age }: { age: AgeId }) {
  return (
    <details className="disclosure">
      <summary>{text.ages[age].text}</summary>
      <dl className="age-traits">{TRAITS.map((id) => <div key={id}><dt>{text.traits[id]}</dt><dd><Rich text={text.ages[age][id]} /></dd></div>)}</dl>
    </details>
  );
}
