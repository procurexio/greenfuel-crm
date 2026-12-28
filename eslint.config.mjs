import { defineConfig, globalIgnores } from "eslint/config";
import next from "@next/eslint-plugin-next";
import hooks from "eslint-plugin-react-hooks";
import ts from "typescript-eslint";
import js from "@eslint/js";
export default defineConfig([
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [next.configs["core-web-vitals"], hooks.configs.flat.recommended],
  },
  globalIgnores([
    "src/generated/**",
    ".next/**",
    "next-env.d.ts",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    // Private scratch files stay on this computer.
    "private/**",
    "private-storage/**",
  ]),
]);
