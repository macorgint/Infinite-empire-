"use client";

import type { IconName } from "@/components/ui/Icon";
import { ADVISOR_ICONS, useCounsel } from "@/components/advisor/useCounsel";
import type { CounselSeverity } from "@/core/types";

export type AffairLevel = "urgent" | "attention" | "minor";
export const AFFAIR_LEVELS: readonly AffairLevel[] = ["urgent", "attention", "minor"];

export interface Affair {
  id: string;
  level: AffairLevel;
  icon: IconName;
  title: string;
  text: string;
  open: () => void;
  dismiss: () => void;
}

const LEVEL_OF: Readonly<Record<CounselSeverity, AffairLevel>> = { urgent: "urgent", decision: "attention", warning: "attention", opportunity: "minor", development: "minor" };

/** Tout ce qui attend le joueur, rangé par urgence : la même liste que celle du Conseil impérial. */
export const useAffairs = (): readonly Affair[] =>
  useCounsel().map(({ key, advisor, severity, title, text, why, open, dismiss }) => ({ id: key, level: LEVEL_OF[severity], icon: ADVISOR_ICONS[advisor], title, text: text || why, open, dismiss }));
