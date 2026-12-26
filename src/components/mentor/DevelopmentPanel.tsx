"use client";

import { useState } from "react";
import { Dialog } from "@/components/dynasty/Dialog";
import { Icon } from "@/components/ui/Icon";
import { ADVICE_AREAS } from "@/core/mentor/advice";
import { mentorTexts } from "@/i18n/mentorTexts";
import { useGameUi } from "@/state/GameUiProvider";
import { useSettings } from "@/state/settings";
import { AREA_ICONS, useDevelopments, type DevelopmentLine } from "./useDevelopments";

const { development: text, areas } = mentorTexts;
/** Conseils visibles sur la carte ; le reste se lit dans la fenêtre. */
const SHOWN = 3;

function Lines({ lines, onOpen }: { lines: readonly DevelopmentLine[]; onOpen?: () => void }) {
  return (
    <ul className="development-list">
      {lines.map(({ key, area, title, text: about, go, open, weight }) => (
        <li key={key} data-urgent={weight >= 80}>
          <button type="button" onClick={() => { onOpen?.(); open(); }}>
            <Icon name={AREA_ICONS[area]} size={20} />
            <span><strong>{title}</strong><span>{about}</span><em>{go}</em></span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Développement de l'empire, posé sur la carte : ce qui aiderait le plus, d'après l'état réel de la partie. */
export function DevelopmentPanel() {
  const { aims } = useSettings();
  return aims ? <Panel /> : null;
}

function Panel() {
  const { showWindow, siting, routeDraft, marchingId } = useGameUi();
  const lines = useDevelopments();
  // Sur un petit écran, la carte passe d'abord : le panneau attend qu'on l'ouvre.
  const [open, setOpen] = useState(() => window.innerWidth > 1100);
  if (siting || routeDraft || marchingId) return null;
  return (
    <section className="development" aria-label={text.title}>
      <button type="button" className="development-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="stability" size={20} /><strong>{text.title}</strong>{lines.length > 0 && <b aria-label={text.count(lines.length)}>{lines.length}</b>}
      </button>
      {open && (
        <div className="development-body">
          {lines.length === 0 ? <p>{text.calm}</p> : <Lines lines={lines.slice(0, SHOWN)} />}
          {lines.length > SHOWN && <button type="button" className="text-button" onClick={() => showWindow("developmentOpen", true)}>{text.more}</button>}
        </div>
      )}
    </section>
  );
}

export function DevelopmentDialog() {
  const { developmentOpen, showWindow } = useGameUi();
  return developmentOpen ? <Everything onClose={() => showWindow("developmentOpen", false)} /> : null;
}

function Everything({ onClose }: { onClose: () => void }) {
  const lines = useDevelopments();
  return (
    <Dialog className="settings" labelledBy="development-title" onClose={onClose}>
      <div className="event-body">
        <header><h2 id="development-title">{text.title}</h2><button type="button" className="round-button" aria-label={text.hide} onClick={onClose}><Icon name="close" size={20} /></button></header>
        <p>{lines.length === 0 ? text.calm : text.intro}</p>
        {ADVICE_AREAS.map((area) => {
          const group = lines.filter((line) => line.area === area);
          return group.length > 0 && <section key={area}><h3>{areas[area]}</h3><Lines lines={group} onOpen={onClose} /></section>;
        })}
      </div>
    </Dialog>
  );
}
