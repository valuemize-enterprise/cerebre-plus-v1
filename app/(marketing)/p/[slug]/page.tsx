// /app/(marketing)/p/[slug]/page.tsx
// Co-branded join page for partner networks:  cerebreplus.com/p/<slug>
// Mobile-first, plain language. Works for open links and invite-only programmes.

import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPublicPartner, cleanBrandColor } from '@/lib/partners'
import { InviteForm } from './InviteForm'

export const dynamic = 'force-dynamic'

const NAVY = '#060C1A', NAVY2 = '#0B1F3A', W = '#EBF2FC'
const DIM = 'rgba(205,217,236,0.72)', MUTED = 'rgba(205,217,236,0.45)', LINE = 'rgba(255,255,255,0.09)'

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const p = await getPublicPartner(params.slug)
  return {
    title: p ? `${p.name} × Cerebre Plus` : 'Cerebre Plus',
    description: 'Marketing made simple for your business. Free to start, no card needed.',
    robots: { index: false, follow: false },   // partner programmes are not for search engines
  }
}

const STEPS = [
  { n: '1', t: 'Tell us about your business', d: 'Two minutes. Your name, what you sell and where you are.' },
  { n: '2', t: 'Choose what you need', d: 'A WhatsApp message, an Instagram post, an ad, a plan for the month.' },
  { n: '3', t: 'Copy it and send it', d: 'It is written for your business, ready to use. No editing needed.' },
]

const EXAMPLES = [
  { icon: '💬', t: 'WhatsApp messages', d: 'Broadcasts and follow-ups that bring customers back.' },
  { icon: '📸', t: 'Instagram posts', d: 'Captions and ideas, so you always know what to post.' },
  { icon: '📣', t: 'Ads that sell', d: 'Facebook and Instagram ads in your own words.' },
  { icon: '🗓️', t: 'A plan for the month', d: 'What to post and when, day by day.' },
]

export default async function PartnerLandingPage({
  params, searchParams,
}: {
  params: { slug: string }
  searchParams: { invite?: string }
}) {
  const partner = await getPublicPartner(params.slug)
  if (!partner) notFound()

  const accent  = cleanBrandColor(partner.brand_color)
  const invite  = (searchParams.invite ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16)
  const needsCode = partner.require_invite && !invite
  const signupHref =
    `/signup?partner=${encodeURIComponent(partner.slug)}` + (invite ? `&invite=${encodeURIComponent(invite)}` : '')

  const headline = partner.headline?.trim() || `${partner.name} members: get your marketing done in minutes`
  const totalBonus = 70 + (partner.bonus_available ? partner.bonus_coins : 0)

  return (
    <main style={{ minHeight: '100dvh', background: `linear-gradient(180deg, ${NAVY2} 0%, ${NAVY} 60%)`, color: W }}>
      <div style={{ maxWidth: 640, margin: '0 auto', padding: '20px 20px 64px' }}>

        {/* ── Co-brand bar ─────────────────────────────────── */}
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, padding: '10px 0 28px', flexWrap: 'wrap' }}>
          {partner.logo_url
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={partner.logo_url} alt={partner.name} style={{ height: 38, maxWidth: 150, objectFit: 'contain' }} />
            : <span style={{ fontWeight: 800, fontSize: 17 }}>{partner.name}</span>}
          <span aria-hidden style={{ color: MUTED, fontSize: 18 }}>×</span>
          <span style={{ fontFamily: 'Georgia,serif', fontWeight: 900, letterSpacing: 2, fontSize: 18 }}>
            CEREBRE<span style={{ color: '#F5B830' }}> PLUS</span>
          </span>
        </header>

        {!partner.open ? (
          /* ── Closed ─────────────────────────────────────── */
          <section style={{ textAlign: 'center', padding: '24px 0' }}>
            <h1 style={{ fontFamily: 'Georgia,serif', fontSize: 'clamp(1.6rem,6vw,2.1rem)', lineHeight: 1.2, margin: '0 0 12px' }}>
              This invitation has ended
            </h1>
            <p style={{ color: DIM, fontSize: 16, lineHeight: 1.6, margin: '0 auto 24px', maxWidth: 440 }}>
              The {partner.name} offer is no longer open. You can still join Cerebre Plus yourself and get 70 free coins.
            </p>
            <Link href="/signup" style={cta(accent)}>Start free</Link>
          </section>
        ) : (
          <>
            {/* ── Hero ───────────────────────────────────── */}
            <section style={{ textAlign: 'center' }}>
              <h1 style={{ fontFamily: 'Georgia,serif', fontSize: 'clamp(1.75rem,7vw,2.5rem)', lineHeight: 1.15, fontWeight: 900, margin: '0 0 14px' }}>
                {headline}
              </h1>
              <p style={{ color: DIM, fontSize: 'clamp(1rem,3.6vw,1.15rem)', lineHeight: 1.6, margin: '0 auto 22px', maxWidth: 500 }}>
                {partner.welcome_message?.trim() ||
                  'Tell us what your business does. We write your WhatsApp messages, Instagram posts and ads for you, in minutes.'}
              </p>

              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: 10, padding: '10px 18px', borderRadius: 999,
                background: `${accent}1F`, border: `1px solid ${accent}55`, fontSize: 15, fontWeight: 700, marginBottom: 22,
              }}>
                <span style={{ fontSize: 18 }}>🎁</span>
                <span>
                  {partner.bonus_available
                    ? <>{totalBonus} free coins to start <span style={{ color: MUTED, fontWeight: 600 }}>(70 from us + {partner.bonus_coins} from {partner.name})</span></>
                    : <>70 free coins to start</>}
                </span>
              </div>

              {needsCode ? (
                <div style={{ padding: '22px 18px', borderRadius: 16, background: 'rgba(255,255,255,0.04)', border: `1px solid ${LINE}` }}>
                  <p style={{ margin: '0 0 14px', fontSize: 15, color: DIM, lineHeight: 1.55 }}>
                    This is a private invitation for {partner.name} members. Enter the invite code you were sent.
                  </p>
                  <InviteForm slug={partner.slug} accent={accent} />
                </div>
              ) : (
                <>
                  <Link href={signupHref} style={cta(accent)}>Start free</Link>
                  <p style={{ margin: '12px 0 0', fontSize: 13.5, color: MUTED }}>
                    No card. No monthly fee. Takes about 2 minutes.
                  </p>
                </>
              )}
            </section>

            {/* ── 3 steps ────────────────────────────────── */}
            <section style={{ marginTop: 48 }}>
              <h2 style={h2}>How it works</h2>
              <div style={{ display: 'grid', gap: 12 }}>
                {STEPS.map(s => (
                  <div key={s.n} style={{ display: 'flex', gap: 14, padding: '16px', borderRadius: 14, background: 'rgba(255,255,255,0.04)', border: `1px solid ${LINE}` }}>
                    <div style={{ flex: '0 0 34px', height: 34, borderRadius: '50%', background: accent, color: '#071528', fontWeight: 900, display: 'grid', placeItems: 'center' }}>{s.n}</div>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 2 }}>{s.t}</div>
                      <div style={{ color: DIM, fontSize: 14.5, lineHeight: 1.5 }}>{s.d}</div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* ── What you can make ──────────────────────── */}
            <section style={{ marginTop: 44 }}>
              <h2 style={h2}>What you can make</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 12 }}>
                {EXAMPLES.map(e => (
                  <div key={e.t} style={{ padding: '16px', borderRadius: 14, background: 'rgba(255,255,255,0.04)', border: `1px solid ${LINE}` }}>
                    <div style={{ fontSize: 24, marginBottom: 6 }}>{e.icon}</div>
                    <div style={{ fontWeight: 800, fontSize: 15.5, marginBottom: 2 }}>{e.t}</div>
                    <div style={{ color: DIM, fontSize: 14, lineHeight: 1.5 }}>{e.d}</div>
                  </div>
                ))}
              </div>
            </section>

            {/* ── Privacy promise ────────────────────────── */}
            <section style={{ marginTop: 44, padding: '18px', borderRadius: 14, background: 'rgba(18,212,180,0.07)', border: '1px solid rgba(18,212,180,0.25)' }}>
              <div style={{ fontWeight: 800, marginBottom: 4 }}>🔒 Your business stays yours</div>
              <p style={{ margin: 0, color: DIM, fontSize: 14.5, lineHeight: 1.6 }}>
                {partner.name} can see how many members have joined and which tools are popular.
                They cannot see your name, your business details or anything you create.
              </p>
            </section>

            {!needsCode && (
              <div style={{ textAlign: 'center', marginTop: 36 }}>
                <Link href={signupHref} style={cta(accent)}>Start free</Link>
              </div>
            )}
          </>
        )}

        <footer style={{ textAlign: 'center', marginTop: 48, fontSize: 12.5, color: MUTED, lineHeight: 1.6 }}>
          Cerebre Plus is built in Lagos by Cerebre Media Africa.<br />
          Questions? Email <a href="mailto:hello@cerebreplus.com" style={{ color: DIM }}>hello@cerebreplus.com</a>
        </footer>
      </div>
    </main>
  )
}

const h2: React.CSSProperties = { fontFamily: 'Georgia,serif', fontSize: 'clamp(1.25rem,5vw,1.5rem)', margin: '0 0 16px', textAlign: 'center' }

function cta(accent: string): React.CSSProperties {
  return {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 54, width: '100%', maxWidth: 380,
    padding: '0 28px', borderRadius: 14, background: accent, color: '#071528', fontSize: 17, fontWeight: 900,
    textDecoration: 'none', boxSizing: 'border-box',
  }
}
