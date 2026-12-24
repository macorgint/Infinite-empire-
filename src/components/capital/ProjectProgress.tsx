"use client";

import { Meter } from "@/components/ui/Meter";
import { weeksFor } from "@/core/calendar";
import { progressOf } from "@/core/capital";
import type { Project } from "@/core/types";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";

export function ProjectProgress({ label, project }: { label: string; project: Project }) {
  const { day } = useCampaign().campaign;
  return (
    <div className="project">
      <Meter
        label={label}
        value={Math.round(progressOf(project, day) * 100)}
        max={100}
        display={t.capital.weeksLeft(weeksFor(project.endDay - day))}
        tone="gold"
      />
    </div>
  );
}
