import { Rich } from "@/components/text/Rich";
import type { ReactNode } from "react";
import { ATTRIBUTES, MAX_ATTRIBUTE } from "@/core/dynasty";
import type { AttributeId, Attributes } from "@/core/types";
import { t } from "@/i18n";
import { Explain } from "./Explain";

interface AttributeListProps {
  attributes: Attributes;
  /** Pour un enfant : ce qu'il pourra devenir, en pointillé. */
  promise?: Attributes;
  explained?: boolean;
  action?: (id: AttributeId) => ReactNode;
}

/** Les cinq attributs, en dix cases chacun. */
export function AttributeList({ attributes, promise, explained = false, action }: AttributeListProps) {
  return (
    <ul className="attributes">
      {ATTRIBUTES.map((id) => {
        const { name, does, help } = t.dynasty.attributes[id];
        const value = attributes[id];
        return (
          <li key={id}>
            <span className="attribute-name">
              <strong><Rich text={name} plain /></strong>
              {explained && <small><Rich text={does} plain /></small>}
            </span>
            <span className="pips" role="meter" aria-label={name} aria-valuenow={value} aria-valuemin={1} aria-valuemax={MAX_ATTRIBUTE}>
              {Array.from({ length: MAX_ATTRIBUTE }, (_, index) => (
                <i key={index} data-state={index < value ? "full" : promise && index < Math.round(promise[id]) ? "promise" : "empty"} />
              ))}
            </span>
            <b>{value}</b>
            {explained && <Explain name={name}>{help}</Explain>}
            {action?.(id)}
          </li>
        );
      })}
    </ul>
  );
}
