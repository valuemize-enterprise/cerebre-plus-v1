// lib/referrals.ts  (server only)
//
// Referral programme under the coin model:
//   - A friend signs up with your link          -> a "signed_up" row is recorded.
//   - They finish setting up their business     -> you get REFERRAL_REWARD_COINS.
//
// The reward step is only ever called by the request that wins the one-time
// onboarding claim (see /api/onboarding/complete), so one friend can pay out
// at most once, even if the form is submitted twice.

import { createAdminClient } from '@/lib/supabase/admin'
import { invalidateBalance } from '@/lib/performance/cache'
import { notify } from '@/lib/notifications'
import { REFERRAL_REWARD_COINS, MAX_REWARDED_REFERRALS } from '@/lib/referral-constants'

const CODE_RE = /^[0-9a-f]{8}$/i

/** Turns a referral code into the referrer's id. The code is the first group of their uuid. */
async function findReferrerId(admin: any, rawCode: string | null | undefined): Promise<{ id: string; code: string } | null> {
  const code = (rawCode ?? '').trim().toLowerCase()
  if (!CODE_RE.test(code)) return null
  const { data } = await admin
    .from('profiles')
    .select('id')
    .gte('id', `${code}-0000-0000-0000-000000000000`)
    .lte('id', `${code}-ffff-ffff-ffff-ffffffffffff`)
    .limit(1)
  const id = data?.[0]?.id
  return id ? { id, code: code.toUpperCase() } : null
}

/** Remember who invited this person. Never throws, never blocks signup. */
export async function recordReferralSignup(userId: string, email: string | null | undefined, code: string | null | undefined): Promise<void> {
  try {
    const admin: any = createAdminClient()
    const referrer = await findReferrerId(admin, code)
    if (!referrer || referrer.id === userId) return

    const { data: existing } = await admin.from('referrals').select('id').eq('referred_user_id', userId).limit(1)
    if (existing?.length) return

    const { error } = await admin.from('referrals').insert({
      referrer_id:      referrer.id,
      referral_code:    referrer.code,
      referred_email:   email ?? null,
      referred_user_id: userId,
      status:           'signed_up',
      signed_up_at:     new Date().toISOString(),
    })
    if (error) console.error('[referrals] record signup failed:', error.message)
  } catch (e: any) {
    console.error('[referrals] record signup failed:', e?.message)
  }
}

/**
 * Pay the person who invited this user. Call it once, when the friend has just
 * finished setting up their business. Returns the coins paid (0 if none).
 */
export async function rewardReferrerForSetup(
  userId: string,
  email: string | null | undefined,
  fallbackCode?: string | null,
): Promise<number> {
  try {
    const admin: any = createAdminClient()

    const { data: rows } = await admin
      .from('referrals')
      .select('id, referrer_id, referral_code, status')
      .eq('referred_user_id', userId)
      .limit(1)
    const row = rows?.[0]
    if (row && (row.status === 'rewarded' || row.status === 'converted')) return 0

    let referrerId: string | null = row?.referrer_id ?? null
    let code: string | null       = row?.referral_code ?? null
    if (!referrerId) {
      const found = await findReferrerId(admin, fallbackCode)
      referrerId = found?.id ?? null
      code       = found?.code ?? null
    }
    if (!referrerId || referrerId === userId || !code) return 0

    const { count } = await admin
      .from('referrals')
      .select('id', { count: 'exact', head: true })
      .eq('referrer_id', referrerId)
      .eq('status', 'rewarded')
    const atLimit = (count ?? 0) >= MAX_REWARDED_REFERRALS
    const coins   = atLimit ? 0 : REFERRAL_REWARD_COINS
    const now     = new Date().toISOString()

    // Pay first, then write the row. The caller guarantees this runs once per friend,
    // so the worst case of a failed row write is a missing history line, never a double payout.
    if (coins > 0) {
      const { error } = await admin.rpc('credit_coins', {
        p_user_id:     referrerId,
        p_amount:      coins,
        p_type:        'referral_bonus',
        p_description: 'A friend you invited finished setting up their business',
        p_reference:   `referral:${userId}`,
      })
      if (error) {
        console.error('[referrals] credit failed:', error.message)
        return 0
      }
    }

    const fields = {
      status:        atLimit ? 'converted' : 'rewarded',
      coins_awarded: coins,
      converted_at:  now,
      awarded_at:    atLimit ? null : now,
    }
    if (row) {
      await admin.from('referrals').update(fields).eq('id', row.id)
    } else {
      await admin.from('referrals').insert({
        referrer_id:      referrerId,
        referral_code:    code,
        referred_email:   email ?? null,
        referred_user_id: userId,
        signed_up_at:     now,
        ...fields,
      })
    }

    if (coins > 0) {
      await invalidateBalance(referrerId)
      await notify(referrerId, {
        type:        'referral_earned',
        title:       `+${coins} coins: your friend is all set up`,
        message:     'Someone you invited just finished setting up their business. Thanks for spreading the word. Your coins are in your balance.',
        icon:        '🎁',
        actionUrl:   '/referral',
        actionLabel: 'See your invites',
      })
    }
    return coins
  } catch (e: any) {
    console.error('[referrals] reward failed:', e?.message)
    return 0
  }
}
