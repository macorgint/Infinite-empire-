import type { Campaign, DepositKind, LandmarkKind, Site } from "@/core/types";
import { t } from ".";

/** Nom d'un lieu de la carte, quel qu'il soit. */
export function siteName({ kind, type, name }: Pick<Site, "kind" | "type" | "name">): string {
  if (kind === "landmark") return t.landmarks[type as LandmarkKind].name(name);
  if (kind === "deposit") return t.living.exploration.deposit(t.atlas.deposits[type as DepositKind].name);
  return name;
}
export const siteNameOf = ({ atlas }: Pick<Campaign, "atlas">, id: string): string => (atlas.sites[id] ? siteName(atlas.sites[id]) : t.living.exploration.oldPlace);
