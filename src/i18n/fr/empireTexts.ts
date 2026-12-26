import type { EmpireEffects } from "../empireTexts";
import { plain } from "./words";

export const empireEffectsFr: EmpireEffects = {
  expeditionSpeed: (n) => `Vitesse des expéditions ${n} %`, expeditionSafety: (n) => `Risque des expéditions réduit de ${plain(n)} points`, sight: (n) => `Portée de vue des explorateurs ${n} case`,
  caravanSpeed: (n) => `Vitesse des caravanes ${n} %`, caravanLoad: (n) => `Charge des caravanes ${n} %`, caravanSafety: (n) => `Risque des caravanes réduit de ${plain(n)} points`, tradeIncome: (n) => `Bénéfices du commerce ${n} %`, cover: (n) => `Discrétion clandestine ${n} points`,
  summYield: (n) => `Récolte de Summ ${n} %`, summatOutput: (n) => `Production de Summat ${n} %`, summStorage: (n) => `Stockage de Summ ${n}`, summatTrade: (n) => `Prix du Summat ${n} %`,
  supplyThrift: (n) => `Vivres consommés par l'armée réduits de ${plain(n)} %`, fieldMedicine: (n) => `Pertes au combat réduites de ${plain(n)} %`, siegePower: (n) => `Puissance de siège ${n} %`, foresight: (n) => `Estimations de bataille plus précises de ${plain(n)} %`, drill: (n) => `Temps de formation réduit de ${plain(n)} %`,
  schooling: (n) => `Apprentissage des enfants ${n} %`, armyPower: (n) => `Force de l'armée ${n} %`, armyUpkeep: (n) => `Entretien de l'armée réduit de ${plain(n)} %`,
  recruitCost: (n) => `Coût de recrutement réduit de ${plain(n)} %`, marchSpeed: (n) => `Vitesse de marche ${n} %`, buildingCost: (n) => `Coût de construction réduit de ${plain(n)} %`, provinceYield: (n) => `Revenus des provinces ${n} %`, diplomacy: (n) => `Poids diplomatique ${n} points`,
};
