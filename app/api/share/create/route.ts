// ══════════════════════════════════════════════════════════════
// /app/api/share/create/route.ts
// Makes (or reuses) a private share link for one finished result.
// Returns the public URL and a ready-to-send WhatsApp message.
// Links last 30 days.
//
// Only the server writes share links. The signed-in user's session
// proves who owns the result; the link itself is saved with the
// server key, because browsers can no longer write to share_tokens.
// ══════════════════════════════════════════════════════════════

import { NextRequest, NextResponse } from 'next/server'
import { randomBytes }               from 'crypto'
import { createServerClient }        from '@/lib/supabase/server'
import { createAdminClient }         from '@/lib/supabase/admin'

const LINK_DAYS = 30

export async function POST(request: NextRequest) {
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Please sign in again to share this.' }, { status: 401 })

  const body = await request.json().catch(() => null) as { generationId?: string } | null
  const generationId = body?.generationId
  if (!generationId || typeof generationId !== 'string') {
    return NextResponse.json({ error: 'Choose a result to share.' }, { status: 400 })
  }

  // The user's own session can only see their own results.
  const { data: gen } = await supabase
    .from('generations')
    .select('id, tool_name, user_id, status')
    .eq('id', generationId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (!gen) return NextResponse.json({ error: "We couldn't find that result." }, { status: 404 })
  if (gen.status !== 'completed') {
    return NextResponse.json({ error: 'Only finished results can be shared.' }, { status: 409 })
  }

  const admin   = createAdminClient() as any
  const nowIso  = new Date().toISOString()
  const base    = (process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin).replace(/\/+$/, '')

  // Reuse a link that is still switched on and has not expired.
  const { data: existing } = await admin
    .from('share_tokens')
    .select('token, expires_at')
    .eq('generation_id', generationId)
    .eq('user_id', user.id)
    .eq('is_active', true)
    .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (existing) {
    const url = `${base}/shared/${existing.token}`
    return NextResponse.json({ token: existing.token, url, waMessage: buildWAMessage(url, gen.tool_name), expiresAt: existing.expires_at })
  }

  // The link is the only key to this page, so it must not be guessable.
  const token     = `cp_${randomBytes(18).toString('base64url')}`
  const expiresAt = new Date(Date.now() + LINK_DAYS * 24 * 60 * 60 * 1000).toISOString()

  const { error } = await admin
    .from('share_tokens')
    .insert({ token, generation_id: generationId, user_id: user.id, expires_at: expiresAt })

  if (error) {
    console.error('[share/create] insert failed', error.message)
    return NextResponse.json({ error: "We couldn't create the link just now. Please try again." }, { status: 500 })
  }

  const url = `${base}/shared/${token}`
  return NextResponse.json({ token, url, waMessage: buildWAMessage(url, gen.tool_name), expiresAt })
}

function buildWAMessage(url: string, toolName: string): string {
  return `Look what Cerebre Plus created for my business with ${toolName} 👇\n\n${url}\n\nTry it free at cerebreplus.com`
}

export const dynamic = 'force-dynamic'
