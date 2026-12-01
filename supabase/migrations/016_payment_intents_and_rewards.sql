-- ═══════════════════════════════════════════════════════════════
-- 016_payment_intents_and_rewards.sql
--
-- Why this exists
--   1. The old payment path credited whatever coin amount the browser
--      sent and never compared it to what Paystack actually charged.
--      Now the server records what was ordered (payment_intents) and
--      credit_payment_intent() credits exactly that, once, only if the
--      amount paid covers it.
--   2. One-time rewards (PWA install, onboarding) were check-then-insert
--      and the PWA one used a transaction type that does not exist, so it
--      failed silently. claim_one_time_reward() does it atomically.
--
-- Safe to apply before the matching code is deployed: it only adds a
-- table, two functions and an enum value. Nothing existing changes.
-- ═══════════════════════════════════════════════════════════════

-- New ledger type for the PWA install reward.
-- (Used only at run time inside claim_one_time_reward, so it can live in
--  the same migration as the function that references it.)
ALTER TYPE public.coin_transaction_type ADD VALUE IF NOT EXISTS 'reward_pwa_install';

-- ───────────────────────────────────────────────────────────────
-- payment_intents: what the server agreed to sell, written BEFORE
-- the Paystack popup opens. The browser can no longer choose the
-- price or the coin amount.
-- ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.payment_intents (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reference        text NOT NULL UNIQUE,
  kind             text NOT NULL CHECK (kind IN ('topup_bulk', 'topup_custom')),
  pack_id          text,
  coins            integer NOT NULL CHECK (coins > 0 AND coins <= 100000),
  amount_ngn       integer NOT NULL CHECK (amount_ngn > 0),
  status           text NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending', 'paid', 'failed')),
  paid_amount_kobo bigint,
  failure_reason   text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  paid_at          timestamptz
);

CREATE INDEX IF NOT EXISTS idx_payment_intents_user ON public.payment_intents (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_intents_pending ON public.payment_intents (status) WHERE status = 'pending';

ALTER TABLE public.payment_intents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own payment intents" ON public.payment_intents;
CREATE POLICY "Users can view own payment intents"
  ON public.payment_intents FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- Only the server (service role) writes to this table.
REVOKE ALL ON public.payment_intents FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.payment_intents TO authenticated;
GRANT ALL ON public.payment_intents TO service_role;

-- ───────────────────────────────────────────────────────────────
-- credit_payment_intent
--   Called by verify-payment and the Paystack webhook (service role).
--   The row lock means both can run at the same moment and the coins
--   still land exactly once.
-- ───────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.credit_payment_intent(
  p_reference  text,
  p_paid_kobo  bigint,
  p_user_id    uuid DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_intent  public.payment_intents%ROWTYPE;
  v_balance integer;
BEGIN
  SELECT * INTO v_intent
  FROM public.payment_intents
  WHERE reference = p_reference
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'unknown_reference');
  END IF;

  -- verify-payment passes the signed-in user; the webhook passes NULL.
  IF p_user_id IS NOT NULL AND v_intent.user_id <> p_user_id THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'wrong_user');
  END IF;

  IF v_intent.status = 'paid' THEN
    SELECT balance INTO v_balance FROM public.coin_balances WHERE user_id = v_intent.user_id;
    RETURN jsonb_build_object('ok', true, 'already', true,
                              'coins', v_intent.coins, 'balance', v_balance);
  END IF;

  -- What Paystack says was paid must cover what we asked for.
  IF p_paid_kobo IS NULL OR p_paid_kobo < (v_intent.amount_ngn::bigint * 100) THEN
    UPDATE public.payment_intents
       SET status = 'failed',
           paid_amount_kobo = p_paid_kobo,
           failure_reason = 'amount_mismatch'
     WHERE id = v_intent.id;
    RETURN jsonb_build_object('ok', false, 'reason', 'amount_mismatch');
  END IF;

  PERFORM public.credit_coins(
    v_intent.user_id,
    v_intent.coins,
    'topup'::public.coin_transaction_type,
    'paystack:' || p_reference,
    p_reference
  );

  UPDATE public.payment_intents
     SET status = 'paid',
         paid_amount_kobo = p_paid_kobo,
         paid_at = now(),
         failure_reason = NULL
   WHERE id = v_intent.id;

  SELECT balance INTO v_balance FROM public.coin_balances WHERE user_id = v_intent.user_id;

  RETURN jsonb_build_object('ok', true, 'already', false,
                            'coins', v_intent.coins, 'balance', v_balance,
                            'user_id', v_intent.user_id);
END;
$$;

-- ───────────────────────────────────────────────────────────────
-- claim_one_time_reward
--   Each reward can be claimed once per person. The advisory lock
--   serialises two simultaneous taps from the same account.
-- ───────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.claim_one_time_reward(
  p_user_id uuid,
  p_reason  text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_coins integer;
  v_type  text;
  v_label text;
BEGIN
  IF p_reason = 'pwa_install' THEN
    v_coins := 20; v_type := 'reward_pwa_install'; v_label := 'Bonus for installing the app';
  ELSIF p_reason = 'onboarding_complete' THEN
    v_coins := 70; v_type := 'reward_onboarding_complete'; v_label := 'Bonus for completing your business profile';
  ELSE
    RETURN jsonb_build_object('awarded', false, 'reason', 'invalid_reason');
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':' || v_type, 0));

  IF EXISTS (
    SELECT 1 FROM public.coin_transactions
    WHERE user_id = p_user_id AND type::text = v_type
  ) THEN
    RETURN jsonb_build_object('awarded', false, 'already_claimed', true);
  END IF;

  PERFORM public.credit_coins(p_user_id, v_coins, v_type::public.coin_transaction_type, v_label, NULL);

  RETURN jsonb_build_object('awarded', true, 'coins', v_coins);
END;
$$;

-- Server-only. These move money, so the browser must never call them.
REVOKE ALL ON FUNCTION public.credit_payment_intent(text, bigint, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_one_time_reward(uuid, text)         FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.credit_payment_intent(text, bigint, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_one_time_reward(uuid, text)         TO service_role;
