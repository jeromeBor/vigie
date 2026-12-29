import type { Zone } from '#shared/schemas'

export default defineEventHandler(async () => {
  const storage = zoneStorage()
  const zones = await Promise.all((await storage.getKeys()).map(key => storage.getItem(key)))
  return zones
    .filter((zone): zone is Zone => zone !== null)
    .sort((a, b) => a.createdAt - b.createdAt)
})
