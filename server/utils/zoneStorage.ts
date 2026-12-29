import type { Zone } from '#shared/schemas'

/** One file per zone: concurrent writes to different zones cannot clobber each other. */
export const zoneStorage = () => useStorage<Zone>('zones')
