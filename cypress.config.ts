import { defineConfig } from 'cypress'
import { createBrokerTasks } from './cypress/support/broker.ts'

export default defineConfig({
  viewportWidth: 1280,
  viewportHeight: 800,
  video: false,
  e2e: {
    baseUrl: 'http://localhost:3000',
    setupNodeEvents(on) {
      on('task', createBrokerTasks('ws://localhost:9001'))
    },
  },
})
