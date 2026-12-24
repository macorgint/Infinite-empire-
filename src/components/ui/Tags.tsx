"use client";

import type { CSSProperties } from "react";
import type { Ownership, OwnershipStatus, Power, ResourceId } from "@/core/types";
import { powerColor } from "@/game/config/allegiance";
import { t } from "@/i18n";
import { powerName, powerRuler } from "@/i18n/worldNames";
import { useWorld } from "@/state/WorldProvider";
import { Icon } from "./Icon";

/** `power` donne à chaque empire étranger sa propre couleur. */
export function OwnershipTag({ status, power }: { status: OwnershipStatus; power?: Power }) {
  return (
    <span className="ownership" style={{ "--status": powerColor(power, status) } as CSSProperties}>
      {t.ownership[status]}
    </span>
  );
}

/** Allégeance, avec le royaume et son souverain. */
export function OwnershipFact({ ownership: { status, powerId } }: { ownership: Ownership }) {
  const { index } = useWorld();
  const power = index.power(powerId);
  return (
    <>
      <OwnershipTag status={status} power={power} />
      <small>
        {power
          ? power.kind === "empire"
            ? powerName(power)
            : `${powerName(power)}, ${powerRuler(power)}`
          : t.info.unclaimedHolder}
      </small>
    </>
  );
}

export function ResourceTag({ id }: { id: ResourceId }) {
  return (
    <span className="resource-tag" data-resource={id}>
      <Icon name={id} size={18} />
      {t.resources[id].name}
    </span>
  );
}
