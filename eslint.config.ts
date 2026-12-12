import eslint from '@eslint/js'
import eslintConfigPrettier from 'eslint-config-prettier'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig([
    { ignores: ['dist/**', 'node_modules/**', 'prettier.config.cjs'] },
    {
        files: ['**/*.{ts,tsx}'],
        extends: [
            eslint.configs.recommended,
            ...tseslint.configs.strictTypeChecked,
            ...tseslint.configs.stylisticTypeChecked,
            reactHooks.configs.flat['recommended-latest']
        ],
        languageOptions: {
            globals: { ...globals.browser },
            parserOptions: {
                projectService: true,
                tsconfigRootDir: import.meta.dirname
            }
        },
        plugins: {
            'react-refresh': reactRefresh
        },
        rules: {
            'react-refresh/only-export-components': ['error', { allowConstantExport: true }],
            '@typescript-eslint/consistent-type-imports': [
                'error',
                { prefer: 'type-imports', fixStyle: 'separate-type-imports' }
            ],
            '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
            '@typescript-eslint/no-explicit-any': 'error',
            '@typescript-eslint/no-unused-vars': [
                'error',
                { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }
            ],
            '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
            '@typescript-eslint/ban-ts-comment': 'error',
            '@typescript-eslint/no-deprecated': 'error',
            'eqeqeq': ['error', 'always'],
            'prefer-const': 'error',
            'no-alert': 'error',
            'no-console': ['error', { allow: ['warn', 'error'] }]
        }
    },
    {
        files: ['*.config.ts'],
        languageOptions: { globals: { ...globals.node } }
    },
    {
        // Dev tools run in Node and print their results.
        files: ['tools/**/*.ts'],
        languageOptions: { globals: { ...globals.node } },
        rules: { 'no-console': 'off' }
    },
    eslintConfigPrettier
])
