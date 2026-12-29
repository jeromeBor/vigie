import cypress from 'eslint-plugin-cypress'
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt({
  files: ['cypress/**/*.ts'],
  ...cypress.configs.recommended,
})
