-- ═══════════════════════════════════════════════════════════════
-- Migration 015 — Partner Network (banks, associations, SME networks)
--
-- Lets an organisation bring its SME network onto Cerebre Plus with:
--   • a co-branded join link  (/p/<slug>)
--   • optional invite codes   (bulk CSV → one personal link per person)
--   • optional email-domain gating (e.g. staff or members only)
--   • a sponsored coin pool   (partner pays; members get bonus coins)
--   • an aggregate-only report (no personal data leaves the platform)
--
-- Safe to run more than once. Additive only — nothing existing is changed
-- except two nullable columns on profiles.
-- ═══════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────
-- 0. New coin transaction type, so partner grants show up on their own
--    in the admin coins page and in reports.
-- ─────────────────────────────────────────────────────────────
ALTER TYPE public.coin_transaction_type ADD VALUE IF NOT EXISTS 'partner_bonus';

-- ─────────────────────────────────────────────────────────────
-- 1. PARTNERS
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.partners (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug               TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  name               TEXT NOT NULL,
  partner_type       TEXT NOT NULL DEFAULT 'other'
                     CHECK (partner_type IN ('bank','fintech','association','cooperative','ngo','corporate','media','other')),
  logo_url           TEXT,
  brand_color        TEXT DEFAULT '#E09818',
  headline           TEXT,                 -- landing page headline override
  welcome_message    TEXT,                 -- short note shown on landing + signup
  contact_name       TEXT,
  contact_email      TEXT,

  -- Sponsored coins
  bonus_coins        INTEGER NOT NULL DEFAULT 0 CHECK (bonus_coins >= 0 AND bonus_coins <= 1000),
  coin_pool          INTEGER NOT NULL DEFAULT 0 CHECK (coin_pool >= 0),
  coin_pool_total    INTEGER NOT NULL DEFAULT 0 CHECK (coin_pool_total >= 0),

  -- Access rules
  require_invite     BOOLEAN NOT NULL DEFAULT false,
  allowed_domains    TEXT[]  NOT NULL DEFAULT '{}',   -- e.g. {'firstbanknigeria.com'}; empty = anyone with the link
  starts_at          TIMESTAMPTZ,
  ends_at            TIMESTAMPTZ,
  is_active          BOOLEAN NOT NULL DEFAULT true,

  -- Read-only reporting portal: /partner/<report_token>
  report_token       TEXT NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text, '-', ''),

  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────────────────────────
-- 2. INVITES (one row per person; bulk-loaded from CSV)
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.partner_invites (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id   UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  email        TEXT,
  name         TEXT,
  code         TEXT NOT NULL UNIQUE,
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','claimed','revoked')),
  claimed_by   UUID,
  claimed_at   TIMESTAMPTZ,
  emailed_at   TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_partner_invites_partner ON public.partner_invites(partner_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS uq_partner_invites_email
  ON public.partner_invites(partner_id, lower(email)) WHERE email IS NOT NULL;

-- ─────────────────────────────────────────────────────────────
-- 3. MEMBERS (who joined through which partner)
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.partner_members (
  partner_id           UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  user_id              UUID NOT NULL,
  source               TEXT NOT NULL DEFAULT 'link' CHECK (source IN ('link','invite','domain')),
  bonus_coins_granted  INTEGER NOT NULL DEFAULT 0,
  joined_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (partner_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_partner_members_user ON public.partner_members(user_id);

-- ─────────────────────────────────────────────────────────────
-- 4. PROFILE LINK (denormalised so AI + UI need no extra query)
-- ─────────────────────────────────────────────────────────────
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS partner_id   UUID;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS partner_name TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS partner_type TEXT;

-- ─────────────────────────────────────────────────────────────
-- 5. RLS — service role only, except a user can see their own membership
-- ─────────────────────────────────────────────────────────────
ALTER TABLE public.partners        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_members ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='partner_members' AND policyname='partner_members_select_own') THEN
    CREATE POLICY partner_members_select_own ON public.partner_members
      FOR SELECT USING (auth.uid() = user_id);
  END IF;
END $$;

-- ─────────────────────────────────────────────────────────────
-- 6. CLAIM — the single entry point. Idempotent and race-safe.
--    Called by the app (service role) right after email verification.
--    Returns jsonb: { ok, reason?, partner_name?, bonus? }
-- ─────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.claim_partner_membership(
  p_user_id UUID,
  p_slug    TEXT,
  p_code    TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_partner  public.partners%ROWTYPE;
  v_email    TEXT;
  v_domain   TEXT;
  v_invite   public.partner_invites%ROWTYPE;
  v_source   TEXT := 'link';
  v_bonus    INTEGER := 0;
  v_rows     INTEGER;
BEGIN
  SELECT * INTO v_partner FROM public.partners WHERE slug = lower(trim(p_slug));
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_found');
  END IF;

  -- Already a member? Done (idempotent).
  IF EXISTS (SELECT 1 FROM public.partner_members WHERE partner_id = v_partner.id AND user_id = p_user_id) THEN
    RETURN jsonb_build_object('ok', true, 'already', true, 'partner_name', v_partner.name, 'bonus', 0);
  END IF;

  IF NOT v_partner.is_active
     OR (v_partner.starts_at IS NOT NULL AND v_partner.starts_at > NOW())
     OR (v_partner.ends_at   IS NOT NULL AND v_partner.ends_at   < NOW()) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'closed', 'partner_name', v_partner.name);
  END IF;

  SELECT lower(email) INTO v_email FROM auth.users WHERE id = p_user_id;
  v_domain := split_part(COALESCE(v_email, ''), '@', 2);

  -- Invite code (locks the row so two people cannot use one code)
  IF p_code IS NOT NULL AND length(trim(p_code)) > 0 THEN
    SELECT * INTO v_invite FROM public.partner_invites
     WHERE partner_id = v_partner.id AND code = upper(trim(p_code)) AND status = 'pending'
     FOR UPDATE;
    IF FOUND THEN v_source := 'invite'; END IF;
  END IF;

  -- Access rules
  IF v_source <> 'invite' THEN
    IF v_partner.require_invite THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'invite_required', 'partner_name', v_partner.name);
    END IF;
    IF array_length(v_partner.allowed_domains, 1) IS NOT NULL THEN
      IF NOT (v_domain = ANY (SELECT lower(d) FROM unnest(v_partner.allowed_domains) d)) THEN
        RETURN jsonb_build_object('ok', false, 'reason', 'domain_not_allowed', 'partner_name', v_partner.name);
      END IF;
      v_source := 'domain';
    END IF;
  END IF;

  -- Sponsored bonus: take from the pool atomically; if the pool is empty the
  -- member still joins, just without the extra coins (never blocks signup).
  IF v_partner.bonus_coins > 0 THEN
    UPDATE public.partners
       SET coin_pool = coin_pool - v_partner.bonus_coins, updated_at = NOW()
     WHERE id = v_partner.id AND coin_pool >= v_partner.bonus_coins;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows = 1 THEN
      v_bonus := v_partner.bonus_coins;
      PERFORM public.credit_coins(
        p_user_id, v_bonus, 'partner_bonus',
        v_partner.name || ' welcome bonus', v_partner.id::text
      );
    END IF;
  END IF;

  INSERT INTO public.partner_members (partner_id, user_id, source, bonus_coins_granted)
  VALUES (v_partner.id, p_user_id, v_source, v_bonus)
  ON CONFLICT DO NOTHING;

  IF v_source = 'invite' THEN
    UPDATE public.partner_invites
       SET status = 'claimed', claimed_by = p_user_id, claimed_at = NOW()
     WHERE id = v_invite.id;
  END IF;

  UPDATE public.profiles
     SET partner_id = v_partner.id, partner_name = v_partner.name, partner_type = v_partner.partner_type
   WHERE id = p_user_id;

  RETURN jsonb_build_object('ok', true, 'partner_name', v_partner.name, 'bonus', v_bonus);
END;
$$;

REVOKE ALL ON FUNCTION public.claim_partner_membership(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_partner_membership(UUID, TEXT, TEXT) TO service_role;

-- ─────────────────────────────────────────────────────────────
-- 7. REPORT — aggregates only. No names, emails or content.
-- ─────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.partner_report(p_partner_id UUID)
RETURNS JSONB
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
  WITH m AS (
    SELECT pm.user_id, pm.joined_at, pm.bonus_coins_granted FROM public.partner_members pm WHERE pm.partner_id = p_partner_id
  ),
  g AS (
    SELECT gen.user_id, gen.tool_id, gen.coins_deducted, gen.created_at
      FROM public.generations gen JOIN m ON m.user_id = gen.user_id
     WHERE gen.status = 'completed'
  )
  SELECT jsonb_build_object(
    'members',          (SELECT count(*) FROM m),
    'joined_7d',        (SELECT count(*) FROM m WHERE joined_at > NOW() - INTERVAL '7 days'),
    'onboarded',        (SELECT count(*) FROM m JOIN public.profiles p ON p.id = m.user_id WHERE p.onboarding_complete),
    'activated',        (SELECT count(DISTINCT user_id) FROM g),
    'active_30d',       (SELECT count(DISTINCT user_id) FROM g WHERE created_at > NOW() - INTERVAL '30 days'),
    'generations',      (SELECT count(*) FROM g),
    'coins_used',       (SELECT COALESCE(sum(coins_deducted), 0) FROM g),
    'bonus_coins_given',(SELECT COALESCE(sum(bonus_coins_granted), 0) FROM m),
    'top_tools',        (SELECT COALESCE(jsonb_agg(t), '[]'::jsonb) FROM (
                           SELECT tool_id, count(*) AS runs FROM g GROUP BY tool_id ORDER BY runs DESC LIMIT 5) t),
    'weekly_joins',     (SELECT COALESCE(jsonb_agg(w ORDER BY w.week), '[]'::jsonb) FROM (
                           SELECT date_trunc('week', joined_at)::date AS week, count(*) AS joins
                             FROM m GROUP BY 1 ORDER BY 1 DESC LIMIT 8) w)
  );
$$;

REVOKE ALL ON FUNCTION public.partner_report(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.partner_report(UUID) TO service_role;

COMMENT ON TABLE public.partners IS 'Organisations (banks, associations, SME networks) that onboard members via a co-branded link. See docs/PARTNERS.md';
