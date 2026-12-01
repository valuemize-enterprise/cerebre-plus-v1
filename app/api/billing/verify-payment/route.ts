// /app/api/billing/verify-payment/route.ts
// Called by the billing page right after the Paystack popup closes.
// It asks Paystack what really happened and credits what the SERVER
// recorded in the payment intent. It is safe to call repeatedly: the
// same payment can only ever be credited once, whether this route or
// the Paystack webhook gets there first.
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { invalidateBalance } from '@/lib/performance/cache'
import { notify } from '@/lib/notifications'

export async function POST(request: NextRequest) {
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ success: false, error: 'Please sign in again.' }, { status: 401 })

  let reference = ''
  try { reference = String((await request.json())?.reference ?? '').trim() } catch {}
  if (!reference || reference.length > 120) {
    return NextResponse.json({ success: false, error: 'We could not find that payment.' }, { status: 400 })
  }

  // 1. Ask Paystack what happened
  let tx: any
  try {
    const res = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` },
        cache:   'no-store',
        signal:  AbortSignal.timeout(12_000),
      },
    )
    tx = (await res.json())?.data
  } catch (e: any) {
    console.error('[verify-payment] paystack unreachable:', e?.message)
    return NextResponse.json(
      { success: false, retry: true, error: "We couldn't reach the payment provider just now. Your money is safe. Tap “Check again” in a moment." },
      { status: 502 },
    )
  }

  if (!tx || tx.reference !== reference) {
    return NextResponse.json({ success: false, error: 'We could not find that payment.' }, { status: 404 })
  }

  if (tx.status !== 'success') {
    // Still processing is normal for bank transfers and USSD.
    const stillWaiting = ['pending', 'ongoing', 'processing', 'queued'].includes(String(tx.status))
    return NextResponse.json(
      {
        success: false,
        retry:   stillWaiting,
        error:   stillWaiting
          ? 'Your payment is still being confirmed by your bank. Your coins will arrive as soon as it clears.'
          : 'This payment did not go through, so nothing was charged. You can try again.',
      },
      { status: stillWaiting ? 202 : 400 },
    )
  }

  if (tx.currency && tx.currency !== 'NGN') {
    return NextResponse.json({ success: false, error: 'Unexpected currency on this payment.' }, { status: 400 })
  }

  // 2. Credit exactly what the server recorded, once
  const admin = createAdminClient()
  const { data, error } = await (admin as any).rpc('credit_payment_intent', {
    p_reference: reference,
    p_paid_kobo: Number(tx.amount),
    p_user_id:   user.id,
  })

  if (error) {
    console.error('[verify-payment] credit_payment_intent failed:', error.message)
    return NextResponse.json(
      { success: false, retry: true, error: "Your payment went through but we couldn't add the coins yet. Tap “Check again”. If it still fails, message support with your reference." },
      { status: 500 },
    )
  }

  if (!data?.ok) {
    console.error('[verify-payment] not credited:', { reference, reason: data?.reason, paid: tx.amount })
    const msg =
      data?.reason === 'amount_mismatch'
        ? 'The amount paid did not match this order, so no coins were added. Message support with your reference and we will fix it.'
        : data?.reason === 'wrong_user'
          ? 'This payment belongs to a different account.'
          : 'We could not match this payment to an order.'
    return NextResponse.json({ success: false, error: msg }, { status: data?.reason === 'wrong_user' ? 403 : 400 })
  }

  await invalidateBalance(user.id)

  if (!data.already) {
    await notify(user.id, {
      type:        'coin_topup',
      title:       `${data.coins} coins added`,
      message:     `Your payment went through. Your balance is now ${data.balance} coins.`,
      icon:        '🪙',
      actionUrl:   '/tools',
      actionLabel: 'Start creating',
      metadata:    { reference, coins: data.coins },
    })
  }

  return NextResponse.json({
    success:     true,
    already:     !!data.already,
    coins_added: data.coins,
    balance:     data.balance,
  })
}

export const dynamic = 'force-dynamic'
