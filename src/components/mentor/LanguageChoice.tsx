"use client";

import { LANGUAGES, setLanguage } from "@/i18n/language";
import { useLanguage } from "@/state/settings";

/** Chaque langue se nomme dans sa propre langue : on la retrouve même si l'écran est dans l'autre. */
export function LanguageChoice({ label }: { label: string }) {
  const language = useLanguage();
  return (
    <div className="choice-row" role="group" aria-label={label}>
      {LANGUAGES.map(({ id, name }) => <button key={id} type="button" lang={id} aria-pressed={language === id} onClick={() => setLanguage(id)}>{name}</button>)}
    </div>
  );
}
