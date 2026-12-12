// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*'],
  },
  {
    // console.* is not a debugging tool here: release builds have no console to read.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.spec.tsx', 'src/**/*.test.ts'],
    rules: { 'no-console': 'error' },
  },
]);
