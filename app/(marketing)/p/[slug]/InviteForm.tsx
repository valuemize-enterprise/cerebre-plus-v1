'use client'
// Invite-code entry for invite-only partner programmes.
import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function InviteForm({ slug, accent }: { slug: string; accent: string }) {
  const router = useRouter()
  const [code, setCode] = useState('')
  const [err, setErr]   = useState('')

  const go = (e: React.FormEvent) => {
    e.preventDefault()
    const c = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (c.length < 6) { setErr('Your invite code has 8 letters and numbers. Please check and try again.'); return }
    router.push(`/signup?partner=${encodeURIComponent(slug)}&invite=${encodeURIComponent(c)}`)
  }

  return (
    <form onSubmit={go} style={{ display: 'grid', gap: 10, maxWidth: 380, margin: '0 auto' }}>
      <label htmlFor="invite" style={{ fontSize: 14, fontWeight: 700, color: '#EBF2FC', textAlign: 'left' }}>
        Your invite code
      </label>
      <input
        id="invite" value={code} onChange={e => { setCode(e.target.value); setErr('') }}
        placeholder="e.g. K7M2QX9A" autoCapitalize="characters" autoComplete="off" inputMode="text"
        style={{
          padding: '15px 16px', fontSize: 18, letterSpacing: 3, textAlign: 'center', fontWeight: 800,
          borderRadius: 12, background: 'rgba(255,255,255,0.07)', color: '#EBF2FC',
          border: `1.5px solid ${err ? '#EF4444' : 'rgba(255,255,255,0.14)'}`, outline: 'none',
        }}
      />
      {err && <p style={{ margin: 0, fontSize: 13, color: '#FCA5A5', textAlign: 'left' }}>{err}</p>}
      <button type="submit" style={{
        padding: '16px', borderRadius: 12, border: 'none', cursor: 'pointer', fontSize: 16, fontWeight: 800,
        background: accent, color: '#071528', minHeight: 52,
      }}>
        Continue
      </button>
      <p style={{ margin: 0, fontSize: 12.5, color: 'rgba(205,217,236,0.5)' }}>
        Can't find your code? Ask the person who invited you to resend it.
      </p>
    </form>
  )
}
