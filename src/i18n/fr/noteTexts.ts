import { CAPITAL_NAME } from "@/core/world/capital";
import type { MysteryId, MysteryStage, SuccessionLaw, TraitId, TroubleId } from "@/core/types";
import { dynastyTexts } from "../dynastyTexts";
import { explorationTexts as x } from "../explorationTexts";
import { familyTexts as f } from "../familyTexts";
import type { NoteTexts, Params } from "../noteTexts";
import { siteNameOf } from "../siteNames";
import { jours } from "./words";

const names = (params: Params) => params as Readonly<Record<string, string>>;
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** Seules les nouvelles écrites en toutes lettres sont ici ; les autres viennent des textes de leur domaine. */
export const noteTextsFr: NoteTexts = {
  expeditionLeft: ({ name, goal, days }) => `${name} quitte ${CAPITAL_NAME}. Objectif : ${lower(x.goals[goal as keyof typeof x.goals].name)}. Retour prévu dans ${jours(Number(days))}.`,
  expeditionFound: ({ name, site }, campaign) => `Découverte de ${name} : ${siteNameOf(campaign, String(site))}.`,
  expeditionBack: ({ name, tiles, sites, prestige, insight, relics }) => `${name} rentre à ${CAPITAL_NAME}. ${x.summary(Number(tiles), Number(sites), Number(prestige), Number(insight))}${Number(relics) > 0 ? x.relicsFound(Number(relics)) : ""}`,
  expeditionTrouble: ({ name, trouble, days }) => `Imprévu pour l'expédition de ${name} : ${x.troubles[trouble as TroubleId]}.${Number(days) > 0 ? ` Retard : ${x.days(Number(days))}.` : ""}`,
  landsCharted: ({ tiles }) => `Patrouilles et émissaires ont ajouté ${tiles} cases à la carte.`,
  mysteryLocated: ({ name, mystery }) => `${name} a localisé un mystère : ${x.mysteries[mystery as MysteryId].name}. ${x.mysteries[mystery as MysteryId].located}`,
  mysteryStage: ({ mystery, stage }) => {
    const told = x.mysteries[mystery as MysteryId];
    return stage === "rumoured" ? `Une rumeur atteint ${CAPITAL_NAME}. ${told.rumour}` : `${told.name}. ${told[stage as Extract<MysteryStage, "investigated" | "recovered">]}`;
  },
  lifeStage: ({ name, stage, age }) => (stage === "elderly" ? `${name} fête ses ${age} ans et rejoint les anciens de la maison.` : stage === "child" ? `${name} a l'âge des premières leçons. Choisissez une voie d'éducation.` : `${name} a maintenant ${age} ans : l'enfance s'achève.`),
  educationDone: ({ name, path, grade, trait }) => `${name} achève son éducation (${f.paths[path as keyof typeof f.paths].name.toLowerCase()}), niveau ${f.grades[grade as keyof typeof f.grades].toLowerCase()}.${trait ? ` Trait acquis : ${dynastyTexts.traits[trait as TraitId].name.toLowerCase()}.` : ""}`,
  bondChanged: (params) => {
    const { matter, choice, first, second } = params;
    if (matter === "bond") return choice === "loving" ? `Entre ${first} et ${second}, c'est désormais l'amour.` : `Entre ${first} et ${second}, un sentiment s'installe : ${f.bonds[choice as keyof typeof f.bonds].toLowerCase()}.`;
    const told = f.matters[matter as keyof typeof f.matters];
    return choice ? `${told.title(names(params))} : ${lower(told.choices[String(choice)]!.name)}.` : `${told.title(names(params))}. La famille attend votre parole.`;
  },
  familyWish: ({ house, wish }) => `La maison ${house} espère ${f.wishes[wish as keyof typeof f.wishes].ask}.`,
  familyWishMet: ({ house, wish }) => `La maison ${house} a reçu ${f.wishes[wish as keyof typeof f.wishes].ask}. Elle s'en souviendra.`,
  familyWishLost: ({ house, wish }) => `La maison ${house} a attendu en vain ${f.wishes[wish as keyof typeof f.wishes].ask}.`,
  marriageProposed: ({ name, partner, from, house, days }) =>
    from === "throne" ? `Des émissaires partent demander la main de ${partner} pour ${name}. Réponse dans ${jours(Number(days))}.` : from === "counter" ? `La famille de ${partner} accepterait ${name}, contre une meilleure dot.` : `La maison ${house} offre la main de ${partner} à ${name}.`,
  marriageMade: ({ name, partner, house }) => `Mariage de ${name} avec ${partner}${house ? `, de la maison ${house}` : ""}. ${CAPITAL_NAME} est en fête.`,
  marriageRefused: ({ name, partner, why }) => (why === "gone" ? `L'union de ${name} et ${partner} n'est plus possible.` : why === "late" ? `La famille de ${partner} n'attend plus de réponse au sujet de ${name}.` : why === "haggle" ? `Le marchandage est allé trop loin. L'union de ${name} et ${partner} ne se fera pas.` : `La famille de ${partner} décline l'union avec ${name}.`),
  familyHead: ({ house, name, gone }) => `${gone ? `Mort de ${gone}. ` : ""}${name} dirige désormais la maison ${house}.`,
  plotFound: ({ house, plot, name }) => (plot === "none" ? `L'enquête sur la maison ${house} ne trouve rien. La maison l'a remarquée.` : `Un complot dans la maison ${house} : ${lower(f.plots[plot as keyof typeof f.plots].name)}. À sa tête : ${name}.`),
  plotDone: ({ house, plot }) => `La maison ${house} a réussi : ${lower(f.plots[plot as keyof typeof f.plots].name)}. ${f.plots[plot as keyof typeof f.plots].end}`,
  plotEnded: ({ house, answer }) => (answer === "stalled" ? `Les pourparlers avec la maison ${house} échouent, mais ils ralentissent le complot.` : answer === "faded" ? `Le complot de la maison ${house} s'est éteint.` : answer === "punish" ? `La maison ${house} est punie devant toute la cour.` : answer === "reward" ? `La maison ${house} accepte sa récompense et cesse de comploter.` : `La maison ${house} donne sa parole. Le complot est fini.`),
  lawChanged: ({ law, name }) => `${name} proclame une nouvelle loi de succession : ${lower(dynastyTexts.laws[law as SuccessionLaw].name)}.`,
  mysterySolved: ({ mystery, choice, prestige, insight }) => `${x.mysteries[mystery as MysteryId].settled[choice as "study"]} Vous gagnez ${prestige} de prestige et ${insight} de savoir.`,
};
