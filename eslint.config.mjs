import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // The kit and views drive GSAP imperatively (refs read in render, layer objects mutated on close),
  // the same way the original Horalo runtime does. The React Compiler purity rules do not fit that model.
  {
    files: ["src/kit/**", "src/views/**"],
    rules: { "react-hooks/refs": "off", "react-hooks/immutability": "off", "react-hooks/set-state-in-effect": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
