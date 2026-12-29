import { QueryClient, VueQueryPlugin, onlineManager } from '@tanstack/vue-query'
import { persistQueryClient } from '@tanstack/query-persist-client-core'
import { useBackend } from '~/composables/useBackend'
import { registerZoneChanges } from '~/composables/useZones'
import { openOfflineDb } from '~/services/offlineDb'
import { useInterfaceStore } from '~/stores/interface'

const ONE_WEEK = 7 * 24 * 60 * 60 * 1000

export default defineNuxtPlugin({
  name: 'offline',
  dependsOn: ['pinia', 'backend'],
  async setup(nuxtApp) {
    const ui = useInterfaceStore()

    // TanStack Query assumes it starts online, which is wrong for a cold start at sea.
    onlineManager.setOnline(navigator.onLine)
    ui.online = navigator.onLine
    onlineManager.subscribe(online => ui.online = online)

    const client = new QueryClient({
      defaultOptions: { queries: { gcTime: ONE_WEEK, staleTime: 30_000 } },
    })
    registerZoneChanges(client, useBackend().api, change => ui.notify(
      change.type === 'save' ? `Zone "${change.zone.name}" was refused by the server.` : 'The zone could not be deleted.',
    ))
    nuxtApp.vueApp.use(VueQueryPlugin, { queryClient: client })

    const db = await openOfflineDb().catch((error) => {
      console.warn('Offline storage unavailable', error)
      return null
    })

    if (db) {
      const [, restored] = persistQueryClient({
        queryClient: client,
        persister: db.queryPersister,
        maxAge: ONE_WEEK,
        dehydrateOptions: {
          // By default only paused mutations are kept. One that is retrying matters just as much.
          shouldDehydrateMutation: mutation => mutation.state.status === 'pending',
        },
      })
      await restored
      // Offline, these pause by themselves until the connection returns.
      for (const mutation of client.getMutationCache().getAll()) {
        if (mutation.state.status === 'pending') void mutation.continue().catch(() => {})
      }
    }

    return { provide: { offlineDb: db } }
  },
})
