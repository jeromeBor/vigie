import type { Backend } from '~/services/backend'

export default defineNuxtPlugin({
  name: 'backend',
  async setup() {
    const { public: { demo, mqttUrl }, app: { baseURL } } = useRuntimeConfig()
    // Imported on demand, so that neither version downloads the other one's code.
    const backend: Backend = demo
      ? await import('~/demo/demoBackend').then(module => module.createDemoBackend(`${baseURL}map/land.json`))
      : await import('~/services/backend').then(module => module.createServerBackend(mqttUrl))
    return { provide: { backend } }
  },
})
