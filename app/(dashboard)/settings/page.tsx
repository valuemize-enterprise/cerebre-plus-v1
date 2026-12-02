'use client'
// /app/(dashboard)/settings/page.tsx
// Notification choices + the account (sign out, delete).
// Choices are stored in profiles.notification_preferences (JSONB) through
// /api/notifications/preferences.
//
// Safety rules this page follows:
//   • Toggles stay locked until the saved choices have loaded. Otherwise a tap
//     could save the defaults over what the person had actually chosen.
//   • A tap saves half a second later. If the save fails, the switch goes back
//     to its last saved position and we say so, so the screen never claims
//     something that isn't true.
//   • Leaving the page with a save waiting sends it first.

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, Mail, MessageCircle, Trophy, TrendingUp, Users, LogOut, Trash2, Shield, Zap, Loader2 } from 'lucide-react'
import { createBrowserClient } from '@/lib/supabase/client'
import { useUser }  from '@/lib/hooks/useUser'
import { useToast } from '@/components/ui/ModalToastSelect'
import { supportHref } from '@/lib/support'

const CORAL = '#E84830'

// ── Default preferences ───────────────────────────────────────
const DEFAULT_PREFS = {
  weekly_pulse_email:      true,
  weekly_pulse_whatsapp:   false,
  low_coins_warning:       true,
  milestone_notifications: true,
  referral_updates:        true,
  sme_club_updates:        true,
  marketing_emails:        true,
}

type Prefs = typeof DEFAULT_PREFS
type LoadState = 'loading' | 'ready' | 'failed'

const GROUPS: Array<{
  group: string
  icon:  React.ReactNode
  items: Array<{ key: keyof Prefs; icon: React.ReactNode; title: string; desc: string }>
}> = [
  {
    group: 'Reports',
    icon: <TrendingUp className="h-4 w-4" />,
    items: [
      { key: 'weekly_pulse_email',    icon: <Mail className="h-5 w-5" />,          title: 'Weekly Pulse by email',    desc: 'A short summary of how your marketing is doing, every Monday morning.' },
      { key: 'weekly_pulse_whatsapp', icon: <MessageCircle className="h-5 w-5" />, title: 'Weekly Pulse on WhatsApp', desc: 'The same summary on WhatsApp. Switch it off if email is enough.' },
    ],
  },
  {
    group: 'Account alerts',
    icon: <Bell className="h-4 w-4" />,
    items: [
      { key: 'low_coins_warning',       icon: <Zap className="h-5 w-5" />,    title: 'Low coins warning',   desc: 'A heads-up when your coins are running low, so a tool never stops halfway through.' },
      { key: 'milestone_notifications', icon: <Trophy className="h-5 w-5" />, title: 'Milestones',          desc: 'A little celebration for your first result, your 10th, and so on.' },
      { key: 'referral_updates',        icon: <Users className="h-5 w-5" />,  title: 'Referral updates',    desc: 'Hear about it when a friend you invited finishes setting up and you earn coins.' },
    ],
  },
  {
    group: 'Community',
    icon: <Shield className="h-4 w-4" />,
    items: [
      { key: 'sme_club_updates', icon: <MessageCircle className="h-5 w-5" />, title: 'SME Club updates', desc: 'New masterclasses, community highlights and member wins.' },
    ],
  },
  {
    group: 'Tips and offers',
    icon: <Mail className="h-4 w-4" />,
    items: [
      { key: 'marketing_emails', icon: <Mail className="h-5 w-5" />, title: 'Tips and offers by email', desc: 'New tools, tips and updates. Only things worth your time.' },
    ],
  },
]

// ─────────────────────────────────────────────────────────────
// ONE ROW = ONE BIG TAP TARGET
// The whole row is the switch, not just the little pill.
// ─────────────────────────────────────────────────────────────
function SwitchRow({ icon, title, desc, on, onToggle, disabled }: {
  icon: React.ReactNode; title: string; desc: string; on: boolean; onToggle: () => void; disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={onToggle}
      className="flex w-full items-start gap-3.5 px-4 py-4 text-left transition-colors hover:bg-white/[0.03] disabled:cursor-not-allowed disabled:opacity-60 sm:px-5"
    >
      <span className="mt-0.5 shrink-0 text-white/55" aria-hidden="true">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-white">{title}</span>
        <span className="mt-0.5 block text-sm leading-relaxed text-white/65">{desc}</span>
      </span>
      <span
        aria-hidden="true"
        className={`relative mt-0.5 inline-flex h-[30px] w-[52px] shrink-0 items-center rounded-full transition-colors ${on ? 'bg-[#E09818]' : 'bg-white/20'}`}
      >
        <span className={`absolute top-[3px] h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-[25px]' : 'left-[3px]'}`} />
      </span>
    </button>
  )
}

// ─────────────────────────────────────────────────────────────
// CONFIRM DIALOG (used for deleting the account)
// ─────────────────────────────────────────────────────────────
function ConfirmDialog({ open, title, body, confirmLabel, confirmColor, onConfirm, onCancel }: {
  open:         boolean
  title:        string
  body:         string
  confirmLabel: string
  confirmColor: string
  onConfirm:    () => void
  onCancel:     () => void
}) {
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    cancelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 p-4"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/10 bg-[#0D2040] p-5 sm:p-7"
      >
        <h3 id="confirm-title" className="mb-2.5 text-xl font-bold text-[#EBF2FC]" style={{ fontFamily: "'Georgia',serif" }}>{title}</h3>
        <p className="mb-5 text-sm leading-relaxed text-white/70">{body}</p>
        <div className="flex flex-wrap gap-2.5">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="min-h-[48px] flex-1 basis-32 rounded-xl border border-white/15 bg-white/[0.07] px-4 text-sm font-bold text-[#EBF2FC] hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[48px] flex-1 basis-32 rounded-xl px-4 text-sm font-extrabold text-white hover:opacity-90"
            style={{ background: confirmColor }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// MAIN PAGE
// ─────────────────────────────────────────────────────────────
export default function SettingsPage() {
  const { user }   = useUser()
  const { toast }  = useToast()
  const router     = useRouter()
  const supabase   = useMemo(() => createBrowserClient(), [])

  const [prefs,       setPrefs]       = useState<Prefs>(DEFAULT_PREFS)
  const [load,        setLoad]        = useState<LoadState>('loading')
  const [saving,      setSaving]      = useState(false)
  const [showDelete,  setShowDelete]  = useState(false)
  const [signingOut,  setSigningOut]  = useState(false)

  const prefsRef   = useRef<Prefs>(DEFAULT_PREFS)   // always-current choices
  const savedPrefs = useRef<Prefs>(DEFAULT_PREFS)   // last version the server confirmed
  const saveTimer  = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pending    = useRef(false)

  const fetchPrefs = useCallback(() => {
    setLoad('loading')
    fetch('/api/notifications/preferences')
      .then(r => (r.ok ? r.json() : Promise.reject(new Error('load failed'))))
      .then(d => {
        const merged = { ...DEFAULT_PREFS, ...(d?.preferences ?? {}) } as Prefs
        prefsRef.current = merged
        savedPrefs.current = merged
        setPrefs(merged)
        setLoad('ready')
      })
      .catch(() => setLoad('failed'))
  }, [])

  useEffect(() => { fetchPrefs() }, [fetchPrefs])

  const sendPrefs = useCallback(async (updated: Prefs, keepalive = false): Promise<boolean> => {
    try {
      const res = await fetch('/api/notifications/preferences', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated), keepalive,
      })
      return res.ok
    } catch {
      return false
    }
  }, [])

  const flush = useCallback(async () => {
    if (!pending.current) return
    pending.current = false
    saveTimer.current = null
    const updated = prefsRef.current
    setSaving(true)
    const ok = await sendPrefs(updated)
    setSaving(false)
    if (ok) {
      savedPrefs.current = updated
      toast({ type: 'success', title: 'Saved' })
    } else {
      prefsRef.current = savedPrefs.current
      setPrefs(savedPrefs.current)
      toast({ type: 'error', title: "We couldn't save that", description: 'Your last saved choices are back. Please try again.' })
    }
  }, [sendPrefs, toast])

  const toggle = (key: keyof Prefs) => {
    if (load !== 'ready') return
    const updated = { ...prefsRef.current, [key]: !prefsRef.current[key] }
    prefsRef.current = updated
    setPrefs(updated)
    pending.current = true
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(flush, 500)
  }

  // Leaving the page with a save waiting: send it now.
  useEffect(() => () => {
    if (saveTimer.current) clearTimeout(saveTimer.current)
    if (pending.current) { pending.current = false; sendPrefs(prefsRef.current, true) }
  }, [sendPrefs])

  const handleSignOut = async () => {
    if (signingOut) return
    setSigningOut(true)
    await supabase.auth.signOut()
    router.push('/login')
  }

  // Deleting an account is done by our team, so it can be checked against the right person
  // first. This opens a ready-written message to them.
  const handleDelete = () => {
    const msg = `Hi, please delete my Cerebre Plus account and my data. My account email is ${user?.email ?? '(please check)'}.`
    const href = supportHref(msg)
    setShowDelete(false)
    if (href.startsWith('mailto:')) window.location.href = href
    else window.open(href, '_blank', 'noopener,noreferrer')
    toast({ type: 'success', title: 'Message ready', description: 'Send it and we will take it from there.' })
  }

  const locked = load !== 'ready'

  return (
    <div className="mx-auto max-w-2xl space-y-4">

      {/* Header */}
      <div>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-black text-white" style={{ fontFamily: "'Georgia',serif" }}>Settings</h1>
          <span role="status" aria-live="polite" className="text-sm text-white/60">{saving ? 'Saving…' : ''}</span>
        </div>
        <p className="mt-1 text-sm text-white/65">
          Choose what we tell you about, and manage your account.
        </p>
      </div>

      {/* Your account */}
      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5" aria-labelledby="account-title">
        <h2 id="account-title" className="font-body text-sm font-bold text-white">Your account</h2>
        <p className="mt-1 break-words text-sm text-white/65">
          {user?.email ? <>Signed in as <span className="font-semibold text-white/85">{user.email}</span></> : 'You are signed in.'}
        </p>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-5 text-sm font-bold text-[#EBF2FC] transition-colors hover:bg-white/10 disabled:opacity-60 sm:w-auto"
        >
          {signingOut ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <LogOut className="h-4 w-4" aria-hidden="true" />}
          {signingOut ? 'Signing out…' : 'Sign out'}
        </button>
      </section>

      {/* If the saved choices couldn't be loaded */}
      {load === 'failed' && (
        <div role="alert" className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
          <p className="text-sm font-semibold text-amber-200">We couldn't load your saved choices.</p>
          <p className="mt-1 text-sm text-amber-100/80">The switches are locked so nothing gets changed by mistake. Check your connection and try again.</p>
          <button
            type="button"
            onClick={fetchPrefs}
            className="mt-3 min-h-[44px] rounded-xl bg-[#E09818] px-5 text-sm font-bold text-[#0B1F3A] hover:opacity-90"
          >
            Try again
          </button>
        </div>
      )}

      {/* Notification groups */}
      {GROUPS.map(group => (
        <section
          key={group.group}
          aria-label={group.group}
          aria-busy={load === 'loading'}
          className={`overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] ${load === 'loading' ? 'animate-pulse' : ''}`}
        >
          <div className="flex items-center gap-2.5 border-b border-white/[0.06] bg-white/[0.02] px-4 py-3 sm:px-5">
            <span className="text-[#F5B830]" aria-hidden="true">{group.icon}</span>
            <h2 className="font-body text-sm font-bold text-[#EBF2FC]">{group.group}</h2>
          </div>
          <div className="divide-y divide-white/5">
            {group.items.map(item => (
              <SwitchRow
                key={item.key}
                icon={item.icon}
                title={item.title}
                desc={item.desc}
                on={prefs[item.key]}
                onToggle={() => toggle(item.key)}
                disabled={locked}
              />
            ))}
          </div>
        </section>
      ))}

      {/* Delete account */}
      <section className="mt-6 rounded-2xl border p-4 sm:p-5" style={{ background: 'rgba(232,72,48,0.04)', borderColor: 'rgba(232,72,48,0.2)' }} aria-labelledby="danger-title">
        <h2 id="danger-title" className="font-body text-sm font-bold" style={{ color: CORAL }}>Delete my account</h2>
        <p className="mt-1 text-sm leading-relaxed text-white/65">
          Removes your account and everything you have made. Any coins left are lost, and this cannot be undone.
        </p>
        <button
          type="button"
          onClick={() => setShowDelete(true)}
          className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border px-5 text-sm font-bold transition-colors hover:opacity-90 sm:w-auto"
          style={{ background: 'rgba(232,72,48,0.1)', borderColor: 'rgba(232,72,48,0.3)', color: CORAL }}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" /> Ask us to delete it
        </button>
      </section>

      <ConfirmDialog
        open={showDelete}
        title="Delete your account?"
        body="We will open a message to our team. Once we have checked it is really you, we delete your account, your history and everything you have made. Any coins left in your balance are lost, and it cannot be undone."
        confirmLabel="Write the message"
        confirmColor={CORAL}
        onConfirm={handleDelete}
        onCancel={() => setShowDelete(false)}
      />
    </div>
  )
}
