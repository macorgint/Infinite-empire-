"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { t } from "@/i18n";

interface TipProps {
  label: string;
  progress: string;
  title: string;
  text: string;
  show: string;
  isLast: boolean;
  /** Message de réussite, quand le joueur vient de faire ce que le conseil proposait. */
  success?: string | null;
  onShow: () => void;
  onNext: () => void;
  onStop: () => void;
}

/** Un conseil à la fois. Une fois l'écran ouvert, il se replie pour le laisser voir. */
export function Tip({ label, progress, title, text, show, isLast, success = null, onShow, onNext, onStop }: TipProps) {
  const [shown, setShown] = useState(false);
  const { guide } = t.economy;
  return (
    <aside className="guide" data-shown={shown} data-success={success !== null} aria-label={label}>
      <header>
        <div>
          <span><Rich text={progress} plain /></span>
          <h2><Rich text={title} plain /></h2>
        </div>
        <button type="button" className="round-button" aria-label={guide.stop} onClick={onStop}>
          <Icon name="close" size={18} />
        </button>
      </header>
      {success ? <strong role="status"><Icon name="check" size={18} />{success}</strong> : <p><Rich text={text} /></p>}
      <footer>
        <button type="button" className="text-button" onClick={() => {
            setShown(true);
            onShow();
          }}>
          {show}
        </button>
        <button type="button" className="action" onClick={onNext}>
          {isLast ? guide.done : guide.next}
        </button>
      </footer>
    </aside>
  );
}
