// POST /api/partners/claim  { slug, code? }
// Attaches the signed-in user to a partner. Idempotent. Used as the safety net
// when the user arrived via a partner link but signed in another way (Google, magic link).
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { claimPartner } from '@/lib/partners'

export async function POST(request: NextRequest) {
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 })

  const body = await request.json().catch(() => ({}))
  if (!body?.slug) return NextResponse.json({ ok: false, reason: 'not_found' })

  const result = await claimPartner(user.id, String(body.slug), body.code ? String(body.code) : null)
  return NextResponse.json(result)
}

export const dynamic = 'force-dynamic'
