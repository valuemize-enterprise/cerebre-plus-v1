'use client'
// /app/(dashboard)/billing/page.tsx — Buy coins
// Pay as you go. Everyone starts with free coins; this page is where
// they top up. The server decides price and coins (see /api/billing/create-payment).

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Coins, RefreshCw, Shield, Gift, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react'
import { BULK_PACKS, COIN_BASE_RATE, COIN_MIN_CUSTOM, calcCustomTopUp } from '@/lib/coins/economy'
import { useUser } from '@/lib/hooks/useUser'
import { useToast } from '@/components/ui/ModalToastSelect'
import { supportHref as buildSupportHref } from '@/lib/support'

const GOLD  = '#E09818'
const GL    = '#F5B830'
const TEAL  = '#12D4B4'
const VOID  = '#06080E'
const CORAL = '#E84830'
const MUTED = 'rgba(205,217,236,0.45)'
const DIM   = 'rgba(205,217,236,0.65)'

// A typical tool run costs 15 to 30 coins. Used only to translate coins into
// something a business owner can picture.
const COINS_PER_RUN = 25
const runsFor = (coins: number) => Math.max(0, Math.floor(coins / COINS_PER_RUN))

declare global { interface Window { PaystackPop: any } }

// Only allow returning to a page inside the app.
function safeNext(raw: string | null): string | null {
  if (!raw) return null
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return null
  return raw
}

// Coming back from paying: tell the tool page so it can restore what was typed without asking.
function withResumed(url: string): string {
  return url + (url.includes('?') ? '&' : '?') + 'resumed=1'
}

function friendlyTx(tx: any): { label: string; sub?: string } {
  const type = String(tx.type ?? '')
  const desc = String(tx.description ?? '')
  if (type === 'topup')               return { label: 'Coins purchased' }
  if (type === 'signup_bonus')        return { label: 'Welcome gift' }
  if (type === 'referral_bonus')      return { label: 'Referral reward' }
  if (type === 'partner_bonus')       return { label: 'Partner bonus' }
  if (type === 'refund')              return { label: 'Refund', sub: desc && !desc.startsWith('paystack:') ? desc : undefined }
  if (type === 'admin_grant')         return { label: 'Coins from the Cerebre team' }
  if (type.startsWith('reward_'))     return { label: 'Bonus coins' }
  if (type === 'deduction')           return { label: desc && !desc.startsWith('paystack:') ? desc : 'Tool run' }
  if (desc && !desc.startsWith('paystack:')) return { label: desc }
  return { label: type.replace(/_/g, ' ') || 'Coins' }
}

// ─────────────────────────────────────────────────────────────
// Custom coin amount
// ─────────────────────────────────────────────────────────────
function CoinCalculator({ onBuy, paying, defaultQty, disabled }: {
  onBuy: (qty: number) => void
  paying: boolean
  defaultQty?: number
  disabled?: boolean
}) {
  const [qty, setQty] = useState(defaultQty ? String(defaultQty) : '')
  useEffect(() => { if (defaultQty) setQty(String(defaultQty)) }, [defaultQty])

  const num     = parseInt(qty) || 0
  const invalid = num > 0 && num < COIN_MIN_CUSTOM
  const calc    = num >= COIN_MIN_CUSTOM ? calcCustomTopUp(num) : null

  return (
    <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.09)', borderRadius: 14, padding: 'clamp(16px,4vw,22px)' }}>
      <p style={{ fontSize: 12, fontWeight: 700, color: MUTED, textTransform: 'uppercase' as const, letterSpacing: '1px', marginBottom: 6 }}>
        Need a different amount?
      </p>
      <p style={{ fontSize: 12.5, color: MUTED, marginBottom: 14 }}>
        Type how many coins you want. The smallest top-up is {COIN_MIN_CUSTOM} coins (₦{(COIN_MIN_CUSTOM * COIN_BASE_RATE).toLocaleString()}).
      </p>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 170px', minWidth: 170 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 48, cursor: 'text', background: 'rgba(255,255,255,0.07)', border: `1.5px solid ${invalid ? CORAL + '60' : 'rgba(255,255,255,0.14)'}`, borderRadius: 10, padding: '6px 14px' }}>
            <Coins className="h-4 w-4 shrink-0" style={{ color: GOLD }} />
            <input
              type="number" inputMode="numeric" min={COIN_MIN_CUSTOM} step={1} value={qty}
              onChange={e => setQty(e.target.value)}
              placeholder={`e.g. ${COIN_MIN_CUSTOM}`}
              aria-label="Number of coins"
              style={{ background: 'none', border: 'none', outline: 'none', color: '#EBF2FC', fontSize: 16, fontWeight: 700, width: '100%', minWidth: 0, fontFamily: 'inherit' }}
            />
            <span style={{ fontSize: 12, color: MUTED, whiteSpace: 'nowrap' as const }}>coins</span>
          </label>
          {invalid && (
            <p style={{ fontSize: 11.5, color: CORAL, marginTop: 4 }}>
              Please enter at least {COIN_MIN_CUSTOM} coins.
            </p>
          )}
        </div>

        {calc && (
          <div style={{ textAlign: 'center', minWidth: 90 }}>
            <div style={{ fontSize: 10.5, color: MUTED, marginBottom: 3 }}>You pay</div>
            <div style={{ fontFamily: "'Georgia',serif", fontSize: 22, fontWeight: 700, color: GL }}>{calc.priceLabel}</div>
          </div>
        )}

        <button
          onClick={() => calc && onBuy(calc.coins)}
          disabled={!calc || paying || disabled}
          style={{
            background: calc && !disabled ? `linear-gradient(135deg,${GOLD},${GL})` : 'rgba(255,255,255,0.04)',
            color: calc && !disabled ? VOID : MUTED,
            fontWeight: 800, fontSize: 14, padding: '11px 20px', minHeight: 48, flex: '1 1 140px',
            borderRadius: 10, border: 'none',
            cursor: !calc || paying || disabled ? 'not-allowed' : 'pointer',
            fontFamily: 'inherit', whiteSpace: 'nowrap' as const,
            opacity: paying ? 0.7 : 1,
          }}
        >
          {paying ? 'Opening…' : 'Pay now'}
        </button>
      </div>

      {calc?.bulkAlternative && (
        <div style={{ marginTop: 12, background: `${GOLD}0E`, border: `1px solid ${GOLD}28`, borderRadius: 10, padding: '10px 14px', display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <Gift className="h-4 w-4 shrink-0 mt-0.5" style={{ color: GL }} />
          <p style={{ fontSize: 12.5, color: 'rgba(205,217,236,0.8)', lineHeight: 1.45 }}>
            <strong style={{ color: GL }}>You can get more for less:</strong>{' '}
            {calc.bulkAlternative.coins} coins for {calc.bulkAlternative.priceLabel}, which saves you ₦{calc.bulkAlternative.saving.toLocaleString()}.
          </p>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// Main page
// ─────────────────────────────────────────────────────────────
type PendingCheck = { reference: string; coins: number; message: string }

export default function BillingPage() {
  const router    = useRouter()
  const { user }  = useUser()
  const { toast } = useToast()

  const [coins,        setCoins]        = useState(0)
  const [transactions, setTransactions] = useState<any[]>([])
  const [loading,      setLoading]      = useState(true)
  const [paying,       setPaying]       = useState<string | null>(null)
  const [nextUrl,      setNextUrl]      = useState<string | null>(null)
  const [needed,       setNeeded]       = useState(0)
  const [success,      setSuccess]      = useState<{ added: number; balance: number } | null>(null)
  const [pending,      setPending]      = useState<PendingCheck | null>(null)
  const [checking,     setChecking]     = useState(false)
  const [stay,         setStay]         = useState(false)
  const scriptState = useRef<'idle' | 'loading' | 'ready' | 'failed'>('idle')

  const paystackKey = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY

  const loadAccount = useCallback(async () => {
    try {
      const [coinR, txR] = await Promise.all([
        fetch('/api/coins/balance'),
        fetch('/api/coins/history?limit=10'),
      ])
      if (coinR.ok) setCoins((await coinR.json()).balance ?? 0)
      if (txR.ok)   setTransactions((await txR.json()).transactions ?? [])
    } catch {}
  }, [])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setNextUrl(safeNext(params.get('next')))
    const n = parseInt(params.get('needed') || '0', 10)
    if (n > 0 && n < 100000) setNeeded(n)

    loadAccount().finally(() => setLoading(false))

    // Load Paystack once, and remember whether it worked.
    if ((window as any).PaystackPop) { scriptState.current = 'ready'; return }
    const existing = document.getElementById('paystack-js') as HTMLScriptElement | null
    if (existing) { scriptState.current = 'loading'; return }
    scriptState.current = 'loading'
    const s = document.createElement('script')
    s.id = 'paystack-js'
    s.src = 'https://js.paystack.co/v1/inline.js'
    s.onload  = () => { scriptState.current = 'ready' }
    s.onerror = () => { scriptState.current = 'failed' }
    document.head.appendChild(s)
  }, [loadAccount])

  const waitForPaystack = useCallback(async (): Promise<boolean> => {
    for (let i = 0; i < 30; i++) {
      if ((window as any).PaystackPop) return true
      if (scriptState.current === 'failed') return false
      await new Promise(r => setTimeout(r, 200))
    }
    return !!(window as any).PaystackPop
  }, [])

  // ── Confirm a payment with the server (safe to repeat) ─────
  const verify = useCallback(async (reference: string, expectedCoins: number) => {
    try {
      const res  = await fetch('/api/billing/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reference }),
      })
      const data = await res.json().catch(() => ({}))

      if (res.ok && data.success) {
        setPending(null)
        setSuccess({ added: data.coins_added ?? expectedCoins, balance: data.balance ?? 0 })
        setCoins(data.balance ?? 0)
        loadAccount()
        router.refresh()
        return true
      }
      setPending({
        reference,
        coins: expectedCoins,
        message: data.error || "We couldn't confirm your payment yet.",
      })
      return false
    } catch {
      setPending({
        reference,
        coins: expectedCoins,
        message: "We couldn't reach our server. Your money is safe. Please check again in a moment.",
      })
      return false
    }
  }, [loadAccount, router])

  // ── Start a purchase ───────────────────────────────────────
  const initPaystack = useCallback(async (
    type: 'topup_bulk' | 'topup_custom',
    opts: { packId?: string; coinQty?: number },
  ) => {
    if (!user?.email) { toast({ type: 'warning', title: 'Please sign in again to buy coins.' }); return }
    if (!paystackKey) { toast({ type: 'error', title: 'Payments are being set up', description: 'Please try again shortly or message us.' }); return }

    const key = `${type}_${opts.packId ?? opts.coinQty}`
    setPaying(key)
    setSuccess(null)
    setPending(null)

    try {
      const res = await fetch('/api/billing/create-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, ...opts }),
      })
      const created = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast({ type: 'error', title: "We couldn't start your payment", description: created.error || 'Nothing was charged. Please try again.' })
        setPaying(null); return
      }

      if (!(await waitForPaystack())) {
        toast({ type: 'error', title: "The payment window didn't load", description: 'Check your internet connection and try again. Nothing was charged.' })
        setPaying(null); return
      }

      const { reference, amount, coins: outCoins, metadata } = created

      window.PaystackPop.setup({
        key: paystackKey,
        email: user.email,
        amount: amount * 100,
        currency: 'NGN',
        ref: reference,
        metadata,
        callback: (response: { reference: string }) => {
          void (async () => {
            try { await verify(response.reference, outCoins) } finally { setPaying(null) }
          })()
        },
        onClose: () => setPaying(null),
      }).openIframe()

    } catch (e: any) {
      toast({ type: 'error', title: "We couldn't start your payment", description: 'Nothing was charged. Please try again.' })
      setPaying(null)
    }
  }, [user, toast, paystackKey, waitForPaystack, verify])

  const handleBulk   = useCallback((pack: typeof BULK_PACKS[number]) =>
    initPaystack('topup_bulk', { packId: pack.id }), [initPaystack])

  const handleCustom = useCallback((qty: number) =>
    initPaystack('topup_custom', { coinQty: qty }), [initPaystack])

  const recheck = async () => {
    if (!pending) return
    setChecking(true)
    await verify(pending.reference, pending.coins)
    setChecking(false)
  }

  // Sent here from a tool and the payment went through: take them straight back.
  useEffect(() => {
    if (!success || !nextUrl || stay) return
    const t = setTimeout(() => router.push(withResumed(nextUrl)), 2500)
    return () => clearTimeout(t)
  }, [success, nextUrl, stay, router])

  // ── What the person is short by (when sent here from a tool) ──
  const shortfall = needed > 0 ? Math.max(0, needed - coins) : 0
  const suggestedPack = shortfall > 0 ? BULK_PACKS.find(p => p.coins >= shortfall) ?? null : null
  const calcDefault   = shortfall > 0 ? Math.max(COIN_MIN_CUSTOM, shortfall) : undefined

  const supportHref = buildSupportHref("Hi, I'd like help with my Cerebre Plus coin purchase")

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 80 }}>
      <RefreshCw className="h-8 w-8 animate-spin" style={{ color: 'rgba(255,255,255,0.2)' }} />
    </div>
  )

  const anyPaying = paying !== null

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', paddingBottom: 80 }}>

      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontFamily: "'Georgia',serif", fontSize: 26, fontWeight: 900, color: '#fff' }}>
          Your coins
        </h1>
        <p style={{ fontSize: 14, color: MUTED, marginTop: 4 }}>
          Coins pay for each thing you create. Buy only what you need, whenever you need it.
        </p>
      </div>

      {/* Payment success */}
      {success && (
        <div role="status" style={{ background: 'rgba(18,212,180,0.08)', border: '1px solid rgba(18,212,180,0.3)', borderRadius: 14, padding: '16px clamp(14px,4vw,20px)', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <CheckCircle2 className="h-6 w-6 shrink-0" style={{ color: TEAL }} />
          <div style={{ flex: 1, minWidth: 180 }}>
            <p style={{ fontSize: 15, fontWeight: 800, color: '#EBF2FC' }}>
              {success.added} coins added. Thank you!
            </p>
            <p style={{ fontSize: 13, color: DIM, marginTop: 2 }}>
              You now have {success.balance.toLocaleString()} coins.
              {nextUrl && !stay ? ' Taking you back…' : ''}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', width: '100%' }}>
            <button
              onClick={() => router.push(nextUrl ? withResumed(nextUrl) : '/tools')}
              style={{ flex: '1 1 180px', minHeight: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, background: `linear-gradient(135deg,${GOLD},${GL})`, color: VOID, fontWeight: 800, fontSize: 14, padding: '10px 18px', borderRadius: 10, border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
            >
              {nextUrl ? 'Back to what you were doing' : 'Start creating'} <ArrowRight className="h-4 w-4" />
            </button>
            {nextUrl && !stay && (
              <button
                onClick={() => setStay(true)}
                style={{ minHeight: 48, padding: '10px 16px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.14)', background: 'transparent', color: DIM, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}
              >
                Stay here
              </button>
            )}
          </div>
        </div>
      )}

      {/* Payment needs a second look */}
      {pending && (
        <div role="alert" style={{ background: 'rgba(224,152,24,0.08)', border: `1px solid ${GOLD}40`, borderRadius: 14, padding: '16px 20px', marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" style={{ color: GL }} />
            <div style={{ flex: 1, minWidth: 220 }}>
              <p style={{ fontSize: 14, fontWeight: 700, color: '#EBF2FC' }}>We're still confirming your payment</p>
              <p style={{ fontSize: 13, color: DIM, marginTop: 3, lineHeight: 1.5 }}>{pending.message}</p>
              <p style={{ fontSize: 11.5, color: MUTED, marginTop: 6 }}>
                Reference: <span style={{ fontFamily: 'monospace' }}>{pending.reference}</span>. Keep this if you need to message us.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                onClick={recheck} disabled={checking}
                style={{ background: `linear-gradient(135deg,${GOLD},${GL})`, color: VOID, fontWeight: 800, fontSize: 13, padding: '9px 16px', borderRadius: 9, border: 'none', cursor: checking ? 'wait' : 'pointer', fontFamily: 'inherit', opacity: checking ? 0.7 : 1 }}
              >
                {checking ? 'Checking…' : 'Check again'}
              </button>
              <a href={supportHref} target="_blank" rel="noopener noreferrer"
                 style={{ border: '1px solid rgba(255,255,255,0.12)', color: '#EBF2FC', fontSize: 13, fontWeight: 600, padding: '9px 16px', borderRadius: 9, textDecoration: 'none' }}>
                Message us
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Sent here from a tool that needs more coins: one tap to pay */}
      {shortfall > 0 && !success && (
        <div style={{ background: 'rgba(18,212,180,0.07)', border: '1px solid rgba(18,212,180,0.3)', borderRadius: 16, padding: 'clamp(14px,4vw,18px)', marginBottom: 16 }}>
          <p style={{ fontSize: 15, fontWeight: 800, color: '#EBF2FC' }}>
            You need {shortfall} more {shortfall === 1 ? 'coin' : 'coins'} to run that tool.
          </p>
          <p style={{ fontSize: 13, color: DIM, marginTop: 4, lineHeight: 1.5 }}>
            {suggestedPack
              ? `The ${suggestedPack.coins}-coin pack covers it, about ${runsFor(suggestedPack.coins)} tool ${runsFor(suggestedPack.coins) === 1 ? 'run' : 'runs'}. After you pay, we take you straight back.`
              : 'Pick an amount below. After you pay, we take you straight back.'}
          </p>
          {suggestedPack && (
            <button
              onClick={() => handleBulk(suggestedPack)}
              disabled={anyPaying || !paystackKey}
              style={{
                marginTop: 12, width: '100%', minHeight: 52, borderRadius: 12, border: 'none',
                background: `linear-gradient(135deg,${GOLD},${GL})`, color: VOID, fontWeight: 800, fontSize: 15,
                cursor: anyPaying || !paystackKey ? 'not-allowed' : 'pointer', fontFamily: 'inherit',
                opacity: anyPaying || !paystackKey ? 0.6 : 1,
              }}
            >
              {paying === `topup_bulk_${suggestedPack.id}` ? 'Opening…' : `Pay ${suggestedPack.priceLabel} for ${suggestedPack.coins} coins`}
            </button>
          )}
        </div>
      )}

      {/* Coin balance */}
      <div style={{ background: 'linear-gradient(135deg,rgba(224,152,24,0.1),rgba(18,212,180,0.05))', border: `1px solid ${GOLD}25`, borderRadius: 18, padding: 'clamp(16px,4vw,22px) clamp(16px,4vw,26px)', marginBottom: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap' }}>
        <div>
          <p style={{ fontSize: 11.5, fontWeight: 700, color: MUTED, letterSpacing: '1.5px', textTransform: 'uppercase' as const, marginBottom: 8 }}>
            You have
          </p>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <span style={{ fontFamily: "'Georgia',serif", fontSize: 'clamp(38px,11vw,48px)', fontWeight: 900, color: GL, lineHeight: 1 }}>
              {coins.toLocaleString()}
            </span>
            <span style={{ fontSize: 16, color: MUTED }}>coins</span>
          </div>
          <p style={{ fontSize: 13, color: DIM, marginTop: 6 }}>
            {coins >= COINS_PER_RUN
              ? `That's enough for about ${runsFor(coins)} ${runsFor(coins) === 1 ? 'tool run' : 'tool runs'}. Your coins don't expire.`
              : 'Not quite enough for a full tool run yet. Top up below. Your coins never expire.'}
          </p>
        </div>
        <div style={{ maxWidth: 270, minWidth: 0 }}>
          <p style={{ fontSize: 12.5, color: DIM, lineHeight: 1.5 }}>
            Most tools use <strong style={{ color: '#EBF2FC' }}>15 to 30 coins</strong> per run. Bigger jobs, like a full strategy or a design, use a bit more. You always see the cost before you start.
          </p>
        </div>
      </div>

      {/* ── Packs ───────────────────────────────────────────── */}
      <div style={{ marginBottom: 32 }}>
        <h2 style={{ fontSize: 17, fontWeight: 800, color: '#EBF2FC', marginBottom: 6 }}>Pick a pack</h2>
        <p style={{ fontSize: 13.5, color: MUTED, marginBottom: 20 }}>
          Bigger packs cost less per coin. You pay once, and there is no subscription.
        </p>

        {!paystackKey && (
          <div style={{ background: 'rgba(232,72,48,0.08)', border: `1px solid ${CORAL}40`, borderRadius: 12, padding: '12px 16px', marginBottom: 16, fontSize: 13, color: DIM }}>
            Online payments are being set up. Please check back shortly, or <a href={supportHref} style={{ color: GL }}>message us</a> and we will help you directly.
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-3.5" style={{ marginBottom: 20 }}>
          {BULK_PACKS.map(pack => {
            const highlighted = suggestedPack?.id === pack.id
            const runs = runsFor(pack.coins)
            return (
              <div key={pack.id} style={{
                background: pack.badge ? 'linear-gradient(160deg,#130E00,#1C1600,#090F1E)' : 'rgba(255,255,255,0.03)',
                border: `${highlighted ? 2 : 1}px solid ${highlighted ? TEAL : pack.badge ? GOLD + '55' : 'rgba(255,255,255,0.09)'}`,
                borderRadius: 16, padding: '16px clamp(8px,2.5vw,16px)', textAlign: 'center', position: 'relative', overflow: 'hidden',
                display: 'flex', flexDirection: 'column',
              }}>
                {pack.badge && (
                  <>
                    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, background: `linear-gradient(90deg,transparent,${GOLD},transparent)` }} />
                    <div style={{ position: 'absolute', top: 10, right: 10, background: `linear-gradient(135deg,${GOLD},${GL})`, color: VOID, fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, letterSpacing: '0.5px' }}>
                      {pack.badge.replace(/^[^\w]+\s*/, '').toUpperCase()}
                    </div>
                  </>
                )}

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 4, marginTop: pack.badge ? 14 : 0 }}>
                  <Coins className="h-4 w-4" style={{ color: GL }} />
                  <span style={{ fontFamily: "'Georgia',serif", fontSize: 34, fontWeight: 900, color: GL, lineHeight: 1 }}>
                    {pack.coins}
                  </span>
                </div>
                <p style={{ fontSize: 12, color: DIM, marginBottom: 10 }}>
                  coins · about {runs} tool {runs === 1 ? 'run' : 'runs'}
                </p>

                <p style={{ fontFamily: "'Georgia',serif", fontSize: 'clamp(19px,5.5vw,24px)', fontWeight: 700, color: '#EBF2FC', marginBottom: 2 }}>
                  {pack.priceLabel}
                </p>
                <p style={{ fontSize: 11.5, color: MUTED, marginBottom: 14 }}>
                  ₦{pack.perCoin} a coin · <span style={{ fontWeight: 700, color: TEAL }}>save {pack.savingPct}%</span>
                </p>

                <button
                  onClick={() => handleBulk(pack)}
                  disabled={anyPaying || !paystackKey}
                  style={{
                    width: '100%', minHeight: 46, padding: '10px', borderRadius: 10, marginTop: 'auto',
                    background: `linear-gradient(135deg,${GOLD},${GL})`,
                    color: VOID, fontWeight: 800, fontSize: 13,
                    border: 'none', cursor: anyPaying || !paystackKey ? 'not-allowed' : 'pointer',
                    fontFamily: 'inherit', opacity: anyPaying || !paystackKey ? 0.6 : 1,
                  }}
                >
                  {paying === `topup_bulk_${pack.id}` ? 'Opening…' : `Get ${pack.coins} coins`}
                </button>
              </div>
            )
          })}
        </div>

        <CoinCalculator onBuy={handleCustom} paying={anyPaying} defaultQty={calcDefault} disabled={!paystackKey} />
      </div>

      {/* ── History ─────────────────────────────────────────── */}
      {transactions.length > 0 && (
        <div style={{ marginBottom: 32 }}>
          <h2 style={{ fontSize: 17, fontWeight: 800, color: '#EBF2FC', marginBottom: 14 }}>Recent activity</h2>
          <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, overflow: 'hidden' }}>
            {transactions.map((tx, i) => {
              const f = friendlyTx(tx)
              return (
                <div key={tx.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px', gap: 12, borderTop: i > 0 ? '1px solid rgba(255,255,255,0.05)' : 'none' }}>
                  <div style={{ minWidth: 0 }}>
                    <p style={{ fontSize: 13.5, color: '#EBF2FC', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {f.label}
                    </p>
                    <p style={{ fontSize: 12, color: MUTED, marginTop: 2 }}>
                      {new Date(tx.created_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                  </div>
                  <span style={{ fontSize: 14, fontWeight: 700, color: tx.amount > 0 ? TEAL : 'rgba(205,217,236,0.5)', flexShrink: 0 }}>
                    {tx.amount > 0 ? '+' : ''}{tx.amount} coins
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Help + guarantee */}
      <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 14, padding: '18px 22px', display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <Shield className="h-8 w-8 shrink-0" style={{ color: GOLD }} />
        <div style={{ flex: 1, minWidth: 220 }}>
          <p style={{ fontSize: 14, fontWeight: 700, color: '#EBF2FC' }}>Not happy? Tell us within 30 days.</p>
          <p style={{ fontSize: 13, color: MUTED, marginTop: 3, lineHeight: 1.5 }}>
            If a top-up didn't work out, message us and we will refund the coins you haven't used. No forms to fill in.
          </p>
        </div>
        <a
          href={supportHref}
          target="_blank" rel="noopener noreferrer"
          style={{ display: 'flex', alignItems: 'center', gap: 6, border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.04)', color: '#EBF2FC', fontSize: 13, fontWeight: 600, padding: '9px 16px', borderRadius: 8, whiteSpace: 'nowrap' as const, textDecoration: 'none' }}
        >
          Message us
        </a>
      </div>
    </div>
  )
}
