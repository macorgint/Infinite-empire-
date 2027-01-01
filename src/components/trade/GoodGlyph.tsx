import { Rich } from "@/components/text/Rich";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { CATALOGUE, isBasic } from "@/core/trade";
import type { AdvancedGood, GoodId } from "@/core/types";
import { goodName } from "@/i18n/goodNames";

/** Signe de chaque marchandise travaillée, tracé dans un carré de 24 × 24. */
const SIGNS: Record<AdvancedGood, ReactNode> = {
  components: <><path d="M4 8h7v7H4zM13 11h7v7h-7z" /><path d="M11 10h4v1M9 15v2h4" /></>,
  alloys: <><path d="m3 16 3-5h7l-3 5zM11 11l3-5h7l-3 5z" /><path d="M10 16h8l3-5" /></>,
  energyCells: <><path d="M7 5h10v15H7zM10 5V3h4v2" /><path d="m13 8-3 5h4l-3 4" /></>,
  equipment: <><circle cx="12" cy="12" r="3" /><path d="M12 4v3M12 17v3M4 12h3M17 12h3M6.500 6.500l2 2M15.500 15.500l2 2M17.500 6.500l-2 2M8.500 15.500l-2 2" /></>,
  medicines: <><path d="M9 3h6M10 3v5l-4 8c-1 3 0 5 3 5h6c3 0 4-2 3-5l-4-8V3" /><path d="M12 12v5M9.500 14.500h5" /></>,
  provisions: <><path d="M6 9c-2 4-2 11 1 11h10c3 0 3-7 1-11Z" /><path d="M7 9c0-3 2-3 3-5h4c1 2 3 2 3 5M9 14h6" /></>,
  rareMinerals: <><path d="m12 3 4 6-4 12-4-12Z" /><path d="M8 9h8M6 12l-3 4 4 4M18 12l3 4-4 4" /></>,
  goldwork: <><path d="M5 6c1 9 13 9 14 0M7 12l-2 8M17 12l2 8M8 20h8" /><circle cx="12" cy="15.500" r="2" /></>,
  textiles: <><path d="M5 4h14v13c-2 0-2 3-4 3s-2-3-4-3-2 3-4 3-2-3-2-3Z" /><path d="M5 9h14M9 4v13M15 4v13" /></>,
  resonators: <><circle cx="12" cy="12" r="2" /><path d="M7.500 7.500a6.500 6.500 0 0 0 0 9M16.500 7.500a6.500 6.500 0 0 1 0 9M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14" /></>,
  armaments: <><path d="M5 21 17 6M14 5l6-2-1 6z" /><path d="m19 21-7-9M8 7 5 3" /></>,
  reactorParts: <><path d="M12 3 20 7.500v9L12 21l-8-4.500v-9Z" /><circle cx="12" cy="12" r="3.500" /><path d="M12 8.500V3M9 14l-5 2.500M15 14l5 2.500" /></>,
  prototypes: <><path d="M6 20h12M8 20c-4-6 0-9 4-9s8 3 4 9M12 11V7" /><circle cx="12" cy="5" r="2" /></>,
  // Le Summ se reconnaît à sa tige à trois feuilles, le Summat à son flacon taillé autour d'un cristal.
  summ: <><path d="M12 21V9M12 15c-5 0-7-3-7-7 5 0 7 3 7 7ZM12 13c5 0 7-3 7-7-5 0-7 3-7 7ZM12 9c-2-2-2-4 0-6 2 2 2 4 0 6Z" /></>,
  summat: <><path d="M8 3h8v4l3 4v8l-2 2H7l-2-2v-8l3-4Z" /><path d="m12 10 3 3.500-3 5-3-5Z" /></>,
  relics: <><path d="M8 21h8M9 21c-5-5-4-11 0-13h6c4 2 5 8 0 13M9 8V5h6v3" /><path d="M9 13h6M10 16.500h4" /></>,
};

export const GoodSign = ({ id, size = 22 }: { id: GoodId; size?: number }) =>
  isBasic(id) ? <Icon name={id} size={size} /> : <svg className="good-sign" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">{SIGNS[id]}</svg>;

/** Marchandise nommée, avec son signe et la couleur de sa classe. */
export const GoodTag = ({ id, children }: { id: GoodId; children?: ReactNode }) => (
  <span className="good-tag" data-class={CATALOGUE[id].class}><GoodSign id={id} />{children}<span><Rich text={goodName(id)} plain /></span></span>
);
