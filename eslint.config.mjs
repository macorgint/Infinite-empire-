import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Les règles du jeu doivent rester indépendantes de l'affichage.
    files: ["src/core/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: ["phaser", "react", "react-dom", "next"],
          patterns: ["next/*", "@/game/*", "@/components/*", "@/app/*"],
        },
      ],
    },
  },
  {
    // Le générateur doit donner le même monde dans tous les navigateurs :
    // pas de hasard, pas d'horloge, et seulement des calculs au résultat exact.
    files: ["src/core/world/**/*.ts"],
    ignores: ["**/*.test.ts"],
    rules: {
      "no-restricted-properties": [
        "error",
        ...["random", "sin", "cos", "tan", "atan", "atan2", "pow", "exp", "log", "hypot", "cbrt"].map((property) => ({
          object: "Math",
          property,
        })),
        { object: "Date", property: "now" },
        { object: "performance", property: "now" },
      ],
      "no-restricted-syntax": ["error", "BinaryExpression[operator='**']"],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);
