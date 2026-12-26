import type { ReactNode } from "react";
import type { Gender } from "@/core/types";

interface Hairstyle {
  /** Derrière la tête, puis ce qui la couvre. */
  back: (hair: string, gold: string) => ReactNode;
  front: (hair: string, gold: string) => ReactNode;
}
const GOLD = "#d9ae55";

/** Coupes d'homme : la nuque et les tempes restent dégagées, le volume est au-dessus. */
const MALE: readonly Hairstyle[] = [
  // Coupe rase, implantation droite.
  { back: () => null, front: (hair) => <path d="M39 54C36 33 45 25 60 25s24 8 21 29l-3-10-6-6H48l-6 6Z" fill={hair} /> },
  // Crâne rasé, tempes ombrées.
  { back: () => null, front: (hair) => <path d="M40 52c0-16 7-24 20-24s20 8 20 24c-3-9-8-15-20-15s-17 6-20 15Z" fill={hair} opacity=".38" /> },
  // Cheveux tirés en arrière, chignon court de guerrier.
  { back: (hair, gold) => <><path d="M52 24q8-14 16 0Z" fill={hair} /><path d="M51 24h18" stroke={gold} strokeWidth="3" /></>, front: (hair) => <><path d="M39 55c-3-22 7-33 21-33s24 11 21 33c-2-10-6-17-21-17s-19 7-21 17Z" fill={hair} /><path d="M50 37l3-13M60 36V22M70 37l-3-13" stroke="#fff" strokeOpacity=".12" strokeWidth="1.4" /></> },
  // Mèches courtes et épaisses, cerclées de métal.
  { back: (hair) => <path d="M37 44h46v28l-5 4V50H42v26l-5-4Z" fill={hair} />, front: (hair, gold) => <><path d="M37 58c-3-26 9-37 23-37s26 11 23 37l-5-2-2-12-6 3-5-5-5 5-5-5-5 5-6-3-2 12Z" fill={hair} /><path d="M38 60h4M78 60h4M38 68h4M78 68h4" stroke={gold} strokeWidth="2.4" /></> },
  // Coiffe carrée à pans, portée haut sur le front.
  { back: (hair) => <path d="M36 40h48l5 46-10 4-3-30H44l-3 30-10-4Z" fill={hair} />, front: (hair, gold) => <><path d="M37 50c0-20 8-29 23-29s23 9 23 29l-4-6H41Z" fill={hair} /><path d="M38 47l4-5h36l4 5" fill="none" stroke={gold} strokeWidth="2.6" /><path d="M33 72l8 1M32 80l9 1M87 72l-8 1M88 80l-9 1" stroke={gold} strokeWidth="1.8" /></> },
  // Crête basse et côtés rasés.
  { back: () => null, front: (hair) => <><path d="M40 52c0-16 7-24 20-24s20 8 20 24c-3-9-8-14-20-14s-17 5-20 14Z" fill={hair} opacity=".35" /><path d="M50 40c-1-14 3-22 10-22s11 8 10 22q-10-5-20 0Z" fill={hair} /></> },
];

/** Coiffures de femme : elles encadrent le visage et descendent sur l'épaule ou s'élèvent en volume. */
const FEMALE: readonly Hairstyle[] = [
  // Longue perruque tressée, jusqu'à la poitrine.
  {
    back: (hair, gold) => <><path d="M37 46C28 70 27 98 24 124h20c3-20 1-40 0-58h32c-1 18-3 38 0 58h20c-3-26-4-54-13-78Z" fill={hair} /><path d="M29 84l14 2M27 98l16 2M26 112l17 2M91 84l-14 2M93 98l-16 2M94 112l-17 2" stroke={gold} strokeWidth="2.4" /></>,
    front: (hair) => <path d="M37 66C31 34 43 21 60 21s29 13 23 45c-2-12-5-20-11-26q-12-5-24 0c-6 6-9 14-11 26Z" fill={hair} />,
  },
  // Carré net, à hauteur de la mâchoire.
  { back: (hair) => <path d="M36 46c-5 14-6 30-4 44l14-3V58h28v29l14 3c2-14 1-30-4-44Z" fill={hair} />, front: (hair, gold) => <><path d="M35 72c-5-36 8-51 25-51s30 15 25 51l-6-2c1-12-1-20-4-26H45c-3 6-5 14-4 26Z" fill={hair} /><path d="M45 44h30" stroke={gold} strokeWidth="1.8" /></> },
  // Haut chignon en volume et mèches libres.
  { back: (hair, gold) => <><ellipse cx="60" cy="16" rx="15" ry="12" fill={hair} /><path d="M47 25q13 5 26 0" stroke={gold} strokeWidth="3" fill="none" /></>, front: (hair) => <><path d="M41 56c-3-22 6-33 19-33s22 11 19 33c-3-9-6-14-10-17q-9 5-18 0c-4 3-7 8-10 17Z" fill={hair} /><path d="M41 52q-6 14-2 28M79 52q6 14 2 28" stroke={hair} strokeWidth="2.6" fill="none" strokeLinecap="round" /></> },
  // Longue chevelure ramenée sur une épaule.
  { back: (hair) => <path d="M39 42c-6 14-4 26-3 36l10 4V60h30c4 22 4 44-2 64 16-2 26-14 25-34-1-18-7-34-15-50Z" fill={hair} />, front: (hair, gold) => <><path d="M39 64c-5-28 5-42 23-42 15 0 25 14 22 46-3-14-8-24-18-31-7 9-16 13-22 14q-4 5-5 13Z" fill={hair} /><path d="M80 104q8 0 14-5" stroke={gold} strokeWidth="2.8" fill="none" /></> },
  // Tresses en couronne et deux nattes fines.
  { back: (hair) => <g stroke={hair} strokeWidth="6.5" strokeLinecap="round" strokeDasharray="4.5 3.4" fill="none"><path d="M41 58Q32 84 36 120M79 58q9 26 5 62" /></g>, front: (hair, gold) => <><path d="M41 58c-3-22 5-32 19-32s22 10 19 32c-3-10-7-16-19-18-12 2-16 8-19 18Z" fill={hair} /><path d="M40 40q4-18 20-18t20 18" stroke={hair} strokeWidth="8" strokeDasharray="6 2" fill="none" /><path d="M43 34q17-12 34 0" stroke={gold} strokeWidth="1.8" fill="none" /></> },
  // Boucles amples jusqu'aux épaules.
  { back: (hair) => <path d="M38 38c-14 6-16 24-12 34-6 8-4 22 6 26 8 6 16 0 15-8V60h26v30c-1 8 7 14 15 8 10-4 12-18 6-26 4-10 2-28-12-34Z" fill={hair} />, front: (hair) => <path d="M38 62c-8-26 4-42 22-42s30 16 22 42c-1-8-4-13-8-14-2-5-6-8-10-8-8 6-18 4-20 10-3 3-5 6-6 12Z" fill={hair} /> },
];

/** L'enfance a ses propres coiffures : la mèche tressée des garçons, les deux nattes des filles. */
const CHILD: Readonly<Record<Gender, Hairstyle>> = {
  male: { back: () => null, front: (hair, gold) => <><path d="M42 54c0-16 7-24 18-24s18 8 18 24c-3-9-8-13-18-13s-15 4-18 13Z" fill={hair} opacity=".5" /><path d="M80 46q10 16 4 36" stroke={hair} strokeWidth="6.500" strokeDasharray="5 3" strokeLinecap="round" fill="none" /><path d="M81 82h7" stroke={gold} strokeWidth="2.6" /></> },
  female: { back: (hair, gold) => <><path d="M41 52q-14 20-9 50M79 52q14 20 9 50" stroke={hair} strokeWidth="8" strokeDasharray="6 2.500" strokeLinecap="round" fill="none" /><path d="M28 100h8M84 100h8" stroke={gold} strokeWidth="3" /></>, front: (hair) => <path d="M39 62c-5-24 5-36 21-36s26 12 21 36c-3-10-6-16-9-18-8 3-16 3-24 0-3 2-6 8-9 18Z" fill={hair} /> },
};

const styleOf = (gender: Gender, index: number, isChild: boolean): Hairstyle => (isChild ? CHILD[gender] : (gender === "male" ? MALE : FEMALE)[index]!);

export const HairBack = ({ gender, index, isChild, color }: HairProps) => styleOf(gender, index, isChild).back(color, GOLD);
export const HairFront = ({ gender, index, isChild, color }: HairProps) => styleOf(gender, index, isChild).front(color, GOLD);

interface HairProps {
  gender: Gender;
  index: number;
  isChild: boolean;
  color: string;
}
