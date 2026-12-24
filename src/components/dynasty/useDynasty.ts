"use client";

import { weekOf } from "@/core/calendar";
import { reignOf, rulerOf } from "@/core/dynasty";
import { useCampaign } from "@/state/CampaignProvider";

/** La maison royale et la semaine en cours : ce dont tous ses écrans ont besoin. */
export function useDynasty() {
  const { campaign, command } = useCampaign();
  const { dynasty } = campaign;
  return { campaign, dynasty, week: weekOf(campaign.day), ruler: rulerOf(dynasty), reign: reignOf(dynasty), command };
}
