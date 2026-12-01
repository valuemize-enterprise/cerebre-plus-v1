-- ═══════════════════════════════════════════════════════════════════════
-- 019_performance_and_function_hardening.sql
--
-- WHY (from the Supabase security + performance advisors, after 016-018)
--   1. get_profile_completeness(uuid) is callable by signed-in users and also
--      WRITES to the profile it is given. Any signed-in user who knew another
--      user's id could trigger a write to that person's profile.
--   2. admin_grant_coins(uuid, ...) is a second copy of the function that
--      references columns that do not exist (profiles.coins, coin_transactions.
--      reason / granted_by). It cannot work and nothing calls it. The admin
--      panel uses the email version.
--   3. 8 foreign keys had no covering index.
--   4. referrals had two identical indexes.
--   5. subscriptions and referrals had duplicate "read my own row" policies,
--      and referrals had an always-false service_all policy (service_role
--      bypasses RLS anyway, same reason 017 dropped the others).
--   6. 49 policies call auth.uid() / auth.role() directly, so Postgres
--      re-evaluates it for every row. Wrapping it as (select auth.uid()) makes
--      it evaluate once per query. Same meaning, faster at scale.
--
-- NOT TOUCHED ON PURPOSE
--   The "unused index" list (traffic is still small, so "unused" means little),
--   and policies that are different on purpose (e.g. shared generations).
--
-- ROLLBACK
--   Indexes / duplicate index:  DROP INDEX / CREATE INDEX idx_referrals_referred_user ON public.referrals (referred_user_id);
--   Policies:  recreate the dropped ones from section 5; section 6 is a pure rewrite (replace "(select auth.uid())" with "auth.uid()").
--   admin_grant_coins(uuid...): definition is kept in the comment at section 2.
-- ═══════════════════════════════════════════════════════════════════════


-- ───────────────────────────────────────────────────────────────────────
-- 1. get_profile_completeness: only for yourself (server key may do any user)
-- ───────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_profile_completeness(p_user_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_profile          RECORD;
  v_score            INTEGER := 0;
  v_max_score        INTEGER := 100;
BEGIN
  -- Signed-in callers may only score their own profile. The server key has no
  -- auth.uid(), so server-side callers are unaffected.
  IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'You can only check your own profile' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id;

  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  -- Business basics (40 points total)
  IF v_profile.business_name IS NOT NULL AND length(trim(v_profile.business_name)) > 0   THEN v_score := v_score + 10; END IF;
  IF v_profile.industry IS NOT NULL AND length(trim(v_profile.industry)) > 0             THEN v_score := v_score + 5;  END IF;
  IF v_profile.city IS NOT NULL AND length(trim(v_profile.city)) > 0                     THEN v_score := v_score + 5;  END IF;
  IF v_profile.description IS NOT NULL AND length(trim(v_profile.description)) > 20      THEN v_score := v_score + 10; END IF;
  IF v_profile.target_customer IS NOT NULL AND length(trim(v_profile.target_customer)) > 10 THEN v_score := v_score + 10; END IF;

  -- Contact (20 points)
  IF v_profile.whatsapp IS NOT NULL AND length(trim(v_profile.whatsapp)) > 0             THEN v_score := v_score + 10; END IF;
  IF v_profile.phone IS NOT NULL AND length(trim(v_profile.phone)) > 0                   THEN v_score := v_score + 5;  END IF;
  IF v_profile.email_contact IS NOT NULL AND length(trim(v_profile.email_contact)) > 0   THEN v_score := v_score + 5;  END IF;

  -- Brand (15 points)
  IF v_profile.brand_voice IS NOT NULL                                                    THEN v_score := v_score + 5;  END IF;
  IF v_profile.unique_advantage IS NOT NULL AND length(trim(v_profile.unique_advantage)) > 10 THEN v_score := v_score + 5; END IF;
  IF v_profile.primary_cta IS NOT NULL AND length(trim(v_profile.primary_cta)) > 0       THEN v_score := v_score + 5;  END IF;

  -- Social proof (10 points)
  IF v_profile.social_proof IS NOT NULL AND length(trim(v_profile.social_proof)) > 5     THEN v_score := v_score + 10; END IF;

  -- Social media (15 points)
  IF v_profile.instagram IS NOT NULL AND length(trim(v_profile.instagram)) > 0           THEN v_score := v_score + 5;  END IF;
  IF v_profile.facebook IS NOT NULL AND length(trim(v_profile.facebook)) > 0             THEN v_score := v_score + 5;  END IF;
  IF v_profile.logo_url IS NOT NULL AND length(trim(v_profile.logo_url)) > 0             THEN v_score := v_score + 5;  END IF;

  -- Cap at 100
  v_score := LEAST(v_score, v_max_score);

  UPDATE public.profiles
  SET profile_completeness_score = v_score,
      updated_at = NOW()
  WHERE id = p_user_id;

  RETURN v_score;
END;
$function$;


-- ───────────────────────────────────────────────────────────────────────
-- 2. Drop the broken duplicate admin_grant_coins(uuid, ...)
--    Its body, kept for rollback:
--      UPDATE public.profiles SET coins = coins + p_amount WHERE id = p_user_id;
--      INSERT INTO public.coin_transactions (user_id, amount, type, reason, granted_by)
--        VALUES (p_user_id, p_amount, 'admin_grant', p_reason, p_granted_by);
-- ───────────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.admin_grant_coins(uuid, integer, text, text);


-- ───────────────────────────────────────────────────────────────────────
-- 3. Indexes for foreign keys
-- ───────────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_admin_profiles_invited_by      ON public.admin_profiles (invited_by);
CREATE INDEX IF NOT EXISTS idx_content_ideas_cache_user_id    ON public.content_ideas_cache (user_id);
CREATE INDEX IF NOT EXISTS idx_feedback_reactions_user_id     ON public.feedback_reactions (user_id);
CREATE INDEX IF NOT EXISTS idx_insights_cache_user_id         ON public.insights_cache (user_id);
CREATE INDEX IF NOT EXISTS idx_share_tokens_generation_id     ON public.share_tokens (generation_id);
CREATE INDEX IF NOT EXISTS idx_sme_club_progress_session_id   ON public.sme_club_progress (session_id);
CREATE INDEX IF NOT EXISTS idx_team_members_member_id         ON public.team_members (member_id);
CREATE INDEX IF NOT EXISTS idx_waitlist_user_id               ON public.waitlist (user_id);


-- ───────────────────────────────────────────────────────────────────────
-- 4. Duplicate index (identical to idx_referrals_referred_user_id)
-- ───────────────────────────────────────────────────────────────────────
DROP INDEX IF EXISTS public.idx_referrals_referred_user;


-- ───────────────────────────────────────────────────────────────────────
-- 5. Duplicate policies
--    keep subscriptions."users_read_own_subscription" and referrals."referrer_read_own"
-- ───────────────────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "Users can view own subscriptions" ON public.subscriptions;
DROP POLICY IF EXISTS "Users can view own referrals"     ON public.referrals;
DROP POLICY IF EXISTS "service_all"                      ON public.referrals;


-- ───────────────────────────────────────────────────────────────────────
-- 6. Evaluate auth.uid() / auth.role() / auth.jwt() once per query, not per row
-- ───────────────────────────────────────────────────────────────────────
DO $$
DECLARE
  p        record;
  new_qual text;
  new_chk  text;
  clauses  text;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public'
  LOOP
    new_qual := NULL;
    new_chk  := NULL;
    clauses  := '';

    IF p.qual IS NOT NULL
       AND p.qual ~ 'auth\.(uid|role|jwt)\(\)'
       AND p.qual !~* '\(\s*select\s+auth\.' THEN
      new_qual := regexp_replace(p.qual, 'auth\.(uid|role|jwt)\(\)', '(select auth.\1())', 'g');
      clauses  := clauses || format(' USING (%s)', new_qual);
    END IF;

    IF p.with_check IS NOT NULL
       AND p.with_check ~ 'auth\.(uid|role|jwt)\(\)'
       AND p.with_check !~* '\(\s*select\s+auth\.' THEN
      new_chk := regexp_replace(p.with_check, 'auth\.(uid|role|jwt)\(\)', '(select auth.\1())', 'g');
      clauses := clauses || format(' WITH CHECK (%s)', new_chk);
    END IF;

    IF clauses <> '' THEN
      EXECUTE format('ALTER POLICY %I ON %I.%I%s', p.policyname, p.schemaname, p.tablename, clauses);
    END IF;
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
