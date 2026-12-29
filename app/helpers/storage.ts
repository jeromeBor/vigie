/** Storage can be full or blocked (private browsing). The live view must go on without it. */
export function warnStorageUnavailable(error: unknown): null {
  console.warn('Offline storage unavailable', error)
  return null
}
