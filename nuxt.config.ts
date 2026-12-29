import { dayPalette, nightPalette } from './app/utils/palette'

/** GitHub Pages serves a project from a sub-path, such as /vigie/. */
const baseURL = process.env.NUXT_APP_BASE_URL || '/'

export default defineNuxtConfig({

  modules: ['@pinia/nuxt', 'vuetify-nuxt-module', '@vite-pwa/nuxt', '@nuxt/eslint'],

  // Canvas map, IndexedDB, WebSocket: there is nothing useful to render on the server.
  // The shell is prerendered so that the service worker can serve it offline.
  ssr: false,

  app: {
    baseURL,
    head: {
      title: 'Vigie',
      htmlAttrs: { lang: 'en' },
      meta: [
        { name: 'description', content: 'Live fleet chart that keeps working offline' },
        { name: 'theme-color', content: dayPalette.ink },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: `${baseURL}icon.svg` }],
    },
  },

  css: [
    '@fontsource/b612/latin-400.css',
    '@fontsource/b612/latin-700.css',
    'ol/ol.css',
    '~/assets/main.css',
  ],

  runtimeConfig: {
    public: {
      /** NUXT_PUBLIC_MQTT_URL, read at build time. Empty: port 9001 of the current host. */
      mqttUrl: '',
      /** NUXT_PUBLIC_DEMO: run the ships and the API inside the page, with no server at all. */
      demo: false,
      /** NUXT_PUBLIC_REPOSITORY_URL: linked from the demo. */
      repositoryUrl: '',
    },
  },
  compatibilityDate: '2026-12-01',
  nitro: {
    prerender: { routes: ['/'], crawlLinks: false },
    storage: { zones: { driver: 'fs', base: './.data/zones' } },
    devStorage: { zones: { driver: 'fs', base: './.data/zones' } },
  },

  typescript: { strict: true },
  eslint: { config: { stylistic: true } },

  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: 'Vigie',
      short_name: 'Vigie',
      description: 'Live fleet chart that keeps working offline',
      theme_color: dayPalette.ink,
      background_color: dayPalette.sea,
      display: 'standalone',
      icons: [
        { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
      ],
    },
    generateSW: {
      // The service worker owns static files, basemap included. Data belongs to IndexedDB.
      globPatterns: ['**/*.{js,css,html,json,svg,png,woff2}'],
      // Static hosting fallbacks, identical to index.html. One missing file blocks the whole install.
      globIgnores: ['200.html', '404.html'],
      navigateFallback: baseURL,
      navigateFallbackDenylist: [/^\/api\//],
      cleanupOutdatedCaches: true,
    },
  },

  vuetify: {
    vuetifyOptions: {
      icons: { defaultSet: 'mdi-svg' },
      theme: {
        defaultTheme: 'day',
        themes: {
          day: {
            dark: false,
            colors: {
              'background': dayPalette.sea,
              'surface': '#ffffff',
              'on-surface': dayPalette.ink,
              'primary': dayPalette.ink,
              'secondary': dayPalette.annotation,
              'error': '#b3261e',
            },
          },
          night: {
            dark: true,
            colors: {
              'background': nightPalette.sea,
              'surface': '#152530',
              'on-surface': nightPalette.ink,
              'primary': nightPalette.ink,
              'on-primary': nightPalette.sea,
              'secondary': nightPalette.annotation,
              'error': '#ffb4ab',
            },
          },
        },
      },
      defaults: {
        VBtn: { variant: 'text', rounded: 'sm' },
        VTextField: { variant: 'outlined', density: 'compact', hideDetails: 'auto' },
      },
    },
  },
})
