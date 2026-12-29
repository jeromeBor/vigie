/** The server answered and said no. Anything else is a connection problem, worth retrying. */
export function wasRefused(error: unknown): boolean {
  const status = (error as { statusCode?: number } | null)?.statusCode
  return status !== undefined && status >= 400 && status < 500
}
