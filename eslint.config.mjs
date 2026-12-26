import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  ...nextVitals,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "**/node_modules/**",
    "**/database/migrations/**",
    "marketing-site/**",
    "services/**",
    "vendor/**",
  ]),
  {
    files: ["src/**/*.{js,jsx,ts,tsx}"],
    rules: {
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/purity": "off",
      "react-hooks/immutability": "off",
      /**
       * Design-System-Guard (weich, als Warnung). Der harte CI-Gate ist
       * `npm run verify:ui-design` (nur geänderte Zeilen). Hier nur Editor-Feedback,
       * damit der Legacy-Bestand `npm run lint` nicht bricht.
       */
      "no-restricted-syntax": [
        "warn",
        {
          selector:
            "JSXAttribute[name.name='className'] Literal[value=/bg-(blue|indigo)-(600|700)/]",
          message:
            "Off-Brand-Primärfarbe. Nutze <Button variant=\"primary\"> bzw. btn-primary statt bg-blue/indigo-600.",
        },
        {
          selector:
            "JSXAttribute[name.name='className'] Literal[value=/bg-white\\s+dark:bg-gray-900/]",
          message:
            "Rohe Karte. Nutze <Surface> bzw. ui-card / ui-section (echtes Dark via Tokens).",
        },
      ],
    },
  },
]);
