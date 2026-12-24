import type { Landmark, Province, Region, Settlement } from "@/core/types";
import { t } from "./index";

/** Le monde ne contient que des noms propres : les tournures dépendent de la langue. */
export const regionName = ({ kind, name }: Region) => t.regions[kind].name(name);

export const landmarkName = ({ kind, name }: Landmark) => t.landmarks[kind].name(name);

export const describeProvince = (province: Province, region: Region) =>
  `${t.regions[region.kind].description} ${t.waterSources[province.water.source].description}`;

export const describeSettlement = ({ type }: Settlement) => t.settlementTypes[type].description;
