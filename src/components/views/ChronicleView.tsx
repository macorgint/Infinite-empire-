"use client";

import { HouseChronicle } from "@/components/dynasty/HouseChronicle";
import { ViewSheet } from "@/components/ui/ViewSheet";

/** La chronique impériale est celle de la maison régnante. */
export function ChronicleView() {
  return (
    <ViewSheet view="chronicle">
      <HouseChronicle />
    </ViewSheet>
  );
}
