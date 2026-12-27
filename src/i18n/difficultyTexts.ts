import type { DifficultyId } from "@/core/types";
import { live } from "./language";

interface LevelText { name: string; tag: string; text: string; challenge: string; points: { economy: string; courts: string; war: string; recovery: string }; player: string }
const levels: Readonly<Record<DifficultyId, LevelText>> = {
  noble: {
    name: "Noble", tag: "Easy", text: "A forgiving experience focused on developing your empire, discovering its systems and enjoying its history.", challenge: "Gentle",
    points: { economy: "Fuller stores at the start, lighter upkeep, slower losses.", courts: "Foreign courts listen more easily and forget wrongs sooner.", war: "Neighbours leave you time, and their armies fight without much strategy.", recovery: "Unrest rises slowly, and mistakes are quickly repaired." },
    player: "For a first game, or to build and tell a story at your own pace.",
  },
  prince: {
    name: "Prince", tag: "Normal", text: "A balanced imperial experience where strategic decisions, diplomacy and economic management determine your success.", challenge: "Balanced",
    points: { economy: "Standard costs and consumption. A shortage needs a real answer.", courts: "Courts judge you by your acts. A broken promise is remembered.", war: "Neighbours weigh their chances before they strike, and pick their ground.", recovery: "Crises can grow if you leave them alone." },
    player: "The recommended way to play.",
  },
  pharaoh: {
    name: "Pharaoh", tag: "Hard", text: "An unforgiving experience where only careful planning, political intelligence and strategic mastery can secure the survival and dominance of Nephar.", challenge: "Relentless",
    points: { economy: "Heavier upkeep, provinces that cost more, stores that spoil faster.", courts: "Courts see your weakness, forgive slowly and unite against a growing empire.", war: "Rivals save for war, march in strength and strike poorly guarded lands.", recovery: "Unrest spreads fast, houses plot more, and scars last." },
    player: "For players who know the empire well.",
  },
};

export const difficultyTexts = live({
  levels, title: "Choose your destiny", lead: "The level changes how the world behaves, not the rules it follows. Rivals obey the same laws as you, on every level.", recommended: "Recommended", challenge: "Expected challenge", player: "For whom",
  rows: { economy: "Economy", courts: "Diplomacy", war: "Rivals", recovery: "Mistakes" }, pick: (name: string) => `Choose ${name}`, begin: (name: string) => `Begin as ${name}`, none: "Choose a level to begin.",
  current: "Difficulty", since: (date: string, from: string) => `Changed on ${date}. It was ${from} before.`, change: "Change the difficulty", confirm: (name: string) => `Continue as ${name}`,
  note: "Only what happens from now on will change. Your buildings, stores, people, relations and past events stay exactly as they are.", keep: "Keep the current level", changed: (name: string) => `The empire now plays by the rules of ${name}. The past is untouched.`,
}, {
  levels: {
    noble: {
      name: "Noble", tag: "Facile", text: "Une expérience indulgente, tournée vers le développement de votre empire, la découverte de ses systèmes et le plaisir de son histoire.", challenge: "Doux",
      points: { economy: "Des réserves plus pleines au départ, un entretien allégé, des pertes plus lentes.", courts: "Les cours étrangères écoutent plus volontiers et oublient plus vite les torts.", war: "Les voisins vous laissent du temps, et leurs armées se battent sans grande stratégie.", recovery: "La colère monte lentement, et les erreurs se réparent vite." },
      player: "Pour une première partie, ou pour bâtir et raconter une histoire à votre rythme.",
    },
    prince: {
      name: "Prince", tag: "Normal", text: "Une expérience impériale équilibrée, où les décisions stratégiques, la diplomatie et la gestion de l'économie décident de votre réussite.", challenge: "Équilibré",
      points: { economy: "Des coûts et une consommation normaux. Une pénurie demande une vraie réponse.", courts: "Les cours vous jugent à vos actes. Une promesse trahie laisse un souvenir.", war: "Les voisins pèsent leurs chances avant de frapper, et choisissent leur terrain.", recovery: "Une crise peut grandir si vous la laissez faire." },
      player: "La façon de jouer recommandée.",
    },
    pharaoh: {
      name: "Pharaon", tag: "Difficile", text: "Une expérience sans pitié, où seules une planification rigoureuse, l'intelligence politique et la maîtrise stratégique assurent la survie et la domination de Nephar.", challenge: "Implacable",
      points: { economy: "Un entretien plus lourd, des provinces plus chères, des réserves qui se gâtent plus vite.", courts: "Les cours voient vos faiblesses, pardonnent lentement et s'unissent contre un empire qui grandit.", war: "Les rivaux épargnent pour la guerre, marchent en force et frappent les terres mal gardées.", recovery: "La colère se répand vite, les maisons complotent davantage, et les blessures durent." },
      player: "Pour celles et ceux qui connaissent bien l'empire.",
    },
  },
  title: "Choisissez votre destin", lead: "Le niveau change la conduite du monde, pas les lois qu'il suit. À tous les niveaux, vos rivaux obéissent aux mêmes règles que vous.", recommended: "Recommandé", challenge: "Défi attendu", player: "Pour qui",
  rows: { economy: "Économie", courts: "Diplomatie", war: "Rivaux", recovery: "Erreurs" }, pick: (name) => `Choisir ${name}`, begin: (name) => `Commencer en ${name}`, none: "Choisissez un niveau pour commencer.",
  current: "Difficulté", since: (date, from) => `Changée le ${date}. C'était ${from} auparavant.`, change: "Changer la difficulté", confirm: (name) => `Continuer en ${name}`,
  note: "Seul ce qui arrivera désormais changera. Vos bâtiments, vos réserves, vos habitants, vos relations et les événements passés restent exactement tels quels.", keep: "Garder le niveau actuel", changed: (name) => `L'empire suit maintenant les règles du niveau ${name}. Le passé n'a pas changé.`,
});
