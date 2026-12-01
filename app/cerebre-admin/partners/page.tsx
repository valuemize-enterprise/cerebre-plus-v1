'use client'
// /app/cerebre-admin/partners/page.tsx
// Create partners (banks, associations, SME networks), invite their people in bulk,
// top up sponsored coins, and share the results link.

import React, { useCallback, useEffect, useState } from 'react'
import { Building2, Copy, Check, Plus, RefreshCw, Send, Download } from 'lucide-react'

const GOLD = '#E09818', TEAL = '#12D4B4', GREEN = '#22C55E', CORAL = '#E84830'
const W = '#EBF2FC', DIM = 'rgba(205,217,236,0.65)', MUTED = 'rgba(205,217,236,0.38)', B = 'rgba(255,255,255,0.08)'

const TYPES = [
  ['bank', 'Bank'], ['fintech', 'Fintech'], ['association', 'Trade association'], ['cooperative', 'Cooperative'],
  ['ngo', 'NGO / programme'], ['corporate', 'Corporate'], ['media', 'Media'], ['other', 'Other'],
] as const

const input: React.CSSProperties = {
  width: '100%', padding: '11px 12px', fontSize: 15, borderRadius: 10, boxSizing: 'border-box',
  background: 'rgba(255,255,255,0.06)', border: `1px solid ${B}`, color: W, fontFamily: 'inherit', outline: 'none',
}
const btn = (bg = GOLD, fg = '#071528'): React.CSSProperties => ({
  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '10px 14px', borderRadius: 10, border: 'none',
  background: bg, color: fg, fontWeight: 800, fontSize: 14, cursor: 'pointer', minHeight: 40,
})

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30)
}

function CopyBtn({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      onClick={() => { navigator.clipboard?.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500) }}
      style={{ ...btn('rgba(255,255,255,0.07)', W), fontWeight: 700, fontSize: 13, minHeight: 36 }}
    >
      {done ? <Check size={14} color={GREEN} /> : <Copy size={14} />} {done ? 'Copied' : label}
    </button>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label style={{ display: 'block' }}>
      <span style={{ display: 'block', fontSize: 13, fontWeight: 700, color: DIM, marginBottom: 5 }}>{label}</span>
      {children}
      {hint && <span style={{ display: 'block', fontSize: 12, color: MUTED, marginTop: 4 }}>{hint}</span>}
    </label>
  )
}

function NewPartnerForm({ onCreated }: { onCreated: () => void }) {
  const [f, setF] = useState<any>({
    name: '', slug: '', partner_type: 'bank', logo_url: '', brand_color: '#E09818', headline: '', welcome_message: '',
    bonus_coins: 30, coin_pool: 3000, require_invite: false, allowed_domains: '',
  })
  const [slugTouched, setSlugTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('')
    const r = await fetch('/api/admin/partners', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) })
    const d = await r.json()
    setBusy(false)
    if (!r.ok) { setErr(d.error || 'Could not create partner'); return }
    onCreated()
  }

  return (
    <form onSubmit={submit} style={{ display: 'grid', gap: 14, padding: 18, borderRadius: 14, border: `1px solid ${B}`, background: 'rgba(255,255,255,0.03)', marginBottom: 24 }}>
      <h3 style={{ margin: 0, fontSize: 16, color: W }}>New partner</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 14 }}>
        <Field label="Partner name">
          <input style={input} value={f.name} required placeholder="e.g. Sterling SME Network"
            onChange={e => { set('name', e.target.value); if (!slugTouched) set('slug', slugify(e.target.value)) }} />
        </Field>
        <Field label="Link name" hint={`cerebreplus.com/p/${f.slug || 'name'}`}>
          <input style={input} value={f.slug} required onChange={e => { setSlugTouched(true); set('slug', slugify(e.target.value)) }} />
        </Field>
        <Field label="Type">
          <select style={input} value={f.partner_type} onChange={e => set('partner_type', e.target.value)}>
            {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
        <Field label="Brand colour">
          <input type="color" value={f.brand_color} onChange={e => set('brand_color', e.target.value)} style={{ ...input, padding: 4, height: 44 }} />
        </Field>
      </div>
      <Field label="Logo link (https image)" hint="Optional. A transparent PNG or SVG on a public https link.">
        <input style={input} value={f.logo_url} placeholder="https://…/logo.png" onChange={e => set('logo_url', e.target.value)} />
      </Field>
      <Field label="Headline (optional)"><input style={input} value={f.headline} maxLength={120} placeholder="Sterling SME members: get your marketing done in minutes" onChange={e => set('headline', e.target.value)} /></Field>
      <Field label="Welcome note (optional)"><textarea style={{ ...input, minHeight: 70 }} value={f.welcome_message} maxLength={300} onChange={e => set('welcome_message', e.target.value)} /></Field>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 14 }}>
        <Field label="Bonus coins per member" hint="On top of the 70 free coins. 0 for none.">
          <input style={input} type="number" min={0} max={1000} value={f.bonus_coins} onChange={e => set('bonus_coins', e.target.value)} />
        </Field>
        <Field label="Sponsored coin pool" hint="Total coins the partner has paid for. Members still join when it runs out.">
          <input style={input} type="number" min={0} value={f.coin_pool} onChange={e => set('coin_pool', e.target.value)} />
        </Field>
      </div>
      <Field label="Only these email domains (optional)" hint="Separate with commas, e.g. sterling.ng. Leave empty to let anyone with the link join.">
        <input style={input} value={f.allowed_domains} placeholder="sterling.ng, sterlingbank.com" onChange={e => set('allowed_domains', e.target.value)} />
      </Field>
      <label style={{ display: 'flex', gap: 10, alignItems: 'center', color: DIM, fontSize: 14 }}>
        <input type="checkbox" checked={f.require_invite} onChange={e => set('require_invite', e.target.checked)} style={{ width: 20, height: 20 }} />
        Invite-only (people need a personal code)
      </label>
      {err && <p role="alert" style={{ margin: 0, color: '#FCA5A5', fontSize: 14 }}>{err}</p>}
      <div><button disabled={busy} style={btn()}>{busy ? 'Creating…' : 'Create partner'}</button></div>
    </form>
  )
}

function InvitePanel({ p, onDone }: { p: any; onDone: () => void }) {
  const [list, setList] = useState('')
  const [send, setSend] = useState(true)
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState<any>(null)
  const [err, setErr] = useState('')
  const [pool, setPool] = useState('')

  const submit = async () => {
    setBusy(true); setErr(''); setRes(null)
    const r = await fetch(`/api/admin/partners/${p.id}/invites`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ list, send_emails: send }),
    })
    const d = await r.json(); setBusy(false)
    if (!r.ok) { setErr(d.error || 'Something went wrong'); return }
    setRes(d); setList(''); onDone()
  }

  const downloadCsv = (rows: any[]) => {
    const csv = ['email,name,code,link', ...rows.map(r => [r.email, r.name ?? '', r.code, r.link].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    a.download = `${p.slug}-invites.csv`; a.click()
  }

  const exportAll = async () => {
    const r = await fetch(`/api/admin/partners/${p.id}/invites`); const d = await r.json()
    if (r.ok) downloadCsv(d.invites)
  }

  const addPool = async () => {
    const n = parseInt(pool, 10); if (!n) return
    await fetch(`/api/admin/partners?id=${p.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ add_pool: n }) })
    setPool(''); onDone()
  }

  return (
    <div style={{ marginTop: 14, paddingTop: 14, borderTop: `1px solid ${B}`, display: 'grid', gap: 12 }}>
      <Field label="Invite people" hint="Paste one email per line, or straight from a spreadsheet (email, name). Up to 500 at a time.">
        <textarea style={{ ...input, minHeight: 110 }} value={list} onChange={e => setList(e.target.value)} placeholder={'ada@example.com, Ada Obi\nchike@example.com'} />
      </Field>
      <label style={{ display: 'flex', gap: 10, alignItems: 'center', color: DIM, fontSize: 14 }}>
        <input type="checkbox" checked={send} onChange={e => setSend(e.target.checked)} style={{ width: 20, height: 20 }} />
        Email each person their link now
      </label>
      {err && <p role="alert" style={{ margin: 0, color: '#FCA5A5', fontSize: 14 }}>{err}</p>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button disabled={busy || !list.trim()} onClick={submit} style={btn(TEAL)}><Send size={14} /> {busy ? 'Working…' : 'Create invites'}</button>
        <button onClick={exportAll} style={btn('rgba(255,255,255,0.07)', W)}><Download size={14} /> Download all codes (CSV)</button>
      </div>
      {res && (
        <div style={{ padding: 12, borderRadius: 10, background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.25)', fontSize: 14, color: W, lineHeight: 1.6 }}>
          <strong>{res.created}</strong> invites created
          {res.already_invited > 0 && <> · {res.already_invited} already invited</>}
          {res.emailed > 0 && <> · {res.emailed} emailed</>}
          {res.email_failed > 0 && <span style={{ color: '#FCA5A5' }}> · {res.email_failed} emails failed (their codes still work)</span>}
          {res.skipped?.length > 0 && <div style={{ color: DIM }}>Skipped {res.skipped.length} lines that were not valid emails.</div>}
          {res.invites?.length > 0 && <div style={{ marginTop: 8 }}><button onClick={() => downloadCsv(res.invites)} style={btn('rgba(255,255,255,0.1)', W)}><Download size={14} /> Download these links</button></div>}
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 160px' }}><Field label="Add coins to the sponsored pool"><input style={input} type="number" min={1} value={pool} onChange={e => setPool(e.target.value)} placeholder="e.g. 1000" /></Field></div>
        <button onClick={addPool} disabled={!pool} style={btn('rgba(255,255,255,0.07)', W)}><Plus size={14} /> Add</button>
      </div>
    </div>
  )
}

export default function AdminPartnersPage() {
  const [partners, setPartners] = useState<any[] | null>(null)
  const [showNew, setShowNew] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const [err, setErr] = useState('')

  const load = useCallback(() => {
    fetch('/api/admin/partners').then(async r => {
      const d = await r.json()
      if (!r.ok) { setErr(d.error || 'Could not load partners'); setPartners([]); return }
      setPartners(d.partners)
    }).catch(() => { setErr('Could not load partners'); setPartners([]) })
  }, [])
  useEffect(() => { load() }, [load])

  const toggle = async (p: any) => {
    await fetch(`/api/admin/partners?id=${p.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_active: !p.is_active }) })
    load()
  }

  return (
    <div style={{ padding: 'clamp(16px,4vw,32px)', maxWidth: 900 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontFamily: 'Georgia,serif', fontSize: 24, color: W, display: 'flex', alignItems: 'center', gap: 10 }}><Building2 size={22} color={GOLD} /> Partners</h1>
          <p style={{ margin: '4px 0 0', color: MUTED, fontSize: 14 }}>Banks, associations and SME networks. One link brings their whole network in.</p>
        </div>
        <button onClick={() => setShowNew(v => !v)} style={btn()}><Plus size={15} /> {showNew ? 'Close' : 'New partner'}</button>
      </div>

      {showNew && <NewPartnerForm onCreated={() => { setShowNew(false); load() }} />}
      {err && <p role="alert" style={{ color: '#FCA5A5' }}>{err}</p>}

      {partners === null && <div style={{ padding: 40, textAlign: 'center' }}><RefreshCw size={22} color={MUTED} /></div>}
      {partners?.length === 0 && !err && <p style={{ color: DIM }}>No partners yet. Create the first one above.</p>}

      <div style={{ display: 'grid', gap: 14 }}>
        {partners?.map(p => (
          <div key={p.id} style={{ padding: 18, borderRadius: 14, border: `1px solid ${B}`, background: 'rgba(255,255,255,0.03)', opacity: p.is_active ? 1 : 0.6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 17, color: W }}>{p.name} <span style={{ fontWeight: 600, fontSize: 12, color: MUTED }}>· {p.partner_type}</span></div>
                <div style={{ fontSize: 13, color: MUTED, marginTop: 2 }}>/p/{p.slug}{p.require_invite ? ' · invite-only' : ''}{p.allowed_domains?.length ? ` · ${p.allowed_domains.join(', ')}` : ''}</div>
              </div>
              <button onClick={() => toggle(p)} style={btn(p.is_active ? 'rgba(232,72,48,0.15)' : 'rgba(34,197,94,0.15)', p.is_active ? CORAL : GREEN)}>
                {p.is_active ? 'Switch off' : 'Switch on'}
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(110px,1fr))', gap: 10, margin: '14px 0' }}>
              {[
                ['Members', p.members], ['Invites waiting', p.invites_pending], ['Invites used', p.invites_claimed],
                ['Pool left', `${p.coin_pool}/${p.coin_pool_total}`],
              ].map(([l, v]) => (
                <div key={String(l)} style={{ padding: 10, borderRadius: 10, background: 'rgba(255,255,255,0.04)' }}>
                  <div style={{ fontSize: 12, color: MUTED }}>{l}</div>
                  <div style={{ fontSize: 20, fontWeight: 900, color: W }}>{v}</div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <CopyBtn text={p.join_link} label="Copy join link" />
              <CopyBtn text={p.report_link} label="Copy results link (for partner)" />
              <button onClick={() => setOpen(open === p.id ? null : p.id)} style={{ ...btn('rgba(255,255,255,0.07)', W), fontWeight: 700, fontSize: 13, minHeight: 36 }}>
                {open === p.id ? 'Hide invites' : 'Invite people / add coins'}
              </button>
            </div>
            {open === p.id && <InvitePanel p={p} onDone={load} />}
          </div>
        ))}
      </div>
    </div>
  )
}
