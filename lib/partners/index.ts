// /lib/partners/index.ts
// Server-side helpers for the partner network (banks, associations, SME networks).
// SERVER ONLY — uses the service-role client.

import { createAdminClient } from '@/lib/supabase/admin'

export const PARTNER_TYPES = [
  'bank', 'fintech', 'association', 'cooperative', 'ngo', 'corporate', 'media', 'other',
] as const
export type PartnerType = (typeof PARTNER_TYPES)[number]

/** Only the fields that are safe to show on a public page. */
export interface PublicPartner {
  slug:            string
  name:            string
  partner_type:    PartnerType
  logo_url:        string | null
  brand_color:     string
  headline:        string | null
  welcome_message: string | null
  bonus_coins:     number
  require_invite:  boolean
  /** true when the pool still has coins for the next member */
  bonus_available: boolean
  /** false when switched off or outside its start/end dates */
  open:            boolean
}

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,40}$/

export function cleanSlug(input: unknown): string | null {
  const s = String(input ?? '').trim().toLowerCase()
  return SLUG_RE.test(s) ? s : null
}

export function cleanBrandColor(input: unknown): string {
  const s = String(input ?? '').trim()
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : '#E09818'
}

/** Logos must be https images; anything else is dropped. */
export function cleanLogoUrl(input: unknown): string | null {
  const s = String(input ?? '').trim()
  if (!s) return null
  try {
    const u = new URL(s)
    return u.protocol === 'https:' ? u.toString() : null
  } catch { return null }
}

export async function getPublicPartner(slugInput: string): Promise<PublicPartner | null> {
  const slug = cleanSlug(slugInput)
  if (!slug) return null
  const admin = createAdminClient()
  const { data } = await (admin as any)
    .from('partners')
    .select('slug,name,partner_type,logo_url,brand_color,headline,welcome_message,bonus_coins,coin_pool,require_invite,is_active,starts_at,ends_at')
    .eq('slug', slug)
    .maybeSingle()
  if (!data) return null

  const now = Date.now()
  const open =
    data.is_active &&
    (!data.starts_at || new Date(data.starts_at).getTime() <= now) &&
    (!data.ends_at   || new Date(data.ends_at).getTime()   >= now)

  return {
    slug:            data.slug,
    name:            data.name,
    partner_type:    data.partner_type,
    logo_url:        data.logo_url,
    brand_color:     data.brand_color || '#E09818',
    headline:        data.headline,
    welcome_message: data.welcome_message,
    bonus_coins:     data.bonus_coins,
    require_invite:  data.require_invite,
    bonus_available: data.bonus_coins > 0 && data.coin_pool >= data.bonus_coins,
    open,
  }
}

export interface ClaimResult {
  ok:            boolean
  already?:      boolean
  reason?:       'not_found' | 'closed' | 'invite_required' | 'domain_not_allowed' | 'error'
  partner_name?: string
  bonus?:        number
}

/** Idempotent. Never throws — signup must never break because of a partner problem. */
export async function claimPartner(userId: string, slug: string, code?: string | null): Promise<ClaimResult> {
  const clean = cleanSlug(slug)
  if (!clean) return { ok: false, reason: 'not_found' }
  try {
    const admin = createAdminClient()
    const { data, error } = await (admin as any).rpc('claim_partner_membership', {
      p_user_id: userId,
      p_slug:    clean,
      p_code:    code ? String(code).trim().slice(0, 32) : null,
    })
    if (error) {
      console.error('[partners] claim failed:', error.message)
      return { ok: false, reason: 'error' }
    }
    return data as ClaimResult
  } catch (e) {
    console.error('[partners] claim threw:', e)
    return { ok: false, reason: 'error' }
  }
}

// ─────────────────────────────────────────────────────────────
// Invite codes — no 0/O/1/I so they survive being read out over the phone
// ─────────────────────────────────────────────────────────────
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function makeInviteCode(len = 8): string {
  const bytes = new Uint8Array(len)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, b => CODE_CHARS[b % CODE_CHARS.length]).join('')
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/**
 * Accepts a pasted list or CSV. One person per line:
 *   email
 *   email, name
 *   name, email        (either order — we find the @)
 * Header rows, blank lines and duplicates are ignored.
 */
export function parseInviteList(raw: string): { rows: { email: string; name: string | null }[]; skipped: string[] } {
  const rows: { email: string; name: string | null }[] = []
  const skipped: string[] = []
  const seen = new Set<string>()

  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim()
    if (!t) continue
    const cells = t.split(/[,;\t]/).map(c => c.trim().replace(/^"|"$/g, '')).filter(Boolean)
    const email = cells.find(c => c.includes('@'))?.toLowerCase()
    if (!email) {
      if (!/email/i.test(t)) skipped.push(t.slice(0, 60))   // silently allow a header row
      continue
    }
    if (!EMAIL_RE.test(email)) { skipped.push(t.slice(0, 60)); continue }
    if (seen.has(email)) continue
    seen.add(email)
    const name = cells.find(c => !c.includes('@')) || null
    rows.push({ email, name: name ? name.slice(0, 80) : null })
  }
  return { rows, skipped }
}

export function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.cerebreplus.com').replace(/\/$/, '')
}

export function partnerJoinLink(slug: string, code?: string): string {
  return `${appUrl()}/p/${slug}${code ? `?invite=${code}` : ''}`
}
