// /app/api/coins/reward/route.ts
// Bonus coins for something the person did in the app. Each reward can be
// claimed once per account, and the database enforces that.
//
// Only rewards that make sense to claim from the browser live here.
// The profile-setup bonus is awarded by /api/onboarding/complete.
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { invalidateBalance } from '@/lib/performance/cache'
import { notify } from '@/lib/notifications'

const CLIENT_CLAIMABLE = new Set(['pwa_install'])

export async function POST(request: NextRequest) {
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 })

  let reason = ''
  try { reason = String((await request.json())?.reason ?? '') } catch {}

  if (!CLIENT_CLAIMABLE.has(reason)) {
    return NextResponse.json({ error: 'That reward is not available.' }, { status: 400 })
  }

  const { data, error } = await (createAdminClient() as any).rpc('claim_one_time_reward', {
    p_user_id: user.id,
    p_reason:  reason,
  })

  if (error) {
    console.error('[coins/reward] claim failed:', error.message)
    return NextResponse.json({ error: "We couldn't add your bonus coins. Please try again in a moment." }, { status: 500 })
  }

  if (!data?.awarded) {
    return NextResponse.json({ awarded: 0, already_claimed: !!data?.already_claimed })
  }

  await invalidateBalance(user.id)
  await notify(user.id, {
    type:        'system',
    title:       `+${data.coins} bonus coins`,
    message:     'Thanks for installing Cerebre Plus. Your bonus coins are in your balance.',
    icon:        '🎁',
    actionUrl:   '/tools',
    actionLabel: 'Use them',
  })

  return NextResponse.json({ awarded: data.coins, reason })
}

export const dynamic = 'force-dynamic'
