const { resolveBabelOptions } = require('jest-expo/src/resolveBabelOptions');

// jest-expo's Babel options, plus the React Compiler that Metro runs in the app (app.config.ts →
// experiments.reactCompiler). Without it tests run code the phones never see: the compiler once froze
// infant timers at 0:00 while every test passed.
const babelOptions = resolveBabelOptions(process.cwd());
const babelJest = require.resolve('babel-jest', { paths: [require.resolve('jest-expo')] });

/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  transform: {
    '\\.[jt]sx?$': [
      babelJest,
      { ...babelOptions, caller: { ...babelOptions.caller, supportsReactCompiler: true } },
    ],
  },
  roots: ['<rootDir>/src', '<rootDir>/plugins', '<rootDir>/supabase/functions'],
  // Only *.test.ts(x) files are suites, so __tests__ folders can hold shared fixtures.
  testMatch: ['**/*.test.[jt]s?(x)'],
  moduleNameMapper: {
    '^@/assets/(.*)$': '<rootDir>/assets/$1',
    '^@/(.*)$': '<rootDir>/src/$1',
    // Edge Function code imports npm packages the Deno way (supabase/functions/*/logic.ts).
    '^npm:rrule@.*$': 'rrule',
  },
  // jest-expo's list, plus the ESM-only packages this app uses (uuid, fractional-indexing, PowerSync, Phosphor's
  // per-icon TypeScript source).
  transformIgnorePatterns: [
    '/node_modules/(?!(.pnpm|react-native|@react-native|@react-native-community|expo|@expo|@expo-google-fonts|react-navigation|@react-navigation|@sentry/react-native|native-base|standard-navigation|uuid|fractional-indexing|@powersync|@shopify|phosphor-react-native))',
    '/node_modules/react-native-reanimated/plugin/',
    '/node_modules/@react-native/babel-preset/',
  ],
  setupFiles: [
    '<rootDir>/jest.setup.ts',
    // The library's own mocks of its native module and detectors.
    '<rootDir>/node_modules/react-native-gesture-handler/jestSetup.js',
    // The library's own mock of its native module.
    '<rootDir>/node_modules/@react-native-google-signin/google-signin/jest/build/jest/setup.js',
    // FlashList's own layout-measurement mock, so lists render their items in tests.
    '<rootDir>/node_modules/@shopify/flash-list/jestSetup.js',
  ],
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/app/**', '!**/__tests__/**'],
};
