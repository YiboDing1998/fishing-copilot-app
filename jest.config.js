// Behaviour tests (React Native Testing Library on jest-expo). Only *.spec.ts(x) files run.
const preset = require('jest-expo/jest-preset');

module.exports = {
  preset: 'jest-expo',
  // The crash report spec runs the real Sentry library, because a stand-in cannot show what the library sends. Its
  // packages ship as ES modules, so all of @sentry goes through the transform, not only @sentry/react-native.
  transformIgnorePatterns: preset.transformIgnorePatterns.map((pattern) => pattern.replace('@sentry/react-native', '@sentry')),
  testMatch: ['**/*.spec.ts', '**/*.spec.tsx'],
  setupFiles: ['<rootDir>/test/setup.js'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
};
