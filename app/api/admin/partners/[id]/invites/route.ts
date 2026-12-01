// /app/api/admin/partners/[id]/invites/route.ts
// GET  — list invites (and their status)
// POST — bulk create from a pasted list / CSV; optionally email each person
//        body: { list: string, send_emails?: boolean }
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getAdminSession, unauthorized, forbidden } from '@/lib/admin/auth'
import { hasPermission } from '@/lib/admin/permissions'
import { parseInviteList, makeInviteCode, partnerJoinLink } from '@/lib/partners'
import { sendPartnerInvite } from '@/lib/email/sender'

const MAX_PER_UPLOAD = 500

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getAdminSession(request)
  if (!session) return unauthorized()
  if (!hasPermission(session.role, 'view_sme_club')) return forbidden()

  const admin = createAdminClient() as any
  const { data: partner } = await admin.from('partners').select('slug').eq('id', params.id).single()
  if (!partner) return NextResponse.json({ error: 'Partner not found' }, { status: 404 })

  const { data, error } = await admin.from('partner_invites')
    .select('id,email,name,code,status,claimed_at,emailed_at,created_at')
    .eq('partner_id', params.id).order('created_at', { ascending: false }).limit(2000)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({
    invites: (data ?? []).map((i: any) => ({ ...i, link: partnerJoinLink(partner.slug, i.code) })),
  })
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getAdminSession(request)
  if (!session) return unauthorized()
  if (!hasPermission(session.role, 'grant_coins')) return forbidden()

  const body = await request.json().catch(() => ({}))
  const { rows, skipped } = parseInviteList(String(body.list ?? ''))
  if (rows.length === 0) {
    return NextResponse.json({ error: 'No valid email addresses found. Paste one email per line.', skipped }, { status: 400 })
  }
  if (rows.length > MAX_PER_UPLOAD) {
    return NextResponse.json({ error: `Please add up to ${MAX_PER_UPLOAD} people at a time.` }, { status: 400 })
  }

  const admin = createAdminClient() as any
  const { data: partner } = await admin.from('partners')
    .select('id,slug,name,bonus_coins,coin_pool').eq('id', params.id).single()
  if (!partner) return NextResponse.json({ error: 'Partner not found' }, { status: 404 })

  // Skip anyone already invited
  const { data: existing } = await admin.from('partner_invites').select('email').eq('partner_id', partner.id).not('email', 'is', null)
  const have = new Set((existing ?? []).map((e: any) => String(e.email).toLowerCase()))
  const fresh = rows.filter(r => !have.has(r.email))
  const alreadyInvited = rows.length - fresh.length

  const toInsert = fresh.map(r => ({ partner_id: partner.id, email: r.email, name: r.name, code: makeInviteCode() }))
  let created: any[] = []
  if (toInsert.length) {
    const { data, error } = await admin.from('partner_invites').insert(toInsert).select('id,email,name,code')
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    created = data ?? []
  }

  // Optional: email each person their personal link. Failures never undo the invites.
  let emailed = 0, emailFailed = 0
  if (body.send_emails && created.length) {
    const totalCoins = 70 + (partner.coin_pool >= partner.bonus_coins ? partner.bonus_coins : 0)
    for (const inv of created) {
      const r = await sendPartnerInvite({
        email: inv.email, name: inv.name, partnerName: partner.name, code: inv.code,
        joinUrl: partnerJoinLink(partner.slug, inv.code), totalCoins,
      }).catch(() => ({ success: false }))
      if (r.success) {
        emailed++
        await admin.from('partner_invites').update({ emailed_at: new Date().toISOString() }).eq('id', inv.id)
      } else emailFailed++
    }
  }

  return NextResponse.json({
    created: created.length, already_invited: alreadyInvited, skipped, emailed, email_failed: emailFailed,
    invites: created.map(c => ({ ...c, link: partnerJoinLink(partner.slug, c.code) })),
  })
}

export const dynamic = 'force-dynamic'
