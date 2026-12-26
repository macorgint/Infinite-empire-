"use client";

import { Dialog } from "@/components/dynasty/Dialog";
import { Icon } from "@/components/ui/Icon";
import { LESSON_IDS } from "@/core/mentor/state";
import { settingsTexts as text } from "@/i18n/settingsTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { changeSettings, useLanguage, useSettings, type Quality } from "@/state/settings";
import { useWorld } from "@/state/WorldProvider";
import { LanguageChoice } from "./LanguageChoice";

const QUALITIES: readonly Quality[] = ["light", "standard", "high"];

function Switch({ label, note, value, onChange }: { label: string; note: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={value} onChange={(event) => onChange(event.target.checked)} />
      <span><strong>{label}</strong><small>{note}</small></span>
    </label>
  );
}

/** Paramètres : ils valent pour ce navigateur et ne touchent jamais à la partie. */
export function SettingsDialog() {
  const { settingsOpen } = useGameUi();
  return settingsOpen ? <Panel /> : null;
}

function Panel() {
  useLanguage();
  const { quality, motion, hints, aims } = useSettings();
  const { showWindow } = useGameUi();
  const { campaign: { mentor }, act, restartGuides } = useCampaign();
  const { world } = useWorld();
  const close = () => showWindow("settingsOpen", false);
  const isDone = mentor.done.length >= LESSON_IDS.length;
  return (
    <Dialog className="settings" labelledBy="settings-title" onClose={close}>
      <div className="event-body">
        <header><h2 id="settings-title">{text.title}</h2><button type="button" className="round-button" aria-label={text.close} onClick={close}><Icon name="close" size={20} /></button></header>
        <section>
          <h3>{text.sections.language}</h3>
          <LanguageChoice label={text.language} />
          <p className="note">{text.languageNote}</p>
        </section>
        <section>
          <h3>{text.sections.graphics}</h3>
          <div className="choice-row" role="group" aria-label={text.quality}>
            {QUALITIES.map((id) => <button key={id} type="button" aria-pressed={quality === id} onClick={() => changeSettings({ quality: id })}>{text.qualities[id].name}</button>)}
          </div>
          <p className="note">{text.qualities[quality].text}</p>
          <Switch label={text.motion} note={text.motionNote} value={motion} onChange={(value) => changeSettings({ motion: value })} />
          <p className="note">{text.sound}</p>
        </section>
        <section>
          <h3>{text.sections.gameplay}</h3>
          <Switch label={text.aims} note={text.aimsNote} value={aims} onChange={(value) => changeSettings({ aims: value })} />
        </section>
        <section>
          <h3>{text.sections.tutorial}</h3>
          <Switch label={text.hints} note={text.hintsNote} value={hints} onChange={(value) => changeSettings({ hints: value })} />
          <p><strong>{text.lessons}</strong> {text.lessonsNote(mentor.done.length, LESSON_IDS.length)}</p>
          <div className="choice-row">
            {!isDone && <button type="button" onClick={() => { act({ kind: "lessons", on: !mentor.active }); if (!mentor.active) close(); }}>{mentor.active ? text.pause : text.resume}</button>}
            <button type="button" onClick={() => { restartGuides(); act({ kind: "restartLessons" }); close(); }}>{text.start}</button>
          </div>
        </section>
        <section>
          <h3>{text.sections.game}</h3>
          <p className="note">{text.saved} {text.worldNote(world.seed)}</p>
          <div className="choice-row"><button type="button" aria-haspopup="dialog" onClick={() => { close(); showWindow("worldOpen", true); }}>{text.world}</button></div>
        </section>
      </div>
    </Dialog>
  );
}
