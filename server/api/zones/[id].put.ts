import { zoneSchema } from '#shared/schemas'

/**
 * The client picks the id, which makes this idempotent: a zone drawn offline can
 * be sent again after a dropped connection without creating a duplicate.
 */
export default defineEventHandler(async (event) => {
  const zone = await readValidatedBody(event, body => zoneSchema.safeParse(body))
  if (!zone.success) throw createError({ statusCode: 400, statusMessage: 'Invalid zone' })
  if (zone.data.id !== getRouterParam(event, 'id')) {
    throw createError({ statusCode: 400, statusMessage: 'Zone id does not match the URL' })
  }
  await zoneStorage().setItem(zone.data.id, zone.data)
  return zone.data
})
