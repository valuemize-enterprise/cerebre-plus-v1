-- ═══════════════════════════════════════════════════════════════════════
-- 020_protect_profile_privileged_columns.sql
--
-- WHY
--   1. Signed-in users can update their own profile row straight through the
--      public API (that is how the profile page saves). The grant covers the
--      whole row, so a user could also set the columns that mean something to
--      the business, for example:
--        sme_club_override  -> self-grant SME Club access
--        partner_id/_name/_type -> attach themselves to a partner network
--                                  without an invite or email-domain check
--        plan_tier, founding_member, referred_by, email_verified_at
--      None of the app's browser or signed-in-user code writes these. Only the
--      server (service role) and two SECURITY DEFINER functions do.
--   2. waitlist still had a "Public can join waitlist" INSERT policy with
--      check (true). The waitlist is closed and its page redirects to signup;
--      the API route writes with the service role. Nothing needs public insert.
--
-- HOW (1) WORKS
--   A BEFORE UPDATE trigger puts the old value back for those eight columns
--   when the caller is a plain signed-in/anonymous session (current_user is
--   'authenticated' or 'anon'). It does not raise an error, so a client that
--   happens to send the whole row back unchanged keeps working. Server code
--   (service_role), the SQL editor (postgres) and SECURITY DEFINER functions
--   (owner = postgres) are not affected.
--
-- NOT TOUCHED ON PURPOSE
--   profile_completeness_score, onboarding_complete, free_tool_used: the
--   profile page and onboarding write these themselves and none of them
--   grants anything on its own (rewards are claimed once, server-side).
--
-- ROLLBACK
--   DROP TRIGGER trg_protect_profile_privileged_columns ON public.profiles;
--   DROP FUNCTION public.protect_profile_privileged_columns();
--   waitlist: CREATE POLICY "Public can join waitlist" ON public.waitlist FOR INSERT TO public WITH CHECK (true);
--             GRANT INSERT ON public.waitlist TO anon, authenticated;
-- ═══════════════════════════════════════════════════════════════════════


-- ───────────────────────────────────────────────────────────────────────
-- 1. Keep privileged profile columns out of reach of direct user edits
-- ───────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_columns()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    NEW.plan_tier         := OLD.plan_tier;
    NEW.founding_member   := OLD.founding_member;
    NEW.partner_id        := OLD.partner_id;
    NEW.partner_name      := OLD.partner_name;
    NEW.partner_type      := OLD.partner_type;
    NEW.sme_club_override := OLD.sme_club_override;
    NEW.email_verified_at := OLD.email_verified_at;
    NEW.referred_by       := OLD.referred_by;
  END IF;
  RETURN NEW;
END;
$function$;

-- Trigger functions are never called directly; keep them off the public API.
REVOKE ALL ON FUNCTION public.protect_profile_privileged_columns() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_protect_profile_privileged_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_privileged_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_privileged_columns();


-- ───────────────────────────────────────────────────────────────────────
-- 2. Close the public insert on the (closed) waitlist
-- ───────────────────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "Public can join waitlist" ON public.waitlist;
REVOKE INSERT ON public.waitlist FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';
