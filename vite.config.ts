import { defineConfig } from 'vite-plus';
import { correctnessRules } from './tools/vite/correctness-rules.mjs';

export default defineConfig({
  build: {
    lib: {
      entry: {
        index: 'src/index.ts',
        'layout/index': 'src/layout/index.ts',
        'icu/index': 'src/icu/index.ts',
        'ajv-transform/index': 'src/ajv-transform/index.ts',
        'signature/index': 'src/signature/index.ts',
        'webcomponent/index': 'src/webcomponent/index.ts',
      },
      formats: ['es', 'cjs'],
      fileName: (format, name) => name + (format === 'cjs' ? '.cjs' : '.js'),
    },
  },
  test: {
    include: ['test/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      reporter: ['text', 'json', 'lcov'],
      thresholds: { lines: 85, branches: 85, functions: 85, statements: 85 },
    },
  },
  lint: {
    plugins: ['oxc', 'typescript', 'unicorn'],
    categories: {
      correctness: 'warn',
    },
    env: {
      builtin: true,
    },
    ignorePatterns: [
      '**/node_modules/**/*',
      '**/dist/**/*',
      '**/lib/**/*',
      '**/coverage/**/*',
      '**/.nyc_output/**/*',
      '**/build/**/*',
      '**/.pnpm-store/',
      '**/stats.html',
      '**/*.log',
      '**/CHANGELOG.md',
    ],
    overrides: [
      {
        files: ['**/*.{js,cjs,mjs,ts,tsx,mts,cts}'],
        rules: {
          ...correctnessRules,
          'no-unexpected-multiline': 'off',
          'no-unused-vars': [
            'warn',
            {
              argsIgnorePattern: '^_',
              varsIgnorePattern: '^_',
              caughtErrorsIgnorePattern: '^_',
            },
          ],
          'no-empty-function': 'error',
          'typescript/adjacent-overload-signatures': 'error',
          'typescript/ban-ts-comment': 'error',
          'typescript/ban-types': 'error',
          'typescript/no-empty-interface': 'error',
          'typescript/no-explicit-any': 'off',
          'typescript/no-extra-non-null-assertion': 'error',
          'typescript/no-inferrable-types': 'error',
          'typescript/no-misused-new': 'error',
          'typescript/no-namespace': 'error',
          'typescript/no-non-null-asserted-optional-chain': 'error',
          'typescript/no-non-null-assertion': 'off',
          'typescript/no-this-alias': 'error',
          'typescript/no-unnecessary-type-constraint': 'error',
          'typescript/no-var-requires': 'error',
          'typescript/prefer-as-const': 'error',
          'typescript/prefer-namespace-keyword': 'error',
          'typescript/triple-slash-reference': 'error',
          'import/named': 'off',
          'import/namespace': 'error',
          'import/default': 'error',
          'import/export': 'error',
          'import/no-named-as-default': 'off',
          'import/no-named-as-default-member': 'warn',
          'import/no-duplicates': 'warn',
          curly: 'off',
          'unicode-bom': 'off',
          'unicorn/empty-brace-spaces': 'off',
          'unicorn/no-nested-ternary': 'off',
          'unicorn/number-literal-case': 'off',
        },
        plugins: ['import'],
        env: {
          es2018: true,
          es2026: true,
          node: true,
        },
        jsPlugins: [],
      },
      {
        files: [
          '**/test/**',
          '**/*.{test,spec}.{ts,tsx}',
          '**/vitest*.{ts,js}',
        ],
        rules: {
          'no-empty-function': 'off',
          'typescript/no-var-requires': 'off',
        },
        env: {
          jest: true,
          vitest: true,
        },
      },
      {
        files: [
          'src/webcomponent/**/*.ts',
          'test/webcomponent/webComponentFonts.test.ts',
        ],
        env: { browser: true },
      },
      {
        files: ['**/*.{js,cjs,mjs}'],
        rules: {
          'typescript/no-var-requires': 'off',
        },
      },
    ],
    // Keep the existing TypeScript declaration and test checks in build scripts.
    // The native checker uses a newer TypeScript version than our declaration compiler.
    options: {
      typeAware: false,
      typeCheck: false,
    },
    jsPlugins: [
      {
        name: 'vite-plus',
        specifier: 'vite-plus/oxlint-plugin',
      },
    ],
    rules: {
      'vite-plus/prefer-vite-plus-imports': 'error',
    },
  },
  fmt: {
    singleQuote: true,
    jsxSingleQuote: true,
    printWidth: 80,
    sortPackageJson: false,
    ignorePatterns: [
      '**/node_modules/**',
      '**/dist/**',
      '**/lib/**',
      '**/coverage/**',
      '**/.nyc_output/**',
      '**/build/**',
      '.pnpm-store/',
      'pnpm-lock.yaml',
      '**/stats.html',
      '**/*.log',
      '**/CHANGELOG.md',
    ],
  },
});
