/** @type {import('@commitlint/types').UserConfig} */
module.exports = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [
      2,
      'always',
      [
        'feat', // New feature
        'fix', // Bug fix
        'docs', // Documentation only
        'style', // Code style (formatting, semicolons, etc.)
        'refactor', // Code change that neither fixes a bug nor adds a feature
        'perf', // Performance improvement
        'test', // Adding or correcting tests
        'build', // Build system or external dependencies
        'ci', // CI/CD configuration
        'chore', // Other changes that don't modify src or test files
        'revert', // Reverts a previous commit
        'security', // Security-related changes (crypto wallet specific)
      ],
    ],
    'scope-enum': [
      1, // Warning level (not error) — allow new scopes
      'always',
      [
        'wallet',
        'browser',
        'bridge',
        'auth',
        'crypto',
        'settings',
        'governance',
        'accounts',
        'deeplinks',
        'deps',
        'ci',
        'docs',
      ],
    ],
    'subject-max-length': [2, 'always', 100],
    'body-max-line-length': [1, 'always', 200],
  },
};
