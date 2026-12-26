"use client";

import { useRealm } from "@/components/realm/useRealm";
import { standingOf } from "@/core/statecraft";
import type { KingdomId } from "@/core/types";
import { formatSigned } from "@/i18n";
import { statecraftTexts as text } from "@/i18n/statecraftTexts";

/** Position d'un royaume envers Nephar : le mot, puis la relation chiffrée. */
export function StandingTag({ id, from }: { id: KingdomId; from?: KingdomId }) {
  const { campaign, playerId } = useRealm();
  const standing = standingOf(campaign, from ?? playerId, id);
  return <span className="standing" data-standing={standing.id} title={`${text.standings[standing.id].text} ${text.reasons[standing.reason]}`}>{text.standings[standing.id].name} <b>{formatSigned(standing.score)}</b></span>;
}
