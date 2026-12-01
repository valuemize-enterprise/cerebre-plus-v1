// lib/cron-auth.ts
// One check for every scheduled job.
//
// Vercel Cron sends "Authorization: Bearer <CRON_SECRET>" when an env var named CRON_SECRET exists.
// CEREBRE_CRON_SECRET is accepted too, so jobs can also be started by hand with that secret.
// A secret that isn't set (or is too short to be a real secret) never matches anything, so
// "Bearer undefined" can't get in.

import { timingSafeEqual } from 'crypto'

export function isCronAuthorized(request: Request): boolean {
  const header = request.headers.get('authorization') ?? ''
  const secrets = [process.env.CRON_SECRET, process.env.CEREBRE_CRON_SECRET]
    .filter((s): s is string => typeof s === 'string' && s.length >= 16)

  const given = Buffer.from(header)
  return secrets.some(secret => {
    const want = Buffer.from(`Bearer ${secret}`)
    return want.length === given.length && timingSafeEqual(want, given)
  })
}
