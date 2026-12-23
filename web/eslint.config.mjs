import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // 開場導覽用的 papercraft 套件（xikhar/papercraft，MIT）原樣保留，不照本專案的規則改
    "public/intro/papercraft/**",
    "public/intro/harness.js",
  ]),
]);

export default eslintConfig;
