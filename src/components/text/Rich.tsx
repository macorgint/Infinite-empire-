"use client";

import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { glossaryTexts, type TermId } from "@/i18n/glossaryTexts";
import { createLexicon, readText, type Lexicon } from "@/i18n/lexicon";
import { useCampaign } from "@/state/CampaignProvider";
import { useLanguage } from "@/state/settings";

const LexiconContext = createContext<Lexicon | null>(null);

/** Tient le lexique de la partie. Il ne change qu'avec un nom ou la langue : un jour qui passe ne redessine aucun texte. */
export function LexiconProvider({ children }: { children: ReactNode }) {
  const { campaign } = useCampaign();
  const language = useLanguage();
  const { realm: { kingdoms }, dynasty: { characters }, families: { houses }, lineage: { courts }, cities: { list } } = campaign;
  const [lexicon, setLexicon] = useState<Lexicon | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- seuls ces noms comptent, pas le reste de la partie.
  const next = useMemo(() => createLexicon(campaign, lexicon), [kingdoms, characters, houses, courts, list, language]);
  if (next !== lexicon) setLexicon(next);
  return <LexiconContext value={next}>{children}</LexiconContext>;
}

/**
 * Texte du jeu, avec ses noms en couleur et ses termes expliqués. `plain` garde les couleurs sans rien de cliquable :
 * c'est la forme à prendre dans un bouton ou un lien.
 */
export function Rich({ text, plain = false }: { text: string | number | false | null | undefined; plain?: boolean }) {
  const lexicon = useContext(LexiconContext);
  const said = typeof text === "number" ? String(text) : text || "";
  const pieces = useMemo(() => readText(said, lexicon), [said, lexicon]);
  return pieces.map(({ text: word, ink, term }, index) =>
    term && !plain ? <Term key={index} id={term} ink={ink}>{word}</Term> : ink ? <span key={index} data-ink={ink}>{word}</span> : word);
}

const GAP = 8;

/** Un mot du glossaire : un appui ouvre une petite carte à côté, un autre, Échap ou un clic ailleurs la referme. */
function Term({ id, ink, children }: { id: TermId; ink: string | null; children: string }) {
  const card = useRef<HTMLSpanElement>(null);
  const word = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  /** L'appui qui referme la carte ne doit pas la rouvrir. */
  const closed = useRef(0);
  const name = useId();
  const { name: title, text } = glossaryTexts.terms[id];

  useEffect(() => {
    const [box, anchor] = [card.current, word.current];
    if (!open || !box || !anchor) return;
    box.showPopover();
    const { left, top, bottom, width } = anchor.getBoundingClientRect();
    const { offsetWidth, offsetHeight } = box;
    const x = Math.max(GAP, Math.min(window.innerWidth - offsetWidth - GAP, left + width / 2 - offsetWidth / 2));
    box.style.left = `${x}px`;
    box.style.top = `${top - offsetHeight - GAP >= GAP ? top - offsetHeight - GAP : Math.min(window.innerHeight - offsetHeight - GAP, bottom + GAP)}px`;
    // Un défilement laisserait la carte loin de son mot.
    const close = () => box.hidePopover();
    window.addEventListener("scroll", close, { capture: true, once: true });
    return () => window.removeEventListener("scroll", close, { capture: true });
  }, [open]);

  return (
    <>
      <button ref={word} type="button" className="term" data-ink={ink ?? undefined} aria-expanded={open} aria-controls={open ? name : undefined} title={glossaryTexts.explain(title)} onClick={(event) => { event.stopPropagation(); setOpen(!open && event.timeStamp - closed.current > 250); }}>{children}</button>
      {open && (
        <span ref={card} id={name} popover="auto" role="note" className="term-card" onToggle={(event) => { if (event.newState === "closed") { closed.current = event.timeStamp; setOpen(false); } }}>
          <strong>{title}</strong>
          <span>{text}</span>
        </span>
      )}
    </>
  );
}
