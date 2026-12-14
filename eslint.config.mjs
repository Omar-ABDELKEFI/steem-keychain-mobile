import eslintBoundaries from 'eslint-plugin-boundaries';
// @ts-check
import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactPlugin from 'eslint-plugin-react';
import reactHooksPlugin from 'eslint-plugin-react-hooks';
import securityPlugin from 'eslint-plugin-security';

export default tseslint.config(
  // Global ignores
  {
    ignores: [
      'node_modules/**',
      'android/**',
      'ios/**',
      '.expo/**',
      'coverage/**',
      'dist/**',
      'babel.config.js',
      'metro.config.js',
      'jest.config.js',
      'jest.setup.js',
      'app.config.js',
      'commitlint.config.js',
      'global.js',
      'index.js',
      '.detoxrc.js',
      'eslint.config.mjs',
      'scripts/**',
      'plugins/**',
      'e2e/**',
      '__mocks__/**',
      '*.js',
      '*.mjs',
    ],
  },

  // Base ESLint recommended
  eslint.configs.recommended,

  // TypeScript strict type-checked
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,

  // TypeScript parser options
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },

  // React configuration
  {
    plugins: {
      react: reactPlugin,
      'react-hooks': reactHooksPlugin,
    },
    settings: {
      react: {
        version: 'detect',
      },
    },
    rules: {
      // React Hooks — CRITICAL for correctness
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',

      // React best practices
      'react/jsx-no-target-blank': 'error',
      'react/no-array-index-key': 'warn',
      'react/no-unstable-nested-components': 'error',
      'react/jsx-key': 'error',
    },
  },

  // Security plugin
  {
    plugins: {
      security: securityPlugin,
    },
    rules: {
      // Security rules — important for a crypto wallet
      'security/detect-object-injection': 'warn',
      'security/detect-non-literal-regexp': 'warn',
      'security/detect-unsafe-regex': 'error',
      'security/detect-buffer-noassert': 'error',
      'security/detect-eval-with-expression': 'error',
      'security/detect-no-csrf-before-method-override': 'error',
      'security/detect-possible-timing-attacks': 'warn',
    },
  },

  {
    plugins: {
      boundaries: eslintBoundaries,
    },
    settings: {
      'boundaries/include': ['src/**'],
      'boundaries/elements': [
        {type: 'shared', pattern: 'shared/**'},
        {type: 'utils', pattern: 'utils/**'},
        {type: 'services', pattern: 'services/**'},
        {type: 'store', pattern: 'store/**'},
        {type: 'features', pattern: 'features/*/**', capture: ['featureName']},
        {type: 'navigators', pattern: 'navigators/**'},
        {type: 'config', pattern: 'config/**'},
        {type: 'context', pattern: 'context/**'},
        {type: 'locales', pattern: 'locales/**'},
        {type: 'assets', pattern: 'assets/**'},
      ],
    },
    rules: {
      'boundaries/dependencies': [
        'warn',
        {
          default: 'disallow',
          policies: [
            {
              from: {element: {type: 'shared'}},
              allow: [{to: {element: {type: ['shared', 'assets', 'locales']}}}],
            },
            {
              from: {element: {type: 'utils'}},
              allow: [{to: {element: {type: ['shared', 'utils', 'config', 'locales']}}}],
            },
            {
              from: {element: {type: 'services'}},
              allow: [
                {to: {element: {type: ['shared', 'utils', 'services', 'config', 'locales']}}},
              ],
            },
            {
              from: {element: {type: 'store'}},
              allow: [
                {
                  to: {
                    element: {
                      type: ['shared', 'utils', 'services', 'store', 'features', 'config'],
                    },
                  },
                },
              ],
            },
            {
              from: {element: {type: 'features'}},
              allow: [
                {
                  to: {
                    element: {
                      type: [
                        'shared',
                        'utils',
                        'services',
                        'store',
                        'config',
                        'context',
                        'assets',
                        'locales',
                      ],
                    },
                  },
                },
              ],
            },
            {
              from: {element: {type: 'navigators'}},
              allow: [
                {
                  to: {
                    element: {
                      type: [
                        'shared',
                        'utils',
                        'services',
                        'store',
                        'features',
                        'navigators',
                        'context',
                        'config',
                        'assets',
                        'locales',
                      ],
                    },
                  },
                },
              ],
            },
            {
              from: {element: {type: 'context'}},
              allow: [{to: {element: {type: ['shared', 'utils', 'services', 'config']}}}],
            },
            {
              from: {element: {type: 'config'}},
              allow: [{to: {element: {type: ['shared', 'utils', 'assets']}}}],
            },
          ],
        },
      ],
      'boundaries/no-unknown-dependencies': 'off',
    },
  },

  // Project-specific rules
  {
    rules: {
      // ═══════════════════════════════════════════
      // NO CONSOLE — enforced project-wide
      // Only Logger.ts is exempt (via inline disable)
      // ═══════════════════════════════════════════
      'no-console': 'error',

      // ═══════════════════════════════════════════
      // TypeScript strict rules
      // ═══════════════════════════════════════════
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unsafe-assignment': 'error',
      '@typescript-eslint/no-unsafe-member-access': 'error',
      '@typescript-eslint/no-unsafe-call': 'error',
      '@typescript-eslint/no-unsafe-return': 'error',
      '@typescript-eslint/no-unsafe-argument': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/await-thenable': 'error',
      '@typescript-eslint/require-await': 'error',
      '@typescript-eslint/prefer-optional-chain': 'warn',
      '@typescript-eslint/no-extraneous-class': ['error', {allowStaticOnly: true}],
      // Defensive runtime guards validate untrusted dApp/RPC JSON beyond static types
      '@typescript-eslint/no-unnecessary-condition': 'off',
      // Intentional `||` fallbacks treat empty strings from forms/dApps as unset
      '@typescript-eslint/prefer-nullish-coalescing': 'off',

      // ═══════════════════════════════════════════
      // Security bans — NEVER allow these in a wallet app
      // ═══════════════════════════════════════════
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',

      // ═══════════════════════════════════════════
      // Code quality
      // ═══════════════════════════════════════════
      'no-var': 'error',
      'prefer-const': 'error',
      'no-unused-vars': 'off', // Handled by TypeScript
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
        },
      ],
      eqeqeq: ['error', 'always'],
      'no-throw-literal': 'error',
      curly: ['error', 'all'],
    },
  },
);
