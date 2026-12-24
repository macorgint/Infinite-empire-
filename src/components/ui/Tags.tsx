"use client";

import type { CSSProperties } from "react";
import { KingdomLink } from "@/components/realm/parts";
import { useRealm } from "@/components/realm/useRealm";
import { holderOf, landOf, statusOf } from "@/core/realm";
import type { ProvinceId, ResourceId } from "@/core/types";
import { t } from "@/i18n";
import { kingdomName } from "@/i18n/describeRealm";
import { Icon } from "./Icon";

/** Statut actuel d'une province, à la couleur de celui qui la tient. */
export function LandTag({ landId }: { landId: ProvinceId }) {
  const { realm, colorOf } = useRealm();
  return <span className="ownership" style={{ "--status": colorOf(holderOf(landOf(realm, landId))) } as CSSProperties}>{t.realm.statuses[statusOf(realm, landId)]}</span>;
}

/** Statut, avec le royaume propriétaire et celui qui occupe la province. */
export function LandHolder({ landId }: { landId: ProvinceId }) {
  const { realm } = useRealm();
  const { ownerId, occupierId } = landOf(realm, landId);
  return (
    <>
      <LandTag landId={landId} />
      <small>{ownerId ? <KingdomLink id={ownerId} /> : t.info.unclaimedHolder}</small>
      {occupierId && occupierId !== ownerId && <small>{t.realm.heldBy(kingdomName(realm, occupierId))}</small>}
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
