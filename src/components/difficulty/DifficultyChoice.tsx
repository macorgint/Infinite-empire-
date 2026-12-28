"use client";

import { Rich } from "@/components/text/Rich";
import { DEFAULT_DIFFICULTY, DIFFICULTY_IDS } from "@/core/difficulty";
import type { DifficultyId } from "@/core/types";
import { difficultyTexts as text } from "@/i18n/difficultyTexts";

const ROWS = ["economy", "courts", "war", "recovery"] as const;

/** Emblème d'un niveau : une fleur, une couronne, un soleil sur la double pyramide. */
function Emblem({ id }: { id: DifficultyId }) {
  return (
    <svg className="destiny-emblem" viewBox="0 0 96 72" aria-hidden="true">
      {id === "noble" && <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M48 66V40M48 40C36 38 28 28 28 14c10 3 17 10 20 26 3-16 10-23 20-26 0 14-8 24-20 26Z" /><path d="M48 40c-4-10-4-22 0-32 4 10 4 22 0 32ZM48 58c-8 0-14-4-18-10M48 58c8 0 14-4 18-10" /></g>}
      {id === "prince" && <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"><path d="M18 56h60v8H18zM20 50 14 20l18 14L48 10l16 24 18-14-6 30Z" /><circle cx="48" cy="40" r="5" fill="currentColor" stroke="none" /></g>}
      {id === "pharaoh" && <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"><path d="M6 66 38 30l32 36ZM44 37l12-13 34 42H70" /><circle cx="48" cy="14" r="8" fill="currentColor" stroke="none" /><path d="M30 14H16M66 14h14M36 4l-8-3M60 4l8-3" strokeLinecap="round" /></g>}
    </svg>
  );
}

/** Les trois destins, côte à côte. Le même choix sert à commencer une partie et à en changer le niveau. */
export function DifficultyChoice({ value, onPick }: { value: DifficultyId; onPick: (id: DifficultyId) => void }) {
  return (
    <div className="destinies" role="radiogroup" aria-label={text.title}>
      {DIFFICULTY_IDS.map((id) => {
        const { name, tag, text: about, challenge, points, player } = text.levels[id];
        return (
          <label key={id} className="destiny" data-level={id}>
            <input type="radio" name="difficulty" value={id} checked={value === id} onChange={() => onPick(id)} />
            <span className="destiny-head"><Emblem id={id} /><strong><Rich text={name} plain /></strong><small>{tag}{id === DEFAULT_DIFFICULTY && <b>{text.recommended}</b>}</small></span>
            <span className="destiny-body">
              <span className="destiny-about"><Rich text={about} plain /></span>
              <span className="destiny-challenge"><b>{text.challenge}</b>{challenge}</span>
              {ROWS.map((row) => <span key={row} className="destiny-row"><b>{text.rows[row]}</b>{points[row]}</span>)}
              <em><Rich text={player} plain /></em>
            </span>
          </label>
        );
      })}
    </div>
  );
}
