// /app/api/admin/partners/route.ts
// GET   — list partners with headline numbers
// POST  — create a partner
// PATCH — update settings, switch on/off, top up the sponsored coin pool
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getAdminSession, unauthorized, forbidden } from '@/lib/admin/auth'
import { hasPermission } from '@/lib/admin/permissions'
import {
  PARTNER_TYPES, cleanSlug, cleanBrandColor, cleanLogoUrl, partnerJoinLink, appUrl,
} from '@/lib/partners'

const text = (v: unknown, max: number) => {
  const s = String(v ?? '').trim().slice(0, max)
  return s || null
}

function cleanDomains(v: unknown): string[] {
  const list = Array.isArray(v) ? v : String(v ?? '').split(/[\s,;]+/)
  return Array.from(new Set(
    list.map(d => String(d).trim().toLowerCase().replace(/^@/, '')).filter(d => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d)),
  )).slice(0, 20)
}

export async function GET(request: NextRequest) {
  const session = await getAdminSession(request)
  if (!session) return unauthorized()
  if (!hasPermission(session.role, 'view_sme_club')) return forbidden()

  const admin = createAdminClient() as any
  const { data: partners, error } = await admin.from('partners').select('*').order('created_at', { ascending: false })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const rows = await Promise.all((partners ?? []).map(async (p: any) => {
    const [{ count: members }, { count: pending }, { count: claimed }] = await Promise.all([
      admin.from('partner_members').select('*', { count: 'exact', head: true }).eq('partner_id', p.id),
      admin.from('partner_invites').select('*', { count: 'exact', head: true }).eq('partner_id', p.id).eq('status', 'pending'),
      admin.from('partner_invites').select('*', { count: 'exact', head: true }).eq('partner_id', p.id).eq('status', 'claimed'),
    ])
    return {
      ...p,
      members: members ?? 0, invites_pending: pending ?? 0, invites_claimed: claimed ?? 0,
      join_link:   partnerJoinLink(p.slug),
      report_link: `${appUrl()}/partner/${p.report_token}`,
    }
  }))
  return NextResponse.json({ partners: rows })
}

export async function POST(request: NextRequest) {
  const session = await getAdminSession(request)
  if (!session) return unauthorized()
  if (!hasPermission(session.role, 'grant_coins')) return forbidden()

  const b = await request.json().catch(() => ({}))
  const slug = cleanSlug(b.slug)
  if (!slug) return NextResponse.json({ error: 'Link name must be 2–41 characters: lowercase letters, numbers and dashes.' }, { status: 400 })
  const name = text(b.name, 80)
  if (!name) return NextResponse.json({ error: 'Partner name is required.' }, { status: 400 })

  const pool = Math.max(0, Math.min(1_000_000, parseInt(b.coin_pool ?? 0, 10) || 0))
  const row = {
    slug, name,
    partner_type:    PARTNER_TYPES.includes(b.partner_type) ? b.partner_type : 'other',
    logo_url:        cleanLogoUrl(b.logo_url),
    brand_color:     cleanBrandColor(b.brand_color),
    headline:        text(b.headline, 120),
    welcome_message: text(b.welcome_message, 300),
    contact_name:    text(b.contact_name, 80),
    contact_email:   text(b.contact_email, 120),
    bonus_coins:     Math.max(0, Math.min(1000, parseInt(b.bonus_coins ?? 0, 10) || 0)),
    coin_pool:       pool,
    coin_pool_total: pool,
    require_invite:  !!b.require_invite,
    allowed_domains: cleanDomains(b.allowed_domains),
    starts_at:       b.starts_at || null,
    ends_at:         b.ends_at || null,
  }
  const admin = createAdminClient() as any
  const { data, error } = await admin.from('partners').insert(row).select('*').single()
  if (error) {
    const dup = /duplicate|unique/i.test(error.message)
    return NextResponse.json({ error: dup ? 'That link name is already taken. Try another.' : error.message }, { status: dup ? 409 : 500 })
  }
  return NextResponse.json({ partner: { ...data, join_link: partnerJoinLink(data.slug), report_link: `${appUrl()}/partner/${data.report_token}` } })
}

export async function PATCH(request: NextRequest) {
  const session = await getAdminSession(request)
  if (!session) return unauthorized()
  if (!hasPermission(session.role, 'grant_coins')) return forbidden()

  const id = request.nextUrl.searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })
  const b = await request.json().catch(() => ({}))
  const admin = createAdminClient() as any

  // Top up the sponsored pool (atomic read-modify-write is fine here: admin-only, low frequency)
  if (b.add_pool !== undefined) {
    const add = Math.max(1, Math.min(1_000_000, parseInt(b.add_pool, 10) || 0))
    const { data: cur } = await admin.from('partners').select('coin_pool, coin_pool_total').eq('id', id).single()
    if (!cur) return NextResponse.json({ error: 'Partner not found' }, { status: 404 })
    const { error } = await admin.from('partners')
      .update({ coin_pool: cur.coin_pool + add, coin_pool_total: cur.coin_pool_total + add, updated_at: new Date().toISOString() })
      .eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if (b.is_active !== undefined)       patch.is_active = !!b.is_active
  if (b.require_invite !== undefined)  patch.require_invite = !!b.require_invite
  if (b.name !== undefined)            patch.name = text(b.name, 80) ?? undefined
  if (b.headline !== undefined)        patch.headline = text(b.headline, 120)
  if (b.welcome_message !== undefined) patch.welcome_message = text(b.welcome_message, 300)
  if (b.logo_url !== undefined)        patch.logo_url = cleanLogoUrl(b.logo_url)
  if (b.brand_color !== undefined)     patch.brand_color = cleanBrandColor(b.brand_color)
  if (b.allowed_domains !== undefined) patch.allowed_domains = cleanDomains(b.allowed_domains)
  if (b.bonus_coins !== undefined)     patch.bonus_coins = Math.max(0, Math.min(1000, parseInt(b.bonus_coins, 10) || 0))
  if (b.ends_at !== undefined)         patch.ends_at = b.ends_at || null
  if (b.starts_at !== undefined)       patch.starts_at = b.starts_at || null

  const { error } = await admin.from('partners').update(patch).eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}

export const dynamic = 'force-dynamic'
