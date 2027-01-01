"use client";

import { Rich } from "@/components/text/Rich";
import type { CSSProperties, ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { useCampaign } from "@/state/CampaignProvider";
import { kingdomOf } from "@/core/realm";
import type { KingdomId, ResourceAmounts } from "@/core/types";
import { formatAmount, formatSigned, t } from "@/i18n";
import { amountEntries } from "@/i18n/capitalTexts";
import { kingdomName, weeksText } from "@/i18n/describeRealm";
import { useGameUi } from "@/state/GameUiProvider";
import { useRealm } from "./useRealm";

/** Bannière d'un royaume, à sa couleur sur la carte. */
export function Banner({ id }: { id: KingdomId | null }) {
  return <i className="banner" style={{ background: useRealm().colorOf(id) }} aria-hidden="true" />;
}

/** Nom d'un royaume ; un appui ouvre sa fiche. Le royaume du joueur reste un simple nom. */
export function KingdomLink({ id }: { id: KingdomId }) {
  const { realm, playerId } = useRealm();
  const { openKingdom } = useGameUi();
  const name = kingdomName(realm, id);
  const isOpen = id !== playerId && kingdomOf(realm, id).fallenWeek === null;
  return isOpen ? (
    <button type="button" className="kingdom-link" onClick={() => openKingdom(id)}><Banner id={id} /><Rich text={name} plain /></button>
  ) : (
    <span className="kingdom-link"><Banner id={id} /><Rich text={name} plain /></span>
  );
}

export function KingdomLinks({ ids }: { ids: readonly KingdomId[] }) {
  return ids.length === 0 ? t.realm.none : <span className="kingdom-links">{ids.map((id) => <KingdomLink key={id} id={id} />)}</span>;
}

/** Prix d'un ordre, et sa durée. Ce que l'empire ne peut pas payer est signalé. */
export function Price({ cost, weeks }: { cost: ResourceAmounts; weeks?: number }) {
  const { stocks } = useCampaign().campaign;
  const entries = amountEntries(cost);
  return (
    <ul className="cost" aria-label={t.realm.cost}>
      {entries.length === 0 && <li className="cost-free"><Rich text={t.realm.free} /></li>}
      {entries.map(([id, amount]) => (
        <li key={id} data-resource={id} data-short={stocks[id] < amount}>
          <Icon name={id} size={17} />
          <span className="visually-hidden">{t.resources[id].name}</span>
          {formatAmount(id, amount)}
        </li>
      ))}
      {weeks !== undefined && <li className="cost-days"><Rich text={weeksText(weeks)} /></li>}
    </ul>
  );
}

interface OrderProps {
  label: string;
  /** Nom complet pour les lecteurs d'écran, quand plusieurs boutons ont le même texte. */
  fullLabel?: string;
  refusal: string | null;
  tone?: "danger";
  /** Chemin vers ce qui manque, montré sous le refus. */
  help?: { label: string; go: () => void } | null;
  onOrder: () => void;
}

/** Ordre d'État. Refusé, il reste actionnable et sa raison est écrite dessous. */
export function Order({ label, fullLabel, refusal, tone, help, onOrder }: OrderProps) {
  return (
    <div className="order">
      <button type="button" className="action" data-tone={tone} aria-label={fullLabel} aria-disabled={refusal !== null} onClick={onOrder}>{label}</button>
      {refusal && <p className="order-refusal"><Rich text={refusal} />{help && <> <button type="button" className="text-button" onClick={help.go}>{help.label}</button></>}</p>}
    </div>
  );
}

export interface Reason {
  id: string;
  label: string;
  points: number;
}

/** Raisons d'un jugement, des plus lourdes aux plus légères, avec leur poids. */
export function Reasons({ items, unit = "" }: { items: readonly Reason[]; unit?: string }) {
  const shown = items.filter(({ points }) => Math.round(points) !== 0).toSorted((a, b) => Math.abs(b.points) - Math.abs(a.points));
  if (shown.length === 0) return <p className="note"><Rich text={t.realm.kingdom.nothing} /></p>;
  return (
    <dl className="lines reasons">
      {shown.map(({ id, label, points }) => (
        <div key={id}>
          <dt>{label}</dt>
          <dd data-trend={points < 0 ? "down" : "up"}>{formatSigned(Math.round(points))}{unit}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Les raisons, repliées sous une question. */
export function Why({ label = t.realm.why, ...reasons }: { label?: string; items: readonly Reason[]; unit?: string }) {
  return (
    <details className="disclosure">
      <summary>{label}</summary>
      <Reasons {...reasons} />
    </details>
  );
}

/** Position sur une échelle de -100 à 100. */
export function Balance({ label, value }: { label: string; value: number }) {
  return (
    <div className="opinion">
      <span className="meter-legend"><span>{label}</span><strong>{formatSigned(value)}</strong></span>
      <span className="opinion-scale" style={{ "--position": `${(value + 100) / 2}%` } as CSSProperties} role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={-100} aria-valuemax={100} />
    </div>
  );
}

interface ChoicesProps<Id extends string> {
  label: string;
  options: readonly { id: Id; name: string; text: ReactNode }[];
  current: Id;
  disabled?: boolean;
  onChoose: (id: Id) => void;
}

/** Quelques possibilités dont une seule s'applique, chacune avec sa conséquence. */
export function Choices<Id extends string>({ label, options, current, disabled = false, onChoose }: ChoicesProps<Id>) {
  return (
    <div className="choices" role="group" aria-label={label}>
      {options.map(({ id, name, text }) => (
        <button key={id} type="button" aria-pressed={id === current} disabled={disabled && id !== current} onClick={() => id !== current && onChoose(id)}>
          <strong><Rich text={name} plain /></strong>
          <span>{text}</span>
        </button>
      ))}
    </div>
  );
}

/** Choix dans une liste courte. */
export function Pick({ label, value, options, onPick }: { label: string; value: string; options: readonly (readonly [string, string])[]; onPick: (id: string) => void }) {
  return (
    <label className="pick">
      <span>{label}</span>
      <select value={value} onChange={(event) => onPick(event.target.value)}>{options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
    </label>
  );
}
