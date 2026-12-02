import tsParser from '@typescript-eslint/parser';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import react from 'eslint-plugin-react';

// Incremental migration: errors are correctness rules; legacy unused symbols are warnings.
export default [
  { ignores: ['dist/**', 'node_modules/**', 'coverage/**', 'public/**'] },
  {
    files: ['src/**/*.{ts,tsx,js,jsx}', 'vite.config.ts'],
    languageOptions: { parser: tsParser, ecmaVersion: 'latest', sourceType: 'module', parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { '@typescript-eslint': tsPlugin, react },
    settings: { react: { version: 'detect' } },
    rules: {
      'no-debugger': 'error', 'no-dupe-keys': 'error', 'no-duplicate-case': 'error', 'no-unreachable': 'error',
      'no-unsafe-finally': 'error', 'no-constant-binary-expression': 'error', 'no-sparse-arrays': 'error',
      'no-unused-vars': 'off', '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
      'react/jsx-no-duplicate-props': 'error', 'react/jsx-key': 'warn', 'react/jsx-no-undef': 'error',
    },
  },
  { files: ['scripts/**/*.mjs'], languageOptions: { ecmaVersion: 'latest', sourceType: 'module' }, rules: { 'no-debugger': 'error', 'no-unreachable': 'error', 'no-dupe-keys': 'error' } },
];
