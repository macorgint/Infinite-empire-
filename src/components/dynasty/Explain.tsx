import { t } from "@/i18n";

/** Petit « ? » qui ouvre une explication sur place, au doigt comme au clavier. */
export function Explain({ name, children }: { name: string; children: string }) {
  return (
    <details className="explain">
      <summary aria-label={t.dynasty.explain(name)}>?</summary>
      <p>{children}</p>
    </details>
  );
}
