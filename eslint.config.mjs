import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Database access lives in lib/db (docs/cf-migration/plan.md): no table
  // queries or database functions anywhere else.
  {
    files: ["app/**/*.{ts,tsx}", "lib/**/*.{ts,tsx}", "workers/**/*.ts", "inngest/**/*.ts", "scripts/**/*.{ts,mjs}", "middleware.ts"],
    ignores: ["lib/db/**"],
    rules: {
      "no-restricted-syntax": ["error",
        {
          selector: "CallExpression[callee.property.name='from'][arguments.0.type='Literal'][callee.object.name!=/^(Array|Buffer|Uint8Array|Object)$/]",
          message: "Query tables through a lib/db function, not .from().",
        },
        {
          selector: "CallExpression[callee.property.name='rpc'][arguments.0.type='Literal']",
          message: "Call database functions through a lib/db function, not .rpc().",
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
    ".wrangler/**",
    ".open-next/**",
    "next-env.d.ts",
    "worker-configuration.d.ts",
  ]),
]);

export default eslintConfig;
