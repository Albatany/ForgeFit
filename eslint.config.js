import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/**', 'admin-dist/**', 'supabase/functions/**', 'test-results/**', 'android/**', 'ios/**', 'src-tauri/**', 'tools/**', 'node_modules/**', '.superpowers/**', '.hallmark/**', '.impeccable/**', 'coverage/**'] },
  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { ...globals.browser, ...globals.node } },
    rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none' }] },
  },
  { files: ['src/sw-template.js'], languageOptions: { globals: { ...globals.serviceworker, __PRECACHE__: 'readonly' } } },
];
