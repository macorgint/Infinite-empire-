import type { ReactNode } from "react";
import { SubNav } from "@/components/layout/SubNav";
import type { ViewId } from "@/core/types";
import { t } from "@/i18n";
import { Icon } from "./Icon";

/** Feuille de parchemin commune à toutes les vues du tableau de bord impérial. */
export function ViewSheet({ view, action, heading, children }: { view: ViewId; action?: ReactNode; /** Remplace le titre de la vue. */ heading?: { title: string; subtitle: string }; children: ReactNode }) {
  const { title, subtitle } = heading ?? t.views[view];
  return (
    <article className="sheet" aria-labelledby={`${view}-title`}>
      <header className="sheet-header">
        <span className="sheet-emblem">
          <Icon name={view} size={30} />
        </span>
        <div>
          <h2 id={`${view}-title`}>{title}</h2>
          <p>{subtitle}</p>
        </div>
        {action}
      </header>
      <SubNav view={view} />
      {children}
    </article>
  );
}
