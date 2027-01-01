"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { counselTexts as text } from "@/i18n/counselTexts";
import { t } from "@/i18n";
import { useGameUi } from "@/state/GameUiProvider";
import { changeSettings, settingsNow, useSettings } from "@/state/settings";
import { ADVISOR_ICONS, useCounsel } from "./useCounsel";

/** Conseils visibles sur la carte ; le reste s'entend dans la salle du Conseil. */
const SHOWN = 3;

/** Conseil impérial, posé sur la carte : compact, réductible, et jamais devant une tâche en cours. */
export function AdvisorPanel() {
  const { aims } = useSettings();
  const { siting, routeDraft, marchingId } = useGameUi();
  return aims && !siting && !routeDraft && !marchingId ? <Panel /> : null;
}

function Panel() {
  const { showWindow } = useGameUi();
  const lines = useCounsel();
  // Sur un petit écran, la carte passe d'abord : le panneau attend qu'on l'ouvre.
  const [open, setOpen] = useState(() => settingsNow().advisorOpen && window.innerWidth > 1100);
  const toggle = () => { setOpen(!open); changeSettings({ advisorOpen: !open }); };
  const urgent = lines.filter(({ severity }) => severity === "urgent").length;
  return (
    <section className="development advisor-panel" aria-label={text.title}>
      <button type="button" className="development-head" aria-expanded={open} title={open ? text.minimize : text.expand} onClick={toggle}>
        <Icon name="scroll" size={20} /><strong>{text.title}</strong>{lines.length > 0 && <b data-urgent={urgent > 0} aria-label={text.count(lines.length)}>{lines.length}</b>}
      </button>
      {open && (
        <div className="development-body">
          {lines.length === 0 ? <p><Rich text={text.calm} /></p> : (
            <ul className="development-list">
              {lines.slice(0, SHOWN).map(({ key, advisor, severity, title, text: about, go, open: follow, dismiss }) => (
                <li key={key} data-severity={severity}>
                  <button type="button" onClick={follow}>
                    <Icon name={ADVISOR_ICONS[advisor]} size={20} />
                    <span><small>{text.severities[severity]}</small><strong><Rich text={title} plain /></strong>{about && <span><Rich text={about} plain /></span>}<em><Rich text={go} plain /></em></span>
                  </button>
                  <button type="button" className="advisor-dismiss" aria-label={t.dispatches.dismiss(title)} title={text.dismiss} onClick={dismiss}><Icon name="close" size={14} /></button>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="text-button" aria-haspopup="dialog" onClick={() => showWindow("advisorOpen", true)}>{text.more}</button>
        </div>
      )}
    </section>
  );
}
