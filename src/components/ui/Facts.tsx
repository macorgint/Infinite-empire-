import type { ReactNode } from "react";

export interface Fact {
  label: string;
  value: ReactNode;
}

/** Liste de renseignements : un intitulé, une valeur. */
export function Facts({ items }: { items: readonly Fact[] }) {
  return (
    <dl className="facts">
      {items.map(({ label, value }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
