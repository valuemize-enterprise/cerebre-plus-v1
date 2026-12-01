// /app/api/onboarding/complete/route.ts
// Atomically saves onboarding data + awards reward coins.

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { invalidateBalance } from '@/lib/performance/cache'
import { notify } from '@/lib/notifications'

export async function POST(request: NextRequest) {
  const supabase = await createServerClient()

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (!user || authError) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json()
  const {
    business_name, industry, city, years_in_business,
    whatsapp, description, target_customer, unique_advantage,
    social_proof, price_range, primary_cta, brand_voice,
    marketing_challenges, primary_challenge, target_customers,
  } = body

  // 1. Update profile
  const { error: updateError } = await supabase
    .from('profiles')
    .update({
      business_name: business_name?.trim(),
      industry,
      city: city?.trim(),
      years_in_business: years_in_business ? parseInt(years_in_business) : null,
      whatsapp: whatsapp?.trim(),
      description: description?.trim(),
      target_customer: target_customer?.trim(),
      unique_advantage: unique_advantage?.trim(),
      social_proof: social_proof?.trim(),
      price_range: price_range?.trim(),
      primary_cta: primary_cta?.trim(),
      brand_voice,
      marketing_challenges,
      primary_goal: null,
      primary_challenge: primary_challenge || marketing_challenges?.[0] || null,
      target_customers: target_customers?.trim(),
      onboarding_complete: true,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id)

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 })
  }

  // 2. Award the setup bonus only when the person completed every step.
  //    (Skipping is allowed, so nobody is blocked, but the bonus is the reason to finish.)
  if (body.skipped === true) {
    return NextResponse.json({ success: true, skipped: true })
  }

  //    The bonus is for a real profile, so the basics must be filled in.
  if (!business_name?.trim() || !industry) {
    return NextResponse.json({ success: true, rewarded: false })
  }

  //    The database pays this once per account, even if two requests race.
  const { data: reward, error: coinError } = await (createAdminClient() as any).rpc('claim_one_time_reward', {
    p_user_id: user.id,
    p_reason:  'onboarding_complete',
  })
  if (coinError) {
    console.error('[onboarding/complete] reward error:', coinError.message)
    return NextResponse.json({ success: true, rewarded: false })
  }

  if (reward?.awarded) {
    await invalidateBalance(user.id)
    await notify(user.id, {
      type:        'welcome',
      title:       `Your ${reward.coins} bonus coins are here`,
      message:     'Thanks for setting up your business. Everything you create now sounds like you. Pick a tool and run it.',
      icon:        '🎁',
      actionUrl:   '/tools',
      actionLabel: 'Pick a tool',
    })
  }

  return NextResponse.json({ success: true, rewarded: !!reward?.awarded, coins: reward?.coins ?? 0 })
}

export const dynamic = 'force-dynamic'
