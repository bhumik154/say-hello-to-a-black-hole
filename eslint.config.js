import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'test-results', 'playwright-report'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    // The physics has to stay testable on its own, away from the renderer and the page.
    files: ['src/physics/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['three', 'three/*', '../render/*', '../ui/*', '../audio/*', '../app/*'] }],
      'no-restricted-globals': ['error', 'window', 'document', 'navigator'],
    },
  },
);
