"use client";

import type { Ownership, OwnershipStatus, ResourceId } from "@/core/types";
import { t } from "@/i18n";
import { powerName, powerRuler } from "@/i18n/worldNames";
import { useWorld } from "@/state/WorldProvider";
import { Icon } from "./Icon";

export function OwnershipTag({ status }: { status: OwnershipStatus }) {
  return (
    <span className="ownership" data-status={status}>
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
      <OwnershipTag status={status} />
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
