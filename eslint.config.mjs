import tseslint from 'typescript-eslint';

export default tseslint.config(
    {ignores: ['dist/**', 'docs/.vitepress/**', 'node_modules/**', 'src/dist/**', 'eslint.config.mjs', 'vite.config.mts', 'scripts/**', 'src/callspec-ui/ui/**', 'assets/**', 'site/docs-site/**', 'site/.astro/**', 'site/astro.config.mjs', 'site/scripts/**', 'site/src/content/**', 'site/assets/**']},
    ...tseslint.configs.recommended,
    {
        files: ['**/*.ts'],
        rules: {
            '@typescript-eslint/explicit-function-return-type': 'error',
            '@typescript-eslint/no-explicit-any': 'off',
            '@typescript-eslint/no-unused-vars': ['error', {argsIgnorePattern: '^_'}],
            'max-lines-per-function': 'off',
        },
    },
);
