// ESLint flat config. Guardrails from execution_plan.md §3 (R9, R23).
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

// R23: all date logic lives in src/core/time. These patterns are banned everywhere else.
const dateSyntaxBans = [
  {
    selector: "NewExpression[callee.name='Date']",
    message: 'R23: use helpers from @/core/time instead of new Date().',
  },
  {
    selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']",
    message: 'R23/R25: inject a Clock (@/core/time) instead of Date.now().',
  },
  {
    selector:
      "CallExpression[callee.property.name=/^(getDate|getDay|getMonth|getFullYear|getHours|getMinutes|setDate|setMonth|setFullYear|setHours|setMinutes)$/]",
    message: 'R23: raw Date getters/setters are banned outside @/core/time.',
  },
];

const dateImportBans = {
  patterns: [
    {
      group: ['date-fns', 'date-fns/*', '@date-fns/*', 'rrule'],
      message: 'R23: date libraries may only be imported inside src/core/time.',
    },
  ],
};

module.exports = defineConfig([
  {
    ignores: [
      'node_modules/**',
      '.expo/**',
      'dist/**',
      'ios/**',
      'android/**',
      'coverage/**',
      'supabase/functions/**', // Deno code, linted separately when it exists
      'expo-env.d.ts',
    ],
  },
  ...expoConfig,
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      // R9
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': [
        'error',
        { 'ts-ignore': true, 'ts-expect-error': true, 'ts-nocheck': true },
      ],
      '@typescript-eslint/no-non-null-assertion': 'error',
      // R23
      'no-restricted-syntax': ['error', ...dateSyntaxBans],
      'no-restricted-imports': ['error', dateImportBans],
    },
  },
  {
    // The one place allowed to touch Date and date libraries.
    files: ['src/core/time/**'],
    rules: {
      'no-restricted-syntax': 'off',
      'no-restricted-imports': 'off',
    },
  },
  {
    files: ['**/__tests__/**', '**/*.test.ts', '**/*.test.tsx'],
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off', // R9: allowed in tests only
    },
  },
]);
