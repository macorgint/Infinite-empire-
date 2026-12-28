"use client";

import { Rich } from "@/components/text/Rich";
import { Icon } from "@/components/ui/Icon";
import { useCounselPath } from "@/components/advisor/useCounsel";
import type { Diagnosis } from "@/core/advisor";
import { diagnosisTexts as text, describeCause, describeCure, describeDiagnosis } from "@/i18n/diagnosisTexts";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";

/** Un problème en quatre réponses : ce qui se passe, pourquoi, ce qui suivra, et que faire. Chaque bouton mène à l'action. */
export function DiagnosisCard({ item, open = false }: { item: Diagnosis; open?: boolean }) {
  const { campaign, act } = useCampaign();
  const follow = useCounselPath();
  const { title, what, next } = describeDiagnosis(campaign, item);
  return (
    <details className="diagnosis" data-tone={item.tone} open={open}>
      <summary><Icon name="alert" size={18} /><strong><Rich text={title} plain /></strong><span><Rich text={what} plain /></span></summary>
      <div className="diagnosis-body">
        <section>
          <h5>{text.why}</h5>
          <ul>{item.causes.map((cause, rank) => { const { label, value } = describeCause(cause); return <li key={rank}><span>{label}</span>{value && <b>{value}</b>}</li>; })}</ul>
        </section>
        <section><h5>{text.next}</h5><p><Rich text={next} /></p></section>
        <section>
          <h5>{text.cure}</h5>
          <div className="diagnosis-cures">
            {item.cures.map((cure) => <button key={`${cure.id}-${cure.work ?? ""}`} type="button" className="text-button" onClick={() => (cure.id === "resume" && item.work ? act({ kind: "pauseWork", id: item.work.id }) : follow(cure.path))}>{describeCure(cure)}</button>)}
          </div>
        </section>
      </div>
    </details>
  );
}

export function DiagnosisList({ items, openFirst = false, calm = false }: { items: readonly (Diagnosis | null)[]; openFirst?: boolean; calm?: boolean }) {
  const found = items.filter((one): one is Diagnosis => one !== null);
  if (found.length === 0) return calm ? <p className="note"><Icon name="check" size={17} /> {text.none}</p> : null;
  return <div className="diagnoses" role="group" aria-label={`${text.heading}${t.colon}${found.length}`}>{found.map((item, rank) => <DiagnosisCard key={`${item.id}-${item.cityId}-${item.work?.id ?? ""}`} item={item} open={openFirst && rank === 0} />)}</div>;
}
