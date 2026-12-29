import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: { '~': path('./app'), '#shared': path('./shared') },
  },
  test: {
    environment: 'happy-dom',
    include: ['tests/unit/**/*.test.ts'],
    setupFiles: ['tests/support/setup.ts'],
    server: { deps: { inline: ['vuetify'] } },
    coverage: {
      include: ['app/**/*.{ts,vue}', 'shared/**/*.ts', 'simulator/**/*.ts'],
      reporter: ['text', 'html'],
    },
  },
})
