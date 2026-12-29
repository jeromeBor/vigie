import cypress from 'eslint-plugin-cypress'
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt({
  // Only the TanStack Query composables talk to the API. Everyone else goes through them.
  files: ['app/**/*.{ts,vue}'],
  ignores: ['app/models/**', 'app/composables/useVessels.ts', 'app/composables/useZones.ts'],
  rules: {
    'no-restricted-imports': ['error', {
      patterns: [{
        regex: '/models/(?!request$)',
        message: 'Use a TanStack Query composable instead (app/composables).',
      }],
    }],
  },
}, {
  files: ['cypress/**/*.ts'],
  ...cypress.configs.recommended,
})
