// lib/rewards.ts  (server only)
// The bonus for setting up your business profile. Used by the onboarding form
// and by the profile page (for people who skipped onboarding and filled it in later).
// The database pays it once per account, even if two requests race.

import { createAdminClient } from '@/lib/supabase/admin'
import { invalidateBalance } from '@/lib/performance/cache'
import { notify } from '@/lib/notifications'
import { rewardReferrerForSetup } from '@/lib/referrals'

export async function grantSetupBonus(
  user: { id: string; email?: string | null; user_metadata?: Record<string, any> },
  referralCode?: string | null,
): Promise<{ rewarded: boolean; coins: number }> {
  const { data: reward, error } = await (createAdminClient() as any).rpc('claim_one_time_reward', {
    p_user_id: user.id,
    p_reason:  'onboarding_complete',
  })
  if (error) {
    console.error('[rewards] setup bonus failed:', error.message)
    return { rewarded: false, coins: 0 }
  }
  if (!reward?.awarded) return { rewarded: false, coins: 0 }

  await invalidateBalance(user.id)
  await notify(user.id, {
    type:        'welcome',
    title:       `Your ${reward.coins} bonus coins are here`,
    message:     'Thanks for setting up your business. Everything you create now sounds like you. Pick a tool and run it.',
    icon:        '🎁',
    actionUrl:   '/tools',
    actionLabel: 'Pick a tool',
  })

  // The friend who invited this person is thanked too. This only runs for the request
  // that won the one-time claim above, so it can't pay twice.
  await rewardReferrerForSetup(user.id, user.email, referralCode ?? user.user_metadata?.referral_code)

  return { rewarded: true, coins: reward.coins ?? 0 }
}
