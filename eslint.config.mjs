import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: [".next", "out", "dist", "node_modules", "coverage", "next-env.d.ts", "public/pager-sw.js"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { languageOptions: { globals: { ...globals.browser, ...globals.node } } },
  {
    files: ["**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  {
    // RTL: logical spacing/position classes so Arabic layouts mirror automatically.
    files: ["src/**/*.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "Literal[value=/(^|\\s|:)-?(ml|mr|pl|pr|left|right|rounded-l|rounded-r|border-l|border-r)-(?!\\[50%\\])/]",
          message: "Use logical classes (ms/me/ps/pe/start/end/rounded-s/rounded-e/border-s/border-e) for RTL.",
        },
        {
          selector: "TemplateElement[value.raw=/(^|\\s|:)-?(ml|mr|pl|pr|left|right|rounded-l|rounded-r|border-l|border-r)-(?!\\[50%\\])/]",
          message: "Use logical classes (ms/me/ps/pe/start/end/rounded-s/rounded-e/border-s/border-e) for RTL.",
        },
      ],
    },
  },
);
