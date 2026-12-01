-- ═══════════════════════════════════════════════════════════════════════
-- 018_lock_down_reporting_views.sql
--
-- WHY
--   Four reporting views were readable with the public (anon) key. Two of them
--   run with their owner's rights, so they ignore row-level security:
--     user_dashboard_summary  -> every user's business name, coin balance, coins
--                                spent, generations, referrals (64 rows visible)
--     club_member_totals      -> user ids with club points
--     tool_usage_stats, tool_rating_stats -> platform-wide aggregates
--   The app only ever reads them with the server (service role) key, so the
--   browser never needed access.
--
-- WHAT THIS DOES
--   Makes all four server-only. service_role keeps SELECT.
--
-- SAFE BECAUSE
--   Every read in the app goes through createAdminClient()
--   (admin/ratings, club/leaderboard); user_dashboard_summary and
--   tool_usage_stats are not read by the app at all.
--
-- ROLLBACK
--   GRANT SELECT ON public.<view> TO anon, authenticated;
-- ═══════════════════════════════════════════════════════════════════════

REVOKE ALL ON public.user_dashboard_summary FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.club_member_totals     FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.tool_usage_stats       FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.tool_rating_stats      FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.user_dashboard_summary TO service_role;
GRANT SELECT ON public.club_member_totals     TO service_role;
GRANT SELECT ON public.tool_usage_stats       TO service_role;
GRANT SELECT ON public.tool_rating_stats      TO service_role;
