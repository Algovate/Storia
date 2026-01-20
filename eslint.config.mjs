import { FlatCompat } from "@eslint/eslintrc";
import next from "@next/eslint-plugin-next";
import reactHooks from "eslint-plugin-react-hooks";
import react from "eslint-plugin-react";
import { dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const config = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      ".git/**",
      "dist/**",
      "build/**",
      "out/**",
      "coverage/**",
      "*.config.js",
      "*.config.ts",
      "*.config.mjs",
      "next-env.d.ts",
      "**/*.backup",
      "scripts/**/*.js",
      "**/*.1",
      "**/*.3",
      "check_users.js",
      "promote_user.js",
    ],
  },
  ...compat.extends("plugin:@next/next/core-web-vitals", "next/typescript"),
  {
    plugins: { "@next/next": next, "react-hooks": reactHooks, react },
    rules: {
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-empty-object-type": "warn",
      "react-hooks/rules-of-hooks": "warn",
      "react/no-unescaped-entities": "warn",
      "react/react-in-jsx-scope": "off",
      "jsx-a11y/alt-text": "off",
      "@next/next/no-img-element": "warn",
    },
  },
];

export default config;
