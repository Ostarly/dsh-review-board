import js from '@eslint/js';
import globals from 'globals';
export default [
  { ignores: ['lib/**', 'node_modules/**'] },
  {
    files: ['**/*.{js,mjs,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      ...js.configs.recommended.rules,
      'no-duplicate-imports': 'error',
      'no-use-before-define': [
        'error',
        { functions: false, classes: true, variables: true, allowNamedExports: true },
      ],
    },
  },
  {
    files: ['src/{client,features,services,shared}/**/*.{js,jsx}', 'tests/**/*.{mjs,js}'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['scripts/*.mjs', 'tests/**/*.mjs', 'src/host/**/*.js', 'eslint.config.js'],
    languageOptions: { globals: globals.node },
  },
  { files: ['src/**/*.{js,jsx}'], rules: { complexity: ['warn', 30] } },
];
