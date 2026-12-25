import type { Character, CourtRole, CultureId, Gender, TraitId } from "@/core/types";

/*
 * Ce qu'un portrait doit montrer, déduit des seules données enregistrées : le même visage
 * partout, d'une session à l'autre. Aucune règle ici ne dessine : `CharacterPortrait` le fait.
 */

export type Station = "ruler" | "formerRuler" | "royal" | "sovereign" | "commander" | "vizier" | "priest" | "treasurer" | "architect" | "scholar" | "envoy" | "commoner";
export type Mood = "stern" | "warm" | "sly" | "calm";
export type LifeStage = "child" | "youth" | "adult" | "mature" | "elder";
export type FacialHair = "none" | "stubble" | "goatee" | "moustache" | "full" | "braided";

/** Mesures du visage et du corps, en unités du dessin. Le milieu du visage est à 60. */
export interface Build {
  /** Demi-largeurs : pommettes, mâchoire, menton. */
  cheek: number;
  jaw: number;
  chin: number;
  chinY: number;
  neck: number;
  shoulder: number;
  /** Hauteur de l'épaule : plus basse, elle tombe davantage. */
  shoulderY: number;
  /** Demi-largeur de la taille, au bas du portrait. */
  waist: number;
  browWidth: number;
  browLift: number;
  eyeWidth: number;
  eyeHeight: number;
  noseWidth: number;
  lips: number;
}

export interface PortraitDesign {
  gender: Gender;
  stage: LifeStage;
  station: Station;
  build: Build;
  /** Coiffure, dans la série propre au genre. */
  hairstyle: number;
  hairColor: string;
  facialHair: FacialHair;
  skin: readonly [light: string, dark: string];
  eyes: string;
  robe: readonly [light: string, dark: string];
  garment: number;
  mood: Mood;
  lashes: boolean;
  wrinkles: 0 | 1 | 2;
  scar: boolean;
  glow: string;
}

const SKINS: readonly (readonly [string, string])[] = [["#dba477", "#b0744a"], ["#c98d5e", "#99603a"], ["#b87a4b", "#8a5330"], ["#94603c", "#683d25"], ["#704731", "#4b2e1f"]];
const HAIR: readonly string[] = ["#17294b", "#1c1518", "#3a2218", "#2a1a22", "#57301c", "#101a2c"];
const EYES: readonly string[] = ["#1c6f72", "#4a2f1a", "#2f6b3a", "#2f4a90"];
const ROBES: readonly (readonly [string, string])[] = [["#238a87", "#155f5e"], ["#a4472f", "#75301f"], ["#2f4f8a", "#1d3563"], ["#7a4a78", "#543254"], ["#6d7f3a", "#4a5826"], ["#c9975a", "#96683a"]];
/** Lumière des matériaux de chaque culture. */
const GLOWS: Readonly<Record<CultureId, string>> = {
  sunthrone: "#6fe8dc", duneborn: "#ff9d6b", terracers: "#ffc46b", lakekeepers: "#7cc6ff", ashforged: "#ff7d5c", riftclans: "#c59bff", grovetenders: "#8df0a8", stormwalkers: "#b8d4ff",
};

/** Quatre visages de famille : un enfant garde celui d'un parent, quel que soit son genre. */
const FAMILY_FACES = [{ width: 0, jaw: 0, length: 0 }, { width: -1, jaw: 1, length: 1.5 }, { width: 0.6, jaw: -0.8, length: 2.5 }, { width: 1.4, jaw: 0.6, length: -1.5 }] as const;

export const HAIRSTYLES = 6;

/** Cadrage et ossature : la différence tient au visage et à la silhouette, pas à une couleur. */
function buildOf(gender: Gender, face: number, stage: LifeStage): Build {
  const { width, jaw, length } = FAMILY_FACES[face % FAMILY_FACES.length]!;
  if (stage === "child") {
    const isBoy = gender === "male";
    return {
      cheek: 18.5 + width * 0.4, jaw: isBoy ? 14.5 : 12.5, chin: isBoy ? 6 : 4.5, chinY: 85, neck: isBoy ? 7 : 6, shoulder: isBoy ? 36 : 28, shoulderY: isBoy ? 98 : 100, waist: isBoy ? 24 : 18,
      browWidth: isBoy ? 2.2 : 1.5, browLift: isBoy ? 0.5 : 1.8, eyeWidth: 6.2, eyeHeight: isBoy ? 4.2 : 4.8, noseWidth: 2.6, lips: isBoy ? 1.6 : 2.3,
    };
  }
  const isYouth = stage === "youth";
  return gender === "male"
    ? {
        cheek: 20.5 + width, jaw: (isYouth ? 15.2 : 17.4) + jaw, chin: (isYouth ? 7.2 : 9) + jaw * 0.6, chinY: 92 + length * 0.6, neck: isYouth ? 9.5 : 12, shoulder: isYouth ? 47 : 55, shoulderY: isYouth ? 107 : 104, waist: isYouth ? 32 : 38,
        browWidth: 3.6, browLift: -0.6, eyeWidth: 5.6, eyeHeight: 3.1, noseWidth: 5, lips: 1.7,
      }
    : {
        cheek: 17.6 + width * 0.8, jaw: 11.8 + jaw * 0.7, chin: 4 + jaw * 0.4, chinY: 89.5 + length * 0.6, neck: 7, shoulder: isYouth ? 35 : 39, shoulderY: 105, waist: isYouth ? 18 : 20,
        browWidth: 1.7, browLift: 2.8, eyeWidth: 6.5, eyeHeight: 4.6, noseWidth: 3, lips: 3.3,
      };
}

const stageOf = (age: number): LifeStage => (age < 13 ? "child" : age < 20 ? "youth" : age < 45 ? "adult" : age < 62 ? "mature" : "elder");

const MOODS: Readonly<Partial<Record<TraitId, Mood>>> = {
  cruel: "stern", ruthless: "stern", vengeful: "stern", authoritarian: "stern", paranoid: "stern", manipulative: "sly", ambitious: "sly", jealous: "sly",
  generous: "warm", compassionate: "warm", charismatic: "warm", loyal: "warm", honourable: "warm",
};

const BEARDS: readonly FacialHair[] = ["none", "stubble", "goatee", "full", "moustache", "braided"];

export interface Appearance {
  age: number;
  station: Station;
  culture: CultureId;
}

/** Fonction pure du genre, du visage hérité, de l'âge, de la charge et du caractère. */
export function designPortrait({ gender, look, traits }: Pick<Character, "gender" | "look" | "traits">, { age, station, culture }: Appearance): PortraitDesign {
  const stage = stageOf(age);
  const isGrown = stage !== "child" && stage !== "youth";
  // Le visage, les yeux et la chevelure suffisent à varier la barbe sans nouvelle donnée.
  const beard = BEARDS[(look.face * 2 + look.eyes + look.hair) % BEARDS.length]!;
  return {
    gender, stage, station, build: buildOf(gender, look.face, stage),
    hairstyle: look.hair % HAIRSTYLES,
    hairColor: stage === "elder" ? "#ddd8cd" : stage === "mature" && age >= 52 ? "#7f7c80" : HAIR[look.hair % HAIR.length]!,
    facialHair: gender === "female" || !isGrown ? "none" : station === "ruler" || station === "sovereign" ? (beard === "none" || beard === "stubble" ? "braided" : beard) : station === "priest" ? "none" : beard,
    skin: SKINS[look.skin % SKINS.length]!, eyes: EYES[look.eyes % EYES.length]!, robe: ROBES[look.robe % ROBES.length]!,
    garment: look.robe % 3,
    mood: traits.map((id) => MOODS[id]).find((mood) => mood !== undefined) ?? "calm",
    lashes: gender === "female",
    wrinkles: stage === "elder" ? 2 : stage === "mature" ? 1 : 0,
    scar: station === "commander" && look.eyes % 2 === 0,
    glow: GLOWS[culture],
  };
}

export const COURT_STATIONS: Readonly<Record<CourtRole, Station>> = { vizier: "vizier", priest: "priest", treasurer: "treasurer", architect: "architect", commander: "commander", scholar: "scholar" };
