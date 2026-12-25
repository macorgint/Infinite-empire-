import { useId } from "react";
import { COURT_STATIONS, designPortrait, type Station } from "@/components/portrait/design";
import { Body, Headdress, Insignia } from "@/components/portrait/Attire";
import { Beard, Face } from "@/components/portrait/Face";
import { HairBack, HairFront } from "@/components/portrait/Hair";
import { ageAt, reignOf, roleOf } from "@/core/dynasty";
import type { Character, CultureId, Dynasty } from "@/core/types";
import { t } from "@/i18n";
import { nameOf } from "@/i18n/describeDynasty";

interface PortraitProps {
  dynasty: Dynasty;
  person: Character;
  week: number;
  /** Charge à montrer quand la dynastie ne la connaît pas : souverain étranger, général, ambassadeur. */
  station?: Station;
  culture?: CultureId;
}

function stationOf(dynasty: Dynasty, person: Character): Station {
  if (reignOf(dynasty).rulerId === person.id) return "ruler";
  if (dynasty.reigns.some(({ rulerId }) => rulerId === person.id)) return "formerRuler";
  const role = roleOf(dynasty, person.id);
  return role ? COURT_STATIONS[role] : person.royal ? "royal" : "commoner";
}

const SKY = { throne: ["#1f6f78", "#e2c078"], court: ["#26365e", "#c99a6a"], foreign: ["#3a2d5c", "#c98d74"] } as const;

/** Portrait vectoriel d'une personne : le même partout, tiré de ce que la partie sait d'elle. */
export function CharacterPortrait({ dynasty, person, week, station = stationOf(dynasty, person), culture = "sunthrone" }: PortraitProps) {
  const sky = useId();
  const age = ageAt(person, week);
  const design = designPortrait(person, { age, station, culture });
  const { gender, glow, hairColor } = design;
  const isChild = design.stage === "child";
  const [top, bottom] = SKY[station === "sovereign" ? "foreign" : person.royal ? "throne" : "court"];
  // Un casque ou un voile remplace le dessus de la coiffure, jamais ce qui tombe sur les épaules.
  const hair = { gender, index: design.hairstyle, isChild, color: hairColor };
  return (
    <svg className="portrait" viewBox="0 0 120 140" role="img" aria-label={t.dynasty.portrait(nameOf(dynasty, person), age, t.dynasty.genders[gender])} data-gender={gender} data-deceased={person.deathWeek !== null}>
      <defs>
        <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={top} /><stop offset="1" stopColor={bottom} /></linearGradient>
      </defs>
      <path d="M0 0h120v140H0Z" fill={`url(#${sky})`} />
      <circle cx="60" cy="52" r="44" fill="#f2cf7c" opacity={person.royal ? 0.42 : 0.16} />
      <circle cx="60" cy="52" r="49" fill="none" stroke={glow} strokeWidth="1.2" strokeDasharray="22 7 3 7" opacity=".7" />
      <g transform={isChild ? "translate(10.8 25.2) scale(.82)" : undefined}>
        <HairBack {...hair} />
        <Body design={design} />
        <Insignia design={design} />
        <Face design={design} />
        <Beard design={design} />
        <HairFront {...hair} />
        <Headdress design={design} />
      </g>
    </svg>
  );
}
