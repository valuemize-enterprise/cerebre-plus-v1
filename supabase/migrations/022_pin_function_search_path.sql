-- ═══════════════════════════════════════════════════════════════════════
-- 022_pin_function_search_path.sql
--
-- WHY
--   The Supabase security advisor flagged 24 functions in `public` that do not
--   pin their search_path ("function_search_path_mutable"). A function without
--   a pinned search_path looks up unqualified table and function names using
--   whatever search_path the caller has, which is how a malicious schema or
--   temp object could shadow a real one. Most of these are SECURITY DEFINER
--   (they run with the owner's rights), so the risk is worth closing even
--   though only the server calls them today.
--
-- WHAT
--   Pins every function in `public` that has no search_path to
--   `public, extensions, pg_temp`:
--     public      the app's own tables and functions
--     extensions  where Supabase keeps pgcrypto (crypt, gen_salt, ...)
--     pg_temp     last, so temp objects can never shadow real ones
--   Extension-owned functions (pg_trgm lives in public) are skipped.
--   This is the same name resolution a normal Supabase session already has,
--   so behaviour does not change.
--
-- CHECKED BEFORE APPLYING
--   Rolled-back dry-run: 24 functions altered, 0 left unpinned, six read-only
--   functions returned identical results before and after.
--
-- ROLLBACK
--   ALTER FUNCTION <name>(<args>) RESET search_path;   (per function)
-- ═══════════════════════════════════════════════════════════════════════

DO $$
DECLARE
  f record;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.prokind IN ('f', 'p')
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
      AND (p.proconfig IS NULL
           OR NOT EXISTS (SELECT 1 FROM unnest(p.proconfig) c WHERE c LIKE 'search_path=%'))
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public, extensions, pg_temp', f.sig);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
