import type { Backend } from '~/services/backend'

export const useBackend = (): Backend => useNuxtApp().$backend as Backend
