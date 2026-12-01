// /app/api/cron/daily/route.ts
// Runs once a day. Sends two gentle nudges to people who signed up but haven't run a tool yet:
//   day 1: "a few details will make your results sound like you"
//   day 3: "your free coins are waiting"
// Coins never expire, so there are no trial or expiry emails.
//
// The job runs once a day, so each window is a full 24 hours wide: everyone falls into
// exactly one run. People who switched off marketing emails in Settings are skipped.

import { createAdminClient } from '@/lib/supabase/admin'
import { sendEmail }          from '@/lib/email'
import { isCronAuthorized }   from '@/lib/cron-auth'

const HOUR = 3600_000

async function nudge(
  admin: any,
  template: 'day1_nudge' | 'day3_nudge',
  fromHoursAgo: number,   // older edge of the window
  toHoursAgo: number,     // newer edge of the window
): Promise<number> {
  const now = Date.now()
  const { data: people } = await admin
    .from('profiles')
    .select('id, email, full_name, notification_preferences')
    .gte('created_at', new Date(now - fromHoursAgo * HOUR).toISOString())
    .lt('created_at',  new Date(now - toHoursAgo * HOUR).toISOString())
    .limit(500)

  const candidates = (people ?? []).filter(
    (p: any) => p.email && p.notification_preferences?.marketing_emails !== false,
  )
  if (!candidates.length) return 0

  // Anyone who has already run a tool doesn't need the nudge.
  const { data: ran } = await admin
    .from('coin_transactions')
    .select('user_id')
    .eq('type', 'deduction')
    .in('user_id', candidates.map((p: any) => p.id))
  const hasRun = new Set((ran ?? []).map((r: any) => r.user_id))

  let sent = 0
  for (const p of candidates) {
    if (hasRun.has(p.id)) continue
    const firstName = String(p.full_name ?? '').trim().split(' ')[0] || 'there'
    const res = await sendEmail({ to: p.email, template, data: { firstName } })
    if (res?.success) sent++
  }
  return sent
}

export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const admin = createAdminClient()
  const day1 = await nudge(admin, 'day1_nudge', 48, 24)
  const day3 = await nudge(admin, 'day3_nudge', 96, 72)

  return Response.json({ ok: true, day1, day3 })
}

export const dynamic = 'force-dynamic'
