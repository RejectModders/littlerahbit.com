import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // eslint-plugin-react cannot detect the version itself under ESLint 10.
  { settings: { react: { version: "19.3" } } },
  // The live site refuses inline styles (lib/csp.ts), but development shows them.
  {
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXAttribute[name.name='style']",
          message: "The live site ignores style attributes. Use a class.",
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // The self-updater's old files and downloads (scripts/update.mjs).
    ".update/**",
  ]),
]);

export default eslintConfig;
