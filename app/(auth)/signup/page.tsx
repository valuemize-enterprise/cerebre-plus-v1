'use client'
// /app/(auth)/signup/page.tsx — OTP-based signup
// Plain-language, mobile-first. Supports partner links (?partner=slug&invite=CODE)
// and friend referrals (?ref=CODE).

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Eye, EyeOff, RefreshCw } from 'lucide-react'
import { createBrowserClient } from '@/lib/supabase/client'

const N = '#0B1F3A', GOLD = '#E09818', GL = '#F5B830', TEAL = '#12D4B4'
const W = '#EBF2FC', MUTED = 'rgba(205,217,236,0.55)', B = 'rgba(255,255,255,0.1)', RED = '#EF4444'

interface PartnerBanner {
  name: string; logo_url: string | null; brand_color: string
  bonus_coins: number; bonus_available: boolean; open: boolean; require_invite: boolean
}

function Input({
  id, label, type = 'text', value, onChange, placeholder, error, hint, autoComplete, inputMode, enterKeyHint,
}: {
  id: string; label: string; type?: string; value: string; onChange: (v: string) => void
  placeholder?: string; error?: string; hint?: string; autoComplete?: string
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode']
  enterKeyHint?: 'enter' | 'done' | 'go' | 'next' | 'previous' | 'search' | 'send'
}) {
  const [showPw, setShowPw] = useState(false)
  const isPw = type === 'password'
  return (
    <div style={{ marginBottom: 18 }}>
      <label htmlFor={id} style={{ display: 'block', fontSize: 14, fontWeight: 700, color: W, marginBottom: 7 }}>{label}</label>
      <div style={{ position: 'relative' }}>
        <input
          id={id} type={isPw && showPw ? 'text' : type} value={value} placeholder={placeholder}
          onChange={e => onChange(e.target.value)} autoComplete={autoComplete} inputMode={inputMode}
          enterKeyHint={enterKeyHint} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined}
          autoCapitalize={type === 'email' ? 'none' : undefined} autoCorrect="off" spellCheck={false}
          style={{
            width: '100%', minHeight: 52, padding: isPw ? '12px 52px 12px 16px' : '12px 16px',
            background: 'rgba(255,255,255,0.07)', border: `1.5px solid ${error ? RED : B}`, borderRadius: 12,
            color: W, fontFamily: 'inherit', fontSize: 16, outline: 'none', boxSizing: 'border-box',
          }}
        />
        {isPw && (
          <button type="button" onClick={() => setShowPw(v => !v)} aria-label={showPw ? 'Hide password' : 'Show password'}
            style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: MUTED, width: 44, height: 44, display: 'grid', placeItems: 'center' }}>
            {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
      {error && <p id={`${id}-err`} role="alert" style={{ margin: '6px 0 0', fontSize: 13.5, color: '#FCA5A5' }}>{error}</p>}
      {hint && !error && <p style={{ margin: '6px 0 0', fontSize: 13, color: MUTED }}>{hint}</p>}
    </div>
  )
}

export default function SignupPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = createBrowserClient()

  const refCode     = searchParams.get('ref')
  const partnerSlug = (searchParams.get('partner') ?? '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 41)
  const inviteCode  = (searchParams.get('invite') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [bizName, setBizName] = useState('')
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [apiError, setApiError] = useState('')
  const [partner, setPartner] = useState<PartnerBanner | null>(null)
  const [existingAccount, setExistingAccount] = useState(false)

  // Remember where this person came from, even if they leave and come back.
  useEffect(() => {
    try {
      if (partnerSlug) sessionStorage.setItem('signup_partner', partnerSlug)
      if (inviteCode)  sessionStorage.setItem('signup_invite', inviteCode)
    } catch { /* private mode — URL params still work */ }
  }, [partnerSlug, inviteCode])

  useEffect(() => {
    if (!partnerSlug) return
    fetch(`/api/partners/public?slug=${encodeURIComponent(partnerSlug)}`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => d?.partner && setPartner(d.partner))
      .catch(() => {})
  }, [partnerSlug])

  const validate = () => {
    const e: Record<string, string> = {}
    if (!name.trim()) e.name = 'Please enter your name.'
    if (!bizName.trim()) e.bizName = "What's your business called?"
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) e.email = "That email doesn't look right. Please check it."
    if (password.length < 8) e.password = 'Your password needs at least 8 characters.'
    return e
  }

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    const validation = validate()
    if (Object.keys(validation).length) { setErrors(validation); return }
    setErrors({}); setApiError(''); setExistingAccount(false); setLoading(true)
    try {
      const cleanEmail = email.toLowerCase().trim()
      const metadata: Record<string, string> = { full_name: name.trim(), business_name: bizName.trim() }
      if (refCode) { metadata.referral_code = refCode; sessionStorage.setItem('signup_ref', refCode) }
      if (partnerSlug) metadata.partner = partnerSlug

      const { error: signupErr } = await supabase.auth.signUp({
        email: cleanEmail, password, options: { data: metadata },
      })
      if (signupErr) {
        if (/already|registered/i.test(signupErr.message)) { setExistingAccount(true); return }
        throw new Error(signupErr.message)
      }
      sessionStorage.setItem('signup_name', name.trim())
      sessionStorage.setItem('signup_email', cleanEmail)
      sessionStorage.setItem('signup_bizname', bizName.trim())

      const otpRes = await fetch('/api/auth/send-otp', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, name: name.trim() }),
      })
      const otpData = await otpRes.json()
      if (!otpRes.ok) throw new Error(otpData.error || "We couldn't send your code. Please try again.")

      const verifyParams = new URLSearchParams({ email: cleanEmail })
      if (refCode) verifyParams.set('ref', refCode)
      if (partnerSlug) verifyParams.set('partner', partnerSlug)
      if (inviteCode) verifyParams.set('invite', inviteCode)
      router.push(`/verify?${verifyParams.toString()}`)
    } catch (err: any) {
      const msg: string = err.message || 'Something went wrong. Please try again.'
      if (/password/i.test(msg)) setErrors(p => ({ ...p, password: msg }))
      else if (/email/i.test(msg)) setErrors(p => ({ ...p, email: msg }))
      else setApiError(msg)
    } finally { setLoading(false) }
  }

  const accent = partner?.brand_color && /^#[0-9a-fA-F]{6}$/.test(partner.brand_color) ? partner.brand_color : GOLD
  const totalCoins = 70 + (partner?.bonus_available ? partner.bonus_coins : 0)

  return (
    <div style={{ minHeight: '100dvh', background: '#080F1F', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px' }}>
      <div style={{ width: '100%', maxWidth: 460 }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <span style={{ fontFamily: "'Georgia',serif", fontSize: 22, fontWeight: 900, color: W, letterSpacing: 2 }}>CEREBRE</span>
          <span style={{ fontFamily: "'Georgia',serif", fontSize: 22, fontWeight: 900, color: GL, letterSpacing: 2 }}> PLUS</span>
        </div>

        {partner?.open && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', marginBottom: 14, borderRadius: 14, background: `${accent}1A`, border: `1px solid ${accent}50` }}>
            {partner.logo_url
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={partner.logo_url} alt="" style={{ height: 30, maxWidth: 90, objectFit: 'contain' }} />
              : <span style={{ fontSize: 22 }}>🤝</span>}
            <p style={{ margin: 0, fontSize: 14, color: W, lineHeight: 1.45 }}>
              You're joining through <strong>{partner.name}</strong>.{' '}
              {partner.bonus_available ? <>You get <strong>{totalCoins} free coins</strong>.</> : <>You get <strong>70 free coins</strong>.</>}
            </p>
          </div>
        )}

        <div style={{ background: N, border: `1px solid ${B}`, borderRadius: 18, padding: 'clamp(22px,6vw,32px) clamp(18px,5vw,28px)' }}>
          <h1 style={{ fontFamily: "'Georgia',serif", fontSize: 24, fontWeight: 900, color: W, margin: '0 0 6px' }}>Create your free account</h1>
          <p style={{ fontSize: 15, color: MUTED, margin: '0 0 22px', lineHeight: 1.5 }}>
            We'll email you a 6-digit code to confirm it's you. No link to wait for.
          </p>

          {apiError && (
            <div role="alert" style={{ padding: '12px 14px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 10, marginBottom: 16, fontSize: 14, color: '#FCA5A5' }}>{apiError}</div>
          )}
          {existingAccount && (
            <div role="alert" style={{ padding: '12px 14px', background: 'rgba(245,184,48,0.1)', border: '1px solid rgba(245,184,48,0.3)', borderRadius: 10, marginBottom: 16, fontSize: 14, color: W, lineHeight: 1.5 }}>
              This email already has an account.{' '}
              <Link href="/login" style={{ color: TEAL, fontWeight: 800 }}>Sign in instead</Link>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <Input id="name" label="Your name" value={name} onChange={setName} placeholder="Amara Okonkwo" autoComplete="name" enterKeyHint="next" error={errors.name} />
            <Input id="biz" label="Business name" value={bizName} onChange={setBizName} placeholder="Amara's Fashion House" autoComplete="organization" enterKeyHint="next" error={errors.bizName} />
            <Input id="email" label="Email" type="email" value={email} onChange={setEmail} placeholder="you@example.com" autoComplete="email" inputMode="email" enterKeyHint="next" error={errors.email} />
            <Input id="pw" label="Choose a password" type="password" value={password} onChange={setPassword} placeholder="At least 8 characters" autoComplete="new-password" enterKeyHint="go" error={errors.password} hint="You'll use this to log in next time." />

            <button type="submit" disabled={loading} style={{
              width: '100%', marginTop: 6, minHeight: 56, borderRadius: 14, fontFamily: 'inherit', fontWeight: 900, fontSize: 17,
              background: loading ? 'rgba(255,255,255,0.07)' : `linear-gradient(135deg,${accent},${GL})`,
              border: 'none', color: loading ? MUTED : '#071528', cursor: loading ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            }}>
              {loading ? <><RefreshCw size={16} style={{ animation: 'spin 1s linear infinite' }} />One moment…</> : 'Continue'}
            </button>
            <p style={{ textAlign: 'center', fontSize: 13.5, color: MUTED, margin: '12px 0 0' }}>
              Free to start · No card needed
            </p>
          </form>

          <p style={{ textAlign: 'center', fontSize: 14.5, color: MUTED, marginTop: 20 }}>
            Already have an account?{' '}<Link href="/login" style={{ color: TEAL, fontWeight: 800, textDecoration: 'none' }}>Sign in</Link>
          </p>
        </div>
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}
