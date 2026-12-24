"use client";

import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";

interface TabsProps<Id extends string> {
  /** Sert à relier chaque onglet à son panneau. */
  name: string;
  label: string;
  tabs: readonly Id[];
  labels: Readonly<Record<Id, string>>;
  current: Id;
  onChange: (tab: Id) => void;
  children: ReactNode;
}

/** Onglets d'un écran : flèches du clavier et défilement sur petit écran. */
export function Tabs<Id extends string>({ name, label, tabs, labels, current, onChange, children }: TabsProps<Id>) {
  const listRef = useRef<HTMLDivElement>(null);
  const isFirst = useRef(true);

  // Un changement d'onglet ramène au début du contenu ; l'onglet ouvert reste visible dans la barre.
  useEffect(() => {
    const list = listRef.current;
    const tab = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (list && tab) list.scrollLeft = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    const sheet = list?.closest<HTMLElement>(".sheet");
    const content = list?.parentElement?.querySelector<HTMLElement>(":scope > .tab-panel");
    if (!list || !sheet || !content) return;
    const start = sheet.scrollTop + content.getBoundingClientRect().top - sheet.getBoundingClientRect().top - list.offsetHeight - 20;
    if (sheet.scrollTop > start) sheet.scrollTop = start;
  }, [current]);

  const moveFocus = (event: KeyboardEvent) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = tabs[(tabs.indexOf(current) + step + tabs.length) % tabs.length]!;
    onChange(next);
    listRef.current?.querySelector<HTMLButtonElement>(`#${name}-tab-${next}`)?.focus();
  };

  return (
    <>
      <div ref={listRef} className="tabs" role="tablist" aria-label={label} onKeyDown={moveFocus}>
        {tabs.map((id) => (
          <button
            key={id}
            id={`${name}-tab-${id}`}
            type="button"
            role="tab"
            aria-selected={id === current}
            aria-controls={`${name}-panel`}
            tabIndex={id === current ? 0 : -1}
            onClick={() => onChange(id)}
          >
            {labels[id]}
          </button>
        ))}
      </div>
      <div id={`${name}-panel`} className="tab-panel" role="tabpanel" aria-labelledby={`${name}-tab-${current}`}>
        {children}
      </div>
    </>
  );
}
