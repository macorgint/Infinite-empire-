"use client";

import { Rich } from "@/components/text/Rich";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Icon } from "@/components/ui/Icon";
import { DAYS_PER_WEEK } from "@/core/calendar";
import { isWaiting } from "@/core/campaign";
import { DAY_LENGTH, SPEEDS, listUpcoming } from "@/core/simulation";
import { formatTenth, t } from "@/i18n";
import { describeUpcoming } from "@/i18n/describeLiving";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

const { time: text } = t.living;

/** Une touche ne commande le temps que si le joueur n'écrit pas et qu'aucune fenêtre n'attend. */
const isBusy = (target: EventTarget | null) => target instanceof HTMLElement && (target.closest("input, select, textarea, [contenteditable]") !== null || document.querySelector("dialog[open]") !== null);

/** Commandes du temps, visibles sur tous les écrans : date, pause, allure et moments à venir. */
export function TimeControls() {
  const { campaign, date, setClock } = useCampaign();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { clock, day } = campaign;
  const { paused, speed } = clock;
  const waiting = isWaiting(campaign);

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isBusy(event.target)) return;
      const chosen = SPEEDS[Number(event.key) - 1];
      if (event.key === " ") {
        // Sur un bouton, la barre d'espace garde son rôle.
        if (event.target instanceof HTMLElement && event.target.closest("button, a, summary, [role=tab]")) return;
        event.preventDefault();
        setClock({ paused: !paused });
      } else if (chosen) setClock({ speed: chosen, paused: false });
    };
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  }, [paused, setClock]);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const state = waiting ? "waiting" : paused ? "paused" : "running";
  return (
    <div ref={ref} className="time" role="group" aria-label={text.label} data-state={state}>
      <button type="button" className="time-play" aria-label={paused ? text.play : text.pause} title={paused ? text.play : text.pause} onClick={() => setClock({ paused: !paused })}>
        <Icon name={paused ? "play" : "pause"} size={24} />
      </button>
      <button type="button" className="time-date" aria-expanded={open} title={text.upcoming} onClick={() => setOpen(!open)}>
        <strong><Rich text={text.date(date.day, t.seasons[date.season])} plain /></strong>
        <span><Rich text={waiting ? text.waiting : paused ? text.paused : text.subdate(date.year, date.week)} plain /></span>
        <i className="time-week" style={{ "--fill": `${((day % DAYS_PER_WEEK) / DAYS_PER_WEEK) * 100}%` } as CSSProperties} aria-hidden="true" />
      </button>
      <div className="time-speeds" role="group" aria-label={text.speed}>
        {SPEEDS.map((id, index) => (
          <button key={id} type="button" aria-pressed={id === speed} aria-label={text.speeds[id]} title={`${text.speeds[id]}, ${text.pace(formatTenth(DAY_LENGTH[id] / 1000))}`} onClick={() => setClock({ speed: id, paused: false })}>
            <span aria-hidden="true">{Array.from({ length: index + 1 }, (_, bar) => <i key={bar} />)}</span>
            <small>{text.speeds[id]}</small>
          </button>
        ))}
      </div>
      {open && <Coming onClose={() => setOpen(false)} />}
    </div>
  );
}

const SHOWN = 8;

/** Ce qui est déjà prévu, du plus proche au plus lointain, et le réglage des arrêts. */
function Coming({ onClose }: { onClose: () => void }) {
  const { campaign, date, setClock } = useCampaign();
  const { openLink } = useGameUi();
  const items = useMemo(() => listUpcoming(campaign).slice(0, SHOWN), [campaign]);
  return (
    <div className="time-coming" role="dialog" aria-label={text.upcoming}>
      <header>
        <div>
          <h2>{text.upcoming}</h2>
          <p>{text.date(date.day, t.seasons[date.season])}. {text.subdate(date.year, date.week)}.</p>
        </div>
        <button type="button" className="round-button" aria-label={text.close} onClick={onClose}><Icon name="close" size={18} /></button>
      </header>
      {items.length === 0 ? <p><Rich text={text.nothing} /></p> : (
        <ol>
          {items.map((item) => (
            <li key={item.id}>
              <span>{text.kinds[item.kind]}</span>
              {item.link ? <button type="button" className="text-button" onClick={() => { onClose(); openLink(item.link!); }}>{describeUpcoming(campaign, item)}</button> : <strong><Rich text={describeUpcoming(campaign, item)} plain /></strong>}
              <small><Rich text={text.in(item.day - campaign.day)} plain /></small>
            </li>
          ))}
        </ol>
      )}
      <label className="time-alarm">
        <input type="checkbox" checked={campaign.clock.pauseOnAlarm} onChange={(event) => setClock({ pauseOnAlarm: event.target.checked })} />
        {text.alarm}
      </label>
      <p className="note"><Rich text={text.help} /></p>
    </div>
  );
}
