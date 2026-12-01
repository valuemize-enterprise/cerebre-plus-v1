// /app/api/referral/route.ts
// GET: the signed-in person's invite link, their code and who they've invited.
// Rewards are paid by lib/referrals.ts when a friend finishes setting up.

import { NextResponse }      from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { createAdminClient }  from '@/lib/supabase/admin'
import { referralCodeFor, REFERRAL_REWARD_COINS, MAX_REWARDED_REFERRALS } from '@/lib/referral-constants'

// "ngozi@gmail.com" -> "ng•••@gmail.com". We show who joined without exposing their address.
function mask(email: string | null): string {
  if (!email || !email.includes('@')) return 'A friend'
  const [name, domain] = email.split('@')
  return `${name.slice(0, 2)}•••@${domain}`
}

export async function GET() {
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 })

  const code   = referralCodeFor(user.id)
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://www.cerebreplus.com').replace(/\/$/, '')

  // Read with the admin client, scoped to this person's own rows.
  const { data } = await (createAdminClient() as any)
    .from('referrals')
    .select('id, referred_email, status, coins_awarded, created_at, converted_at')
    .eq('referrer_id', user.id)
    .order('created_at', { ascending: false })
    .limit(100)

  const list = (data ?? []) as any[]

  return NextResponse.json({
    code,
    link:         `${appUrl}/signup?ref=${code}`,
    reward_coins: REFERRAL_REWARD_COINS,
    max_rewards:  MAX_REWARDED_REFERRALS,
    total:        list.length,
    rewarded:     list.filter(r => r.status === 'rewarded').length,
    coins_earned: list.reduce((n, r) => n + (r.coins_awarded ?? 0), 0),
    referrals:    list.map(r => ({
      id:           r.id,
      who:          mask(r.referred_email),
      status:       r.status,
      coins:        r.coins_awarded ?? 0,
      created_at:   r.created_at,
    })),
  })
}

export const dynamic = 'force-dynamic'
