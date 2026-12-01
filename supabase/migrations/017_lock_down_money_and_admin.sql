-- ═══════════════════════════════════════════════════════════════════════
-- 017_lock_down_money_and_admin.sql
--
-- WHY
--   Anyone holding the public (anon) key that ships in the browser could:
--     * call SECURITY DEFINER functions directly:
--         credit_coins / admin_grant_coins  -> give themselves coins
--         deduct_coins(p_amount => -N)      -> "deduct" a negative number = mint coins
--         create_super_admin(email, name)   -> make their own account a super admin
--         refund_coins, activate_annual_plan, allocate_monthly_coins, ...
--     * read and write money tables straight through the REST API, because
--       "ALL / public / USING true" policies were created for the service role
--       (which bypasses RLS anyway) but apply to every visitor:
--         coin_balances, coin_transactions, milestones, subscriptions,
--         referrals, waitlist (signup list, with emails), notifications (insert),
--         profiles (insert)
--
--   An evidence check before writing this found no sign it has been abused:
--   one admin (the owner), zero negative "deductions", every balance equal to
--   the sum of its ledger.
--
-- WHAT THIS DOES
--   1. Every SECURITY DEFINER function in public becomes callable by the server
--      (service_role) only. The one exception is get_profile_completeness, a
--      read-only score the dashboard asks for about the signed-in person.
--   2. Drops the always-true policies. service_role bypasses RLS, so the server
--      keeps full access; browsers lose it.
--   3. Browsers keep what they legitimately need:
--        read own balance / ledger / milestones / notifications / subscription
--        mark own notifications read or delete them
--        flip the "celebration shown" flag on own milestones (two columns only)
--   4. Removes default table grants from anon on sensitive tables, and write
--      grants from authenticated on the money tables (defence in depth).
--   5. Future functions are no longer callable by the browser by default.
--
-- ORDER OF OPERATIONS (important)
--   a. Apply 016_payment_intents_and_rewards.sql
--   b. Deploy the code in this branch (it calls deduct_* and provision_free_plan
--      through the server key instead of the signed-in user's key)
--   c. THEN apply this file.
--   Applying it before (b) makes coin deductions fail for everyone.
--
-- ROLLBACK
--   GRANT EXECUTE ON FUNCTION <name>(<args>) TO anon, authenticated;   -- per function
--   and recreate the dropped policies from the list in section 2 below.
-- ═══════════════════════════════════════════════════════════════════════


-- ───────────────────────────────────────────────────────────────────────
-- 1. Functions: server only
-- ───────────────────────────────────────────────────────────────────────
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prokind = 'f'
      AND p.prosecdef
      AND p.proname <> 'get_profile_completeness'
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', r.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', r.sig);
  END LOOP;
END $$;

-- The dashboard asks for the signed-in person's profile score from the browser.
REVOKE ALL ON FUNCTION public.get_profile_completeness(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_profile_completeness(uuid) TO authenticated, service_role;

-- New functions created by migrations are private until someone grants them on purpose.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;


-- ───────────────────────────────────────────────────────────────────────
-- 2. Policies: drop the "always true" ones
--    (service_role bypasses RLS, so none of these were needed for the server)
-- ───────────────────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "Service role manages coin balances"      ON public.coin_balances;
DROP POLICY IF EXISTS "Service role manages coin transactions"  ON public.coin_transactions;
DROP POLICY IF EXISTS "Service role manages milestones"         ON public.milestones;
DROP POLICY IF EXISTS "Service role manages subscriptions"      ON public.subscriptions;
DROP POLICY IF EXISTS "Service role manages referrals"          ON public.referrals;
DROP POLICY IF EXISTS "Service role manages waitlist"           ON public.waitlist;
DROP POLICY IF EXISTS "Service role can create notifications"   ON public.notifications;
DROP POLICY IF EXISTS "Service role can insert profile"         ON public.profiles;
-- (profiles keeps "Users can insert own profile": auth.uid() = id)

-- Notifications: people can read, mark read and delete their own, but not create them.
DROP POLICY IF EXISTS "Users can manage own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users read own notifications"       ON public.notifications;
DROP POLICY IF EXISTS "Users update own notifications"     ON public.notifications;
DROP POLICY IF EXISTS "Users delete own notifications"     ON public.notifications;
CREATE POLICY "Users read own notifications"   ON public.notifications FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users update own notifications" ON public.notifications FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own notifications" ON public.notifications FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Milestones: people can mark their own celebration as shown (column grant below limits it).
DROP POLICY IF EXISTS "Users update own milestones" ON public.milestones;
CREATE POLICY "Users update own milestones" ON public.milestones FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);


-- ───────────────────────────────────────────────────────────────────────
-- 3. Table privileges (defence in depth, on top of RLS)
-- ───────────────────────────────────────────────────────────────────────
-- Never anything for the anonymous key on these.
REVOKE ALL ON public.coin_balances, public.coin_transactions, public.milestones,
              public.notifications, public.subscriptions, public.referrals,
              public.admin_profiles, public.email_otps
  FROM anon;

-- Server-only tables.
REVOKE ALL ON public.admin_profiles, public.email_otps FROM authenticated;

-- Money: read your own, change nothing.
REVOKE ALL ON public.coin_balances, public.coin_transactions FROM authenticated;
GRANT SELECT ON public.coin_balances, public.coin_transactions TO authenticated;

-- Subscriptions and referrals: read your own (RLS), change nothing.
REVOKE ALL ON public.subscriptions, public.referrals FROM authenticated;
GRANT SELECT ON public.subscriptions, public.referrals TO authenticated;

-- Milestones: read, and flip the celebration flag only.
REVOKE ALL ON public.milestones FROM authenticated;
GRANT SELECT ON public.milestones TO authenticated;
GRANT UPDATE (celebration_shown, celebrated_at) ON public.milestones TO authenticated;

-- Notifications: read, mark read, delete. No creating.
REVOKE ALL ON public.notifications FROM authenticated;
GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated;

-- The signup list is read and written by the server only.
REVOKE SELECT, UPDATE, DELETE ON public.waitlist FROM anon, authenticated;
