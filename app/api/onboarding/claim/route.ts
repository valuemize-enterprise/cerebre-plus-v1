// /app/api/onboarding/claim/route.ts
// For people who skipped onboarding and filled in their business details later.
// Pays the one-time setup bonus once their name and industry are saved.

import { NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { grantSetupBonus } from '@/lib/rewards'

export async function POST() {
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('business_name, industry')
    .eq('id', user.id)
    .maybeSingle()

  const p = profile as { business_name?: string | null; industry?: string | null } | null
  if (!p?.business_name?.trim() || !p?.industry) {
    return NextResponse.json({ rewarded: false, coins: 0 })
  }

  const result = await grantSetupBonus(user)
  return NextResponse.json(result)
}

export const dynamic = 'force-dynamic'
