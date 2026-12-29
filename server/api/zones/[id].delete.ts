import { z } from 'zod'

/** Deleting a zone that is already gone succeeds: the outcome is what was asked for. */
export default defineEventHandler(async (event) => {
  const id = z.uuid().safeParse(getRouterParam(event, 'id'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid zone id' })
  await zoneStorage().removeItem(id.data)
  setResponseStatus(event, 204)
  return null
})
