// /app/api/webhooks/paystack/route.ts
// Paystack tells us about payments here, even when the customer closed
// the tab before the page could verify. Handles: charge.success, charge.failed.
//
// Coins are credited from the server-side payment intent (what we agreed
// to sell), never from anything in the webhook metadata.
import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { invalidateBalance } from '@/lib/performance/cache'
import { sendEmail } from '@/lib/email'
import { notify } from '@/lib/notifications'

function signatureIsValid(body: string, signature: string): boolean {
  const secret = process.env.PAYSTACK_SECRET_KEY
  if (!secret || !signature) return false
  const expected = crypto.createHmac('sha512', secret).update(body).digest('hex')
  const a = Buffer.from(expected)
  const b = Buffer.from(signature)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

export async function POST(request: NextRequest) {
  const body      = await request.text()
  const signature = request.headers.get('x-paystack-signature') || ''

  if (!signatureIsValid(body, signature)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  let event: { event: string; data: Record<string, any> }
  try { event = JSON.parse(body) } catch {
    return NextResponse.json({ error: 'Bad payload' }, { status: 400 })
  }

  const admin = createAdminClient() as any

  try {
    switch (event.event) {

      // ── Payment succeeded ───────────────────────────────────
      case 'charge.success': {
        const { reference, amount, currency } = event.data
        if (!reference || (currency && currency !== 'NGN')) break

        const { data, error } = await admin.rpc('credit_payment_intent', {
          p_reference: reference,
          p_paid_kobo: Number(amount),
          p_user_id:   null,
        })

        if (error) {
          console.error('[paystack-webhook] credit_payment_intent failed:', error.message)
          // Let Paystack retry
          return NextResponse.json({ error: 'Could not credit payment' }, { status: 500 })
        }

        if (!data?.ok) {
          // Not one of our orders, or the amount did not match. Nothing to retry.
          console.error('[paystack-webhook] not credited:', { reference, reason: data?.reason })
          break
        }

        if (!data.already && data.user_id) {
          await invalidateBalance(data.user_id)
          await notify(data.user_id, {
            type:        'coin_topup',
            title:       `${data.coins} coins added`,
            message:     `Your payment went through. Your balance is now ${data.balance} coins.`,
            icon:        '🪙',
            actionUrl:   '/tools',
            actionLabel: 'Start creating',
            metadata:    { reference, coins: data.coins },
          })
        }
        break
      }

      // ── Payment failed ──────────────────────────────────────
      case 'charge.failed': {
        const { reference } = event.data
        if (!reference) break

        const { data: intent } = await admin
          .from('payment_intents')
          .select('user_id, status')
          .eq('reference', reference)
          .maybeSingle()

        if (!intent || intent.status !== 'pending') break

        await admin
          .from('payment_intents')
          .update({ status: 'failed', failure_reason: 'charge_failed' })
          .eq('reference', reference)
          .eq('status', 'pending')

        await notify(intent.user_id, {
          type:        'system',
          title:       "Your payment didn't go through",
          message:     'No money was taken. You can try again whenever you are ready.',
          icon:        '⚠️',
          actionUrl:   '/billing',
          actionLabel: 'Try again',
          metadata:    { reference },
        })

        try {
          const { data: u } = await admin.auth.admin.getUserById(intent.user_id)
          const email = u?.user?.email
          if (email) {
            const base = process.env.NEXT_PUBLIC_APP_URL || 'https://www.cerebreplus.com'
            await sendEmail({ to: email, template: 'payment_failed', data: { retryUrl: `${base}/billing` } })
          }
        } catch (e: any) {
          console.error('[paystack-webhook] failed-payment email:', e?.message)
        }
        break
      }

      default:
        break
    }

    return NextResponse.json({ received: true })
  } catch (err) {
    console.error('[paystack-webhook] error:', err)
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 })
  }
}

export const dynamic = 'force-dynamic'
