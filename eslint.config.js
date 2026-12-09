import js from '@eslint/js';
import vue from 'eslint-plugin-vue';
import globals from 'globals';

export default [
  { ignores: ['dist/**', 'node_modules/**', 'test-results/**', 'playwright-report/**', 'public/**'] },
  js.configs.recommended,
  ...vue.configs['flat/recommended'],
  {
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: { ...globals.browser, ...globals.node } },
    rules: {
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/multiline-html-element-content-newline': 'off',
      'vue/html-self-closing': 'off',
      'vue/html-indent': 'off',
      'vue/html-closing-bracket-newline': 'off',
      'vue/first-attribute-linebreak': 'off',
      'vue/multi-word-component-names': 'off',
      'vue/no-v-html': 'error',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  // MVC: la Vista (views, components) y el Controlador (composables, router) no hablan HTTP directamente;
  // solo los servicios del Modelo (src/services/*.service.js) importan el cliente api.js.
  {
    files: ['src/views/**', 'src/components/**', 'src/composables/**', 'src/router/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [{ group: ['**/services/api.js', '**/services/http.js'], message: 'Usa un servicio de dominio (src/services/*.service.js) en lugar del cliente HTTP.' }] }],
    },
  },
];
