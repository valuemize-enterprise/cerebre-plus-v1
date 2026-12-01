// /app/api/billing/create-payment/route.ts
// Starts a coin purchase. The SERVER decides the price and the coin amount
// and records them as a payment intent before the Paystack popup opens.
// Nothing the browser sends can change what gets charged or credited.
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { BULK_PACKS, COIN_BASE_RATE, COIN_MIN_CUSTOM } from '@/lib/coins/economy'

const COIN_MAX_CUSTOM = 5_000

export async function POST(request: NextRequest) {
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Please sign in again to buy coins.' }, { status: 401 })

  let body: any
  try { body = await request.json() } catch { body = {} }
  const { type, packId, coinQty } = body ?? {}

  let amount = 0
  let coins  = 0
  let pack_id: string | null = null

  if (type === 'topup_bulk') {
    const pack = BULK_PACKS.find(p => p.id === packId)
    if (!pack) return NextResponse.json({ error: 'That pack is no longer available. Please pick another.' }, { status: 400 })
    amount  = pack.price
    coins   = pack.coins
    pack_id = pack.id

  } else if (type === 'topup_custom') {
    const qty = Math.round(Number(coinQty))
    if (!Number.isFinite(qty) || qty < COIN_MIN_CUSTOM) {
      return NextResponse.json({ error: `The smallest purchase is ${COIN_MIN_CUSTOM} coins.` }, { status: 400 })
    }
    if (qty > COIN_MAX_CUSTOM) {
      return NextResponse.json({ error: `For more than ${COIN_MAX_CUSTOM.toLocaleString()} coins, please message us and we'll sort you out.` }, { status: 400 })
    }
    amount = qty * COIN_BASE_RATE
    coins  = qty

  } else {
    return NextResponse.json({ error: 'Something went wrong. Please refresh and try again.' }, { status: 400 })
  }

  const reference = `cp_${user.id.slice(0, 8)}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`

  const admin = createAdminClient()
  const { error: intentErr } = await (admin as any).from('payment_intents').insert({
    user_id:    user.id,
    reference,
    kind:       type,
    pack_id,
    coins,
    amount_ngn: amount,
  })

  if (intentErr) {
    console.error('[create-payment] could not record payment intent:', intentErr.message)
    return NextResponse.json(
      { error: "We couldn't start your payment. Nothing was charged. Please try again." },
      { status: 500 },
    )
  }

  // Metadata is for Paystack's dashboard only. Crediting never reads it.
  const metadata = { user_id: user.id, coins, pack_id, kind: type, reference }

  return NextResponse.json({ reference, amount, coins, metadata })
}

export const dynamic = 'force-dynamic'
