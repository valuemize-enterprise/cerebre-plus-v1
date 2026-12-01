-- ═══════════════════════════════════════════════════════════════════════
-- 021_close_public_share_reads.sql
--
-- WHY
--   Two policies let anyone holding the public (browser) key list data:
--     generations  "Public can view shared generations"   (share_token IS NOT NULL)
--     share_tokens "Public can read active share tokens"  (is_active and not expired)
--   A share link is a secret: whoever has the link can read that one result.
--   With those policies, anyone could ask the database for EVERY shared result
--   and EVERY live link at once, including the owner's id and inputs.
--   Nothing is exposed today (no links have ever been created), so this closes
--   the door before the first customer shares something.
--
--   Also, signed-in users could write share_tokens rows directly. That allowed
--   pointing a link they own at someone else's result (a link row with their
--   user_id and another person's generation_id). Links are now created only by
--   the server, which checks ownership first.
--
-- WHAT CHANGES
--   - The public page /shared/<token> reads through the server (app code in the
--     same PR), one exact token at a time, checking is_active, expiry, that the
--     link and the result have the same owner, and that the result is finished.
--   - anon (signed-out) can no longer touch generations or share_tokens at all.
--   - Signed-in users can still see their own share links and results, but can
--     no longer insert, update or delete share_tokens directly.
--
-- ORDER OF OPERATIONS
--   Deploy the app code first, then apply this. The code works with the old
--   policies and the new ones.
--
-- ROLLBACK
--   CREATE POLICY "Public can view shared generations" ON public.generations
--     FOR SELECT TO public USING (share_token IS NOT NULL);
--   CREATE POLICY "Public can read active share tokens" ON public.share_tokens
--     FOR SELECT TO public USING (is_active = true AND (expires_at IS NULL OR expires_at > now()));
--   GRANT ALL ON public.generations, public.share_tokens TO anon;
--   GRANT INSERT, UPDATE, DELETE ON public.share_tokens TO authenticated;
-- ═══════════════════════════════════════════════════════════════════════

DROP POLICY IF EXISTS "Public can view shared generations"   ON public.generations;
DROP POLICY IF EXISTS "Public can read active share tokens"  ON public.share_tokens;

-- Replace "manage own" (which allowed writes) with read-only for the owner.
DROP POLICY IF EXISTS "Users can manage own share tokens" ON public.share_tokens;
DROP POLICY IF EXISTS "Users can view own share tokens"   ON public.share_tokens;
CREATE POLICY "Users can view own share tokens"
  ON public.share_tokens FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

REVOKE ALL ON public.share_tokens FROM anon;
REVOKE ALL ON public.generations  FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.share_tokens FROM authenticated;

NOTIFY pgrst, 'reload schema';
