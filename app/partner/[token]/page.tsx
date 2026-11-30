// /app/partner/[token]/page.tsx
// Read-only results page for a partner (e.g. a bank's SME team).
// Shows ONLY aggregate numbers. No names, emails or generated content, ever.

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase/admin'
import { getTool } from '@/lib/tools/registry'
import { cleanBrandColor, partnerJoinLink } from '@/lib/partners'
import { PrintButton } from './PrintButton'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Programme results', robots: { index: false, follow: false } }

const W = '#EBF2FC', DIM = 'rgba(205,217,236,0.7)', MUTED = 'rgba(205,217,236,0.45)', LINE = 'rgba(255,255,255,0.1)'

function pct(a: number, b: number) { return b > 0 ? Math.round((a / b) * 100) : 0 }

export default async function PartnerReportPage({ params }: { params: { token: string } }) {
  if (!/^[a-f0-9]{32}$/.test(params.token)) notFound()

  const admin = createAdminClient() as any
  const { data: partner } = await admin.from('partners')
    .select('id,slug,name,logo_url,brand_color,bonus_coins,coin_pool,coin_pool_total,is_active,created_at')
    .eq('report_token', params.token).maybeSingle()
  if (!partner) notFound()

  const [{ data: report }, { count: invited }, { count: claimed }] = await Promise.all([
    admin.rpc('partner_report', { p_partner_id: partner.id }),
    admin.from('partner_invites').select('*', { count: 'exact', head: true }).eq('partner_id', partner.id),
    admin.from('partner_invites').select('*', { count: 'exact', head: true }).eq('partner_id', partner.id).eq('status', 'claimed'),
  ])
  const r = report ?? { members: 0, joined_7d: 0, onboarded: 0, activated: 0, active_30d: 0, generations: 0, coins_used: 0, bonus_coins_given: 0, top_tools: [], weekly_joins: [] }
  const accent = cleanBrandColor(partner.brand_color)
  const poolUsedPct = partner.coin_pool_total > 0 ? pct(partner.coin_pool_total - partner.coin_pool, partner.coin_pool_total) : 0
  const maxJoins = Math.max(1, ...(r.weekly_joins as any[]).map(w => w.joins))
  const asOf = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

  const stats = [
    { label: 'Members joined',        value: r.members,                         note: `${r.joined_7d} in the last 7 days` },
    { label: 'Set up their business', value: `${pct(r.onboarded, r.members)}%`, note: `${r.onboarded} of ${r.members}` },
    { label: 'Used a tool at least once', value: `${pct(r.activated, r.members)}%`, note: `${r.activated} of ${r.members}` },
    { label: 'Active in last 30 days',value: r.active_30d,                      note: 'members who created something' },
    { label: 'Pieces created',        value: r.generations,                     note: 'posts, messages, ads, plans' },
  ]

  return (
    <main style={{ minHeight: '100dvh', background: '#080F1F', color: W, padding: '20px 16px 60px' }}>
      <style>{`@media print{ .no-print{display:none!important} main{background:#fff!important;color:#111!important} .card{border-color:#ddd!important;background:#fff!important} .muted{color:#555!important} }`}</style>
      <div style={{ maxWidth: 820, margin: '0 auto' }}>

        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 26 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {partner.logo_url
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={partner.logo_url} alt="" style={{ height: 36, maxWidth: 120, objectFit: 'contain' }} />
              : null}
            <div>
              <h1 style={{ margin: 0, fontFamily: 'Georgia,serif', fontSize: 'clamp(1.3rem,5vw,1.7rem)' }}>{partner.name} × Cerebre Plus</h1>
              <p className="muted" style={{ margin: '2px 0 0', fontSize: 13.5, color: MUTED }}>Programme results · as of {asOf}</p>
            </div>
          </div>
          <PrintButton />
        </header>

        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12, marginBottom: 24 }}>
          {stats.map(s => (
            <div key={s.label} className="card" style={{ padding: 16, borderRadius: 14, border: `1px solid ${LINE}`, background: 'rgba(255,255,255,0.04)' }}>
              <div className="muted" style={{ fontSize: 13, color: DIM, marginBottom: 6 }}>{s.label}</div>
              <div style={{ fontSize: 32, fontWeight: 900, color: accent, lineHeight: 1.1 }}>{s.value}</div>
              <div className="muted" style={{ fontSize: 12.5, color: MUTED, marginTop: 4 }}>{s.note}</div>
            </div>
          ))}
        </section>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 16 }}>
          <section className="card" style={{ padding: 18, borderRadius: 14, border: `1px solid ${LINE}`, background: 'rgba(255,255,255,0.04)' }}>
            <h2 style={h2}>New members each week</h2>
            {(r.weekly_joins as any[]).length === 0
              ? <p className="muted" style={{ color: MUTED, fontSize: 14 }}>No members yet. Share your join link to get started.</p>
              : (r.weekly_joins as any[]).map(w => (
                <div key={w.week} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, fontSize: 13.5 }}>
                  <span className="muted" style={{ width: 78, color: MUTED }}>{new Date(w.week).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
                  <div style={{ flex: 1, height: 14, borderRadius: 7, background: 'rgba(255,255,255,0.07)', overflow: 'hidden' }}>
                    <div style={{ width: `${(w.joins / maxJoins) * 100}%`, height: '100%', background: accent }} />
                  </div>
                  <strong style={{ width: 28, textAlign: 'right' }}>{w.joins}</strong>
                </div>
              ))}
          </section>

          <section className="card" style={{ padding: 18, borderRadius: 14, border: `1px solid ${LINE}`, background: 'rgba(255,255,255,0.04)' }}>
            <h2 style={h2}>What members use most</h2>
            {(r.top_tools as any[]).length === 0
              ? <p className="muted" style={{ color: MUTED, fontSize: 14 }}>Nothing yet. This fills in as members start creating.</p>
              : (r.top_tools as any[]).map((t, i) => (
                <div key={t.tool_id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderTop: i ? `1px solid ${LINE}` : 'none', fontSize: 14.5 }}>
                  <span>{getTool(t.tool_id)?.name ?? t.tool_id}</span>
                  <strong>{t.runs}×</strong>
                </div>
              ))}
          </section>

          <section className="card" style={{ padding: 18, borderRadius: 14, border: `1px solid ${LINE}`, background: 'rgba(255,255,255,0.04)' }}>
            <h2 style={h2}>Invitations</h2>
            <p style={{ margin: '0 0 6px', fontSize: 14.5 }}><strong>{invited ?? 0}</strong> sent · <strong>{claimed ?? 0}</strong> accepted{(invited ?? 0) > 0 ? ` (${pct(claimed ?? 0, invited ?? 0)}%)` : ''}</p>
            <p className="muted" style={{ margin: 0, fontSize: 13.5, color: MUTED, wordBreak: 'break-all' }}>Open link: {partnerJoinLink(partner.slug)}</p>
          </section>

          {partner.coin_pool_total > 0 && (
            <section className="card" style={{ padding: 18, borderRadius: 14, border: `1px solid ${LINE}`, background: 'rgba(255,255,255,0.04)' }}>
              <h2 style={h2}>Sponsored coins</h2>
              <p style={{ margin: '0 0 8px', fontSize: 14.5 }}><strong>{partner.coin_pool_total - partner.coin_pool}</strong> of {partner.coin_pool_total} coins given to members</p>
              <div style={{ height: 12, borderRadius: 6, background: 'rgba(255,255,255,0.07)', overflow: 'hidden' }}>
                <div style={{ width: `${poolUsedPct}%`, height: '100%', background: accent }} />
              </div>
              <p className="muted" style={{ margin: '8px 0 0', fontSize: 13, color: MUTED }}>{partner.coin_pool} coins left · {partner.bonus_coins} per new member</p>
            </section>
          )}
        </div>

        <p className="muted" style={{ marginTop: 28, fontSize: 12.5, color: MUTED, lineHeight: 1.6 }}>
          This page shows totals only. Member names, contact details and the content they create are never shared with partners.
        </p>
      </div>
    </main>
  )
}

const h2: React.CSSProperties = { margin: '0 0 12px', fontSize: 15, fontWeight: 800 }
