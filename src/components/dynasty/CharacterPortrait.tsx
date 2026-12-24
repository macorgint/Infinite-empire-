import { useId, type ReactNode } from "react";
import { ageAt, reignOf, roleOf } from "@/core/dynasty";
import type { Character, CourtRole, Dynasty } from "@/core/types";
import { t } from "@/i18n";
import { nameOf } from "@/i18n/describeDynasty";

type Tone = readonly [light: string, dark: string];

const SKINS: readonly Tone[] = [["#d9a074", "#b0744a"], ["#c68a5c", "#99603a"], ["#b87a4b", "#8d5632"], ["#94603c", "#6b4027"], ["#6f4630", "#4d2f20"]];
const HAIR: readonly string[] = ["#17294b", "#1c1518", "#3a2218", "#2a1a22", "#57301c", "#101a2c"];
const EYES: readonly string[] = ["#1c5c60", "#4a2f1a", "#2f5b34", "#2f4a80"];
const ROBES: readonly Tone[] = [["#238a87", "#155f5e"], ["#a4472f", "#75301f"], ["#2f4f8a", "#1d3563"], ["#7a4a78", "#543254"], ["#6d7f3a", "#4a5826"], ["#c9975a", "#96683a"]];
/** Couleur du pectoral de chaque charge. */
const SEALS: Readonly<Record<CourtRole, string>> = {
  vizier: "#2f4f8a", priest: "#f4ead2", treasurer: "#d3a74f", architect: "#c9975a", commander: "#a4472f", scholar: "#59c4bb",
};

const FACES: readonly string[] = [
  "M41 50c0 26 8 39 19 39s19-13 19-39c0-14-38-14-38 0Z",
  "M41 50c0 23 5 34 13 38q6 2 12 0c8-4 13-15 13-38 0-14-38-14-38 0Z",
  "M42 49c0 28 8 42 18 42s18-14 18-42c0-13-36-13-36 0Z",
  "M40 52c0 22 9 35 20 35s20-13 20-35c0-15-40-15-40 0Z",
];

/** Coiffures : ce qui passe derrière la tête, puis ce qui la couvre. */
const STYLES: readonly { back: (hair: string) => ReactNode; front: (hair: string) => ReactNode }[] = [
  {
    back: (hair) => <><path d="M33 54C27 82 25 100 20 118h80c-5-18-7-36-13-64Z" fill={hair} /><path d="M31 66h14M29 78h15M27 90h16M25 102h17M89 66H75M91 78H76M93 90H77M95 102H78" stroke="#d3a74f" strokeWidth="3" /></>,
    front: (hair) => <path d="M33 56c0-26 10-36 27-36s27 10 27 36c-8-9-17-11-27-11s-19 2-27 11Z" fill={hair} />,
  },
  {
    back: (hair) => <path d="M34 50c-3 18-3 30-1 40h54c2-10 2-22-1-40Z" fill={hair} />,
    front: (hair) => <path d="M34 60c-2-28 9-40 26-40s28 12 26 40c-3-8-6-12-9-14-11 3-23 3-34 0-3 2-6 6-9 14Z" fill={hair} />,
  },
  {
    back: (hair) => <g stroke={hair} strokeWidth="6" strokeLinecap="round" strokeDasharray="5 3.5"><path d="M37 56 32 106M42 60 40 110M83 56l5 50M78 60l2 50" fill="none" /></g>,
    front: (hair) => <path d="M35 58c-1-26 10-38 25-38s26 12 25 38c-6-12-14-15-25-15s-19 3-25 15Z" fill={hair} />,
  },
  {
    back: () => null,
    front: (hair) => <path d="M39 54c-2-22 7-32 21-32s23 10 21 32c-3-9-8-13-21-13s-18 4-21 13Z" fill={hair} />,
  },
  {
    back: (hair) => <><circle cx="60" cy="15" r="11" fill={hair} /><path d="M50 21h20" stroke="#59c4bb" strokeWidth="3" /></>,
    front: (hair) => <path d="M38 56c-2-24 8-35 22-35s24 11 22 35c-4-11-10-14-22-14s-18 3-22 14Z" fill={hair} />,
  },
  {
    back: () => null,
    front: (hair) => <path d="M40 48c1-17 8-25 20-25s19 8 20 25c-6-6-12-8-20-8s-14 2-20 8Z" fill={hair} opacity=".5" />,
  },
];

const Crown = () => (
  <g stroke="#8c6727" strokeWidth="1">
    <path d="M35 51c7-8 15-10 25-10s18 2 25 10l1 6c-8-8-17-10-26-10s-18 2-26 10Z" fill="#d3a74f" stroke="none" />
    <path d="M41 25 36 6l13 9L60 1l11 14 13-9-5 19v18c-10-5-28-5-38 0Z" fill="#d3a74f" />
    <path d="m60 9 5 8-5 9-5-9Z" fill="#59c4bb" stroke="#17626a" />
    <path d="M42 33q18-6 36 0" fill="none" stroke="#a4472f" strokeWidth="2.5" />
    <circle cx="60" cy="44" r="4" fill="#a4472f" stroke="#f0d38a" />
  </g>
);

/** Bandeau des membres de la famille royale. */
const Diadem = () => (
  <g>
    <path d="M38 46q22-10 44 0" fill="none" stroke="#d3a74f" strokeWidth="3.5" />
    <circle cx="60" cy="41.5" r="3.2" fill="#59c4bb" stroke="#f0d38a" strokeWidth="1" />
  </g>
);

interface PortraitProps {
  dynasty: Dynasty;
  person: Character;
  week: number;
}

/**
 * Portrait provisoire, dessiné à partir du visage, de l'âge et du rang de la personne.
 * Une image de `public/assets/portraits` pourra le remplacer sans toucher au reste.
 */
export function CharacterPortrait({ dynasty, person, week }: PortraitProps) {
  const sky = useId();
  const age = ageAt(person, week);
  const { look, gender, royal } = person;
  const isRuler = reignOf(dynasty).rulerId === person.id;
  const wasRuler = dynasty.reigns.some(({ rulerId }) => rulerId === person.id);
  const role = roleOf(dynasty, person.id);
  const isChild = age < 13;
  const [skin, shade] = SKINS[look.skin % SKINS.length]!;
  const [robe, fold] = ROBES[look.robe % ROBES.length]!;
  const hair = age >= 62 ? "#d8d2c6" : age >= 50 ? "#7d7a7c" : HAIR[look.hair % HAIR.length]!;
  // Les hommes portent rarement la longue perruque, sauf sur le trône.
  const style = STYLES[isChild ? 3 : isRuler ? look.hair % 2 : gender === "man" && look.hair < 2 ? 3 + look.hair * 2 : look.hair % STYLES.length]!;
  const hasBeard = gender === "man" && age >= 20 && (isRuler || (look.face + look.eyes) % 2 === 0);

  return (
    <svg className="portrait" viewBox="0 0 120 140" role="img" aria-label={t.dynasty.portrait(nameOf(dynasty, person), age)} data-deceased={person.deathWeek !== null}>
      <defs>
        <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={royal ? "#1f6f78" : "#2d3f66"} />
          <stop offset="1" stopColor={royal ? "#e2c078" : "#c99a6a"} />
        </linearGradient>
      </defs>
      <path d="M0 0h120v140H0Z" fill={`url(#${sky})`} />
      <circle cx="60" cy="50" r="43" fill="#f2cf7c" opacity={royal ? ".55" : ".22"} />
      <g transform={isChild ? `translate(${60 - 60 * 0.8} ${140 - 140 * 0.8}) scale(.8)` : undefined}>
        {style.back(hair)}
        <path d="M51 82h18v22H51Z" fill={shade} />
        <path d="M12 140c3-22 20-32 48-32s45 10 48 32Z" fill={robe} />
        <path d="M12 140c2-14 9-23 22-28l-6 28ZM108 140c-2-14-9-23-22-28l6 28Z" fill={fold} />
        {isRuler || wasRuler ? (
          <>
            <path d="M26 140c4-20 16-30 34-30s30 10 34 30Z" fill="#d3a74f" />
            <path d="M33 140c4-16 13-24 27-24s23 8 27 24Z" fill="#238a87" />
            <path d="M40 140c3-12 9-18 20-18s17 6 20 18Z" fill="#a4472f" />
            <path d="M46 140c2-8 6-12 14-12s12 4 14 12Z" fill="#d3a74f" />
          </>
        ) : (
          <>
            <path d="M44 109q16 22 32 0l-6-4H50Z" fill={skin} />
            <path d="M43 108q17 25 34 0" fill="none" stroke={royal ? "#d3a74f" : "#e6d3a8"} strokeWidth={royal ? 6 : 3} />
            {role && <path d="m60 121 8 8-8 9-8-9Z" fill={SEALS[role]} stroke="#8c6727" strokeWidth="1.5" />}
          </>
        )}
        <path d={FACES[look.face % FACES.length]} fill={skin} />
        <path d="M60 89c11-1 19-13 19-39 0-5-4-8-9-9 5 20 1 38-10 48Z" fill={shade} opacity=".45" />
        <path d={isChild ? "M44 57q6-3 12-.5M76 57q-6-3-12-.5" : "M43 57.500q6-4 13-.5M77 57.500q-6-4-13-.5"} stroke={age >= 62 ? "#a9a29a" : "#2a1a12"} strokeWidth={gender === "man" ? 2.6 : 1.8} fill="none" />
        <path d="M44 63.500q6-5 12 0-6 3.5-12 0Zm20 0q6-5 12 0-6 3.5-12 0Z" fill="#fbf1da" />
        <circle cx="50.5" cy="63" r={isChild ? 2.6 : 2} fill={EYES[look.eyes % EYES.length]} />
        <circle cx="69.5" cy="63" r={isChild ? 2.6 : 2} fill={EYES[look.eyes % EYES.length]} />
        <path d={isChild ? "M44 63.500q6-5 12 0M64 63.500q6-5 12 0" : "M44 63.500l-5 1.500M76 63.500l5 1.500M44 63.500q6-5 12 0M64 63.500q6-5 12 0"} stroke="#1d1410" strokeWidth="1.7" fill="none" strokeLinecap="round" />
        <path d="M60 61v11q-3 2.5-4.5 0" stroke={shade} strokeWidth="1.6" fill="none" />
        <path d="M53.5 79q3.5-2 6.5-.5 3-1.5 6.5.5-6.5 5-13 0Z" fill={gender === "woman" ? "#8c2f27" : "#7d3f30"} />
        {age >= 48 && <path d="M45 69q4 2.5 9 1M75 69q-4 2.5-9 1" stroke={shade} strokeWidth="1.2" fill="none" />}
        {age >= 58 && <path d="M50 74q-3 4-2 8M70 74q3 4 2 8M50 50q10-3 20 0" stroke={shade} strokeWidth="1.2" fill="none" />}
        {hasBeard && (isRuler ? <path d="M56 88h8l-1.5 14h-5Z" fill="#17294b" stroke="#d3a74f" strokeWidth="1.2" /> : <path d="M45 74c2 12 7 18 15 18s13-6 15-18c-3 6-5 8-8 7-4-3-10-3-14 0-3 1-5-1-8-7Zm9 6q6 6 12 0-6 3-12 0Z" fill={hair} opacity=".92" />)}
        {style.front(hair)}
        {isChild && <path d="M81 48q9 14 3 34" stroke={hair} strokeWidth="6" strokeLinecap="round" strokeDasharray="5 3" fill="none" />}
        {gender === "woman" && !isChild && <path d="M39 73v9M81 73v9" stroke={royal ? "#59c4bb" : "#d3a74f"} strokeWidth="3.4" strokeLinecap="round" />}
        {isRuler ? <Crown /> : royal && <Diadem />}
      </g>
    </svg>
  );
}
