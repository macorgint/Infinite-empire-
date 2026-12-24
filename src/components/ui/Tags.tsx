import type { OwnershipStatus, ResourceId } from "@/core/types";
import { t } from "@/i18n";
import { Icon } from "./Icon";

export function OwnershipTag({ status }: { status: OwnershipStatus }) {
  return (
    <span className="ownership" data-status={status}>
      {t.ownership[status]}
    </span>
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
