'use client'
// ═══════════════════════════════════════════════════════════════
// /app/(dashboard)/dashboard/DashboardClient.tsx
// Interactive dashboard with all 8 sections.
// All state-driven logic lives here — server page is pure data.
// ═══════════════════════════════════════════════════════════════

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Coins, TrendingUp, Zap, MessageCircle, RefreshCw,
  Calendar, Star, ChevronRight, Copy, ExternalLink,
  AlertTriangle, Sparkles, Trophy, Flame, BarChart2,
  ArrowUpRight, CheckCircle2, Circle, Award, Clock,
  Lightbulb, Target, LayoutGrid, BookOpen,
} from 'lucide-react'
// canvas-confetti loaded dynamically on milestone events
// import confetti from 'canvas-confetti'

import { TOOL_REGISTRY, getTool, getToolsByCategory } from '@/lib/tools/registry'
import { useToast } from '@/components/ui/ModalToastSelect'
import { FreeToolWidget } from '@/components/dashboard/FreeToolWidget'
import Rating from '@/components/rating/rating'
import { ReferralBanner } from '@/components/shared/ReferralBanner'
import { QUICK_GOALS } from '@/lib/tools/quick-start'

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────

interface DashboardClientProps {
  user: { id: string; email: string; joinedAt: string }
  profile: Record<string, any> | null
  subscription: { planTier: string; renewalDate: string | null; daysToRenewal: number | null; status: string }
  coins: { balance: number; updatedAt: string | null }
  recentGenerations: Array<{ id: string; tool_id: string; tool_name: string; output: string; created_at: string; coin_cost: number }>
  notifications: Array<{ id: string; type: string; payload: any }>
  daysSinceJoin: number
  isEarlyMember: boolean
  isFoundingMember: boolean
}

// ─────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────

const NAVY = '#0B1F3A'
const GOLD = '#E09818'

const PLAN_COIN_LIMITS: Record<string, number> = {
  free: 70,
  starter: 150,
  growth: 700,
}

const PLAN_LABELS: Record<string, string> = {
  free: 'Free',
  starter: 'Starter',
  growth: 'Growth',
}

// Nigerian marketing moments. Dates are worked out for the year, so Easter and
// Black Friday land on the right day every year.
function easterSunday(year: number): Date {
  // Anonymous Gregorian algorithm
  const a = year % 19, b = Math.floor(year / 100), c = year % 100
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4), k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31) - 1
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(year, month, day)
}

function blackFriday(year: number): Date {
  // The Friday after the fourth Thursday of November
  const nov1 = new Date(year, 10, 1)
  const firstThu = 1 + ((4 - nov1.getDay() + 7) % 7)
  return new Date(year, 10, firstThu + 21 + 1)
}

function momentsFor(year: number) {
  return [
    { date: new Date(year, 0, 1),   name: 'New Year',         type: 'holiday',  offset: 7 },
    { date: new Date(year, 1, 14),  name: "Valentine's Day",  type: 'holiday',  offset: 7 },
    { date: easterSunday(year),     name: 'Easter',           type: 'holiday',  offset: 14 },
    { date: new Date(year, 4, 1),   name: "Workers' Day",     type: 'holiday',  offset: 3 },
    { date: new Date(year, 4, 27),  name: "Children's Day",   type: 'holiday',  offset: 7 },
    { date: new Date(year, 9, 1),   name: 'Independence Day', type: 'holiday',  offset: 7 },
    { date: blackFriday(year),      name: 'Black Friday',     type: 'commerce', offset: 14 },
    { date: new Date(year, 11, 25), name: 'Christmas',        type: 'holiday',  offset: 21 },
  ]
}

// Starter tool suggestions for new users
const STARTER_TOOLS = ['copy-brain', 'caption-craft', 'whatsapp-campaign-builder', 'strategy-brain']

// ─────────────────────────────────────────────────────────────
// GREETING (WAT time-aware)
// ─────────────────────────────────────────────────────────────

function getGreeting(name: string): { text: string; emoji: string } {
  const hour = new Date().toLocaleString('en-NG', {
    timeZone: 'Africa/Lagos',
    hour: 'numeric',
    hour12: false,
  })
  const h = parseInt(hour, 10)
  if (h < 12) return { text: `Good morning, ${name}`, emoji: '☀️' }
  if (h < 17) return { text: `Good afternoon, ${name}`, emoji: '🌤️' }
  return { text: `Good evening, ${name}`, emoji: '🌙' }
}

// ─────────────────────────────────────────────────────────────
// NEXT NIGERIAN MOMENT
// ─────────────────────────────────────────────────────────────

function getNextMoment() {
  const now = new Date()
  const year = now.getFullYear()
  const today = new Date(year, now.getMonth(), now.getDate())

  // Look at this year and next, so late December can see New Year
  const all = [...momentsFor(year), ...momentsFor(year + 1)]
  for (const m of all) {
    const diff = Math.round((m.date.getTime() - today.getTime()) / 86_400_000)
    if (diff >= 0 && diff <= m.offset) {
      return { name: m.name, daysAway: diff, type: m.type }
    }
  }

  // Salary week (last week of the month)
  const dayOfMonth = now.getDate()
  const daysInMonth = new Date(year, now.getMonth() + 1, 0).getDate()
  if (dayOfMonth >= daysInMonth - 6) {
    return { name: 'Salary Week', daysAway: daysInMonth - dayOfMonth, type: 'salary' }
  }

  const nextSalaryIn = daysInMonth - dayOfMonth
  if (nextSalaryIn <= 10) {
    return { name: 'Salary Week', daysAway: nextSalaryIn, type: 'upcoming_salary' }
  }

  return null
}

// ─────────────────────────────────────────────────────────────
// COIN WIDGET
// ─────────────────────────────────────────────────────────────

function CoinWidget({ balance, onTopUp }: { balance: number; onTopUp: () => void }) {
  // Cheapest everyday tools cost 15 coins, so that is the honest "runs left" yardstick.
  const runsLeft = Math.floor(balance / 15)
  const isCritical = balance < 15
  const isLow = balance >= 15 && balance < 45

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`
        relative overflow-hidden rounded-2xl p-5
        ${isCritical
          ? 'border-2 border-red-400/60 bg-red-950/30'
          : isLow
            ? 'border-2 border-amber-400/40 bg-amber-950/20'
            : 'border border-white/10 bg-white/5'}
      `}
    >
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-20 blur-2xl"
        style={{ background: isCritical ? '#ef4444' : GOLD }}
      />
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Coins className={`h-5 w-5 ${isCritical ? 'text-red-400' : 'text-[#E09818]'}`} />
            <span className="text-sm font-medium text-white/60">Your coins</span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className={`text-4xl font-black ${isCritical ? 'text-red-300' : 'text-white'}`}>
              {balance.toLocaleString()}
            </span>
            <span className="text-sm text-white/40">
              {runsLeft > 0 ? `enough for about ${runsLeft} ${runsLeft === 1 ? 'post or message' : 'posts or messages'}` : 'not enough for a new post yet'}
            </span>
          </div>
        </div>
        <button
          onClick={onTopUp}
          className="shrink-0 rounded-xl bg-[#E09818]/15 border border-[#E09818]/30 px-4 py-2.5 text-sm font-bold text-[#E09818] hover:bg-[#E09818]/25 transition-colors min-h-[44px]"
        >
          Get more coins
        </button>
      </div>
      <p className="mt-3 text-xs text-white/40">Your coins never expire. You only use them when you create something.</p>
      {(isCritical || isLow) && (
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-amber-500/10 px-3 py-2">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          <span className="text-xs text-amber-300">
            {isCritical ? 'You are almost out of coins. Top up so your marketing keeps going.' : 'Your coins are getting low. Top up when you are ready.'}
          </span>
        </div>
      )}
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────
// MARKETING MOMENT BANNER
// ─────────────────────────────────────────────────────────────

function MarketingMomentBanner({
  challenges,
  router,
}: {
  challenges: string[]
  router: ReturnType<typeof useRouter>
}) {
  const moment = getNextMoment()
  const dayOfMonth = new Date().getDate()
  const isSalaryWeek = dayOfMonth >= 25

  if (isSalaryWeek && (!moment || moment.type === 'upcoming_salary')) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex items-center gap-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3"
      >
        <span className="text-2xl">💰</span>
        <div className="flex-1">
          <p className="text-sm font-semibold text-amber-300">It's salary week</p>
          <p className="text-xs text-amber-300/70">Many of your customers have just been paid, so this is a good week to run an offer.</p>
        </div>
        <button
          onClick={() => router.push('/tools/promo-blast')}
          className="shrink-0 rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-500/30"
        >
          Write an offer →
        </button>
      </motion.div>
    )
  }

  if (moment && moment.type !== 'upcoming_salary') {
    const toolMap: Record<string, string> = {
      holiday: 'whatsapp-campaign-builder',
      commerce: 'promo-blast',
      salary: 'promo-blast',
    }
    const tool = toolMap[moment.type] || 'campaign-clock'

    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex items-center gap-3 rounded-xl border border-[#E09818]/30 bg-[#E09818]/10 px-4 py-3"
      >
        <span className="text-2xl">🗓️</span>
        <div className="flex-1">
          <p className="text-sm font-semibold text-[#E09818]">
            {moment.daysAway === 0 ? `${moment.name} is today!` : `${moment.name} in ${moment.daysAway} day${moment.daysAway === 1 ? '' : 's'}`}
          </p>
          <p className="text-xs text-[#E09818]/70">A good moment to send your customers an offer or a message.</p>
        </div>
        <button
          onClick={() => router.push(`/tools/${tool}`)}
          className="shrink-0 rounded-lg bg-[#E09818]/20 px-3 py-1.5 text-xs font-bold text-[#E09818] hover:bg-[#E09818]/30"
        >
          Write it now →
        </button>
      </motion.div>
    )
  }

  // Default: show top marketing challenge recommendation
  const challenge = challenges?.[0]
  if (challenge) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3"
      >
        <Target className="h-5 w-5 text-[#E09818] shrink-0" />
        <div className="flex-1">
          <p className="text-sm font-semibold text-white">Your top marketing challenge</p>
          <p className="text-xs text-white/50">{challenge}</p>
        </div>
        <button
          onClick={() => router.push('/tools/strategy-brain')}
          className="shrink-0 min-h-[40px] rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-xs font-bold text-white/70 hover:text-white hover:bg-white/10"
        >
          Fix it →
        </button>
      </motion.div>
    )
  }

  return null
}

// ─────────────────────────────────────────────────────────────
// START HERE — goal-first entry point for non-technical owners.
// Plain words, one tap, shows the coin cost up front.
// ─────────────────────────────────────────────────────────────

function StartHere({ router, balance, isNew }: { router: ReturnType<typeof useRouter>; balance: number; isNew: boolean }) {
  return (
    <section aria-labelledby="start-here">
      <h2 id="start-here" className="text-lg font-black text-white">
        {isNew ? 'Start here: what do you need today?' : 'What do you need today?'}
      </h2>
      <p className="mt-1 mb-3 text-sm text-white/50">
        {isNew ? 'Tap one. We fill in the rest from what we know about your business.' : 'Tap one. Your details are already filled in.'}
      </p>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
        {QUICK_GOALS.map(g => {
          const cost = getTool(g.toolId)?.coinCost
          const canAfford = cost === undefined || balance >= cost
          return (
            <button
              key={g.id}
              onClick={() => router.push(`/tools/${g.toolId}`)}
              className="flex min-h-[104px] flex-col items-start gap-1.5 rounded-2xl border border-white/10 bg-white/5 p-3.5 text-left transition-all hover:border-[#E09818]/40 hover:bg-white/10 active:scale-[0.98] sm:min-h-[120px] sm:p-4"
            >
              <span className="text-2xl leading-none sm:text-3xl" aria-hidden>{g.icon}</span>
              <span className="block text-[14px] font-bold leading-snug text-white sm:text-[15px]">{g.title}</span>
              <span className="hidden text-[13px] leading-snug text-white/50 sm:block">{g.sub}</span>
              {cost !== undefined && (
                <span className={`mt-auto text-xs font-semibold ${canAfford ? 'text-[#12D4B4]' : 'text-amber-300'}`}>
                  {canAfford ? `${cost} coins` : `Needs ${cost} coins`}
                </span>
              )}
            </button>
          )
        })}
      </div>
      <button onClick={() => router.push('/tools')} className="mt-2 text-sm font-semibold text-[#E09818] hover:underline min-h-[44px]">
        See all {TOOL_REGISTRY.length} tools →
      </button>
    </section>
  )
}

// ─────────────────────────────────────────────────────────────
// MAKE ANOTHER — one tap back into what they made last, details already in place
// ─────────────────────────────────────────────────────────────

function MakeAnother({
  last, router,
}: {
  last: DashboardClientProps['recentGenerations'][number]
  router: ReturnType<typeof useRouter>
}) {
  const tool = getTool(last.tool_id)
  if (!tool || (tool as any).externalRoute) return null
  return (
    <button
      onClick={() => router.push(`/tools/${tool.id}?again=${last.id}`)}
      className="flex min-h-[64px] w-full items-center gap-3 rounded-2xl border border-[#E09818]/30 bg-[#E09818]/10 px-4 py-3 text-left transition-all hover:bg-[#E09818]/15 active:scale-[0.99]"
    >
      <span className="text-2xl" aria-hidden>{tool.icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-white">Make another {tool.name}</span>
        <span className="block truncate text-xs text-white/60">Same details as last time. Change anything you like.</span>
      </span>
      <ArrowUpRight className="h-5 w-5 shrink-0 text-[#E09818]" />
    </button>
  )
}

// ─────────────────────────────────────────────────────────────
// QUICK ACTIONS (Mobile FAB / Desktop bar)
// ─────────────────────────────────────────────────────────────

const QUICK_ACTIONS = [
  { id: 'caption', icon: '✍️', label: 'Write a caption', toolId: 'caption-craft', href: '/tools/caption-craft', color: '#A855F7' },
  { id: 'today', icon: '📅', label: "Today's ideas", toolId: 'campaign-clock', href: '/ideas', color: '#3B82F6' },
  { id: 'whatsapp', icon: '💬', label: 'WhatsApp message', toolId: 'whatsapp-campaign-builder', href: '/tools/whatsapp-campaign-builder', color: '#25D366' },
  { id: 'repurpose', icon: '♻️', label: 'Repurpose content', toolId: 'recycle', href: '/history', color: '#F59E0B' },
]

function QuickActions({ router }: { router: ReturnType<typeof useRouter> }) {
  return (
    <div>
      <h2 className="mb-3 text-sm font-semibold text-white/50 uppercase tracking-wider">Quick actions</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {QUICK_ACTIONS.map((action) => (
          <button
            key={action.id}
            onClick={() => router.push(action.href)}
            className="flex flex-col items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-4 text-center transition-all hover:border-white/20 hover:bg-white/8 active:scale-[0.97]"
          >
            <span className="text-2xl">{action.icon}</span>
            <span className="text-xs font-medium text-white/70">{action.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// TOOL RECOMMENDATION CARDS
// ─────────────────────────────────────────────────────────────

function ToolRecommendations({
  profile,
  recentGenerations,
  coinBalance,
  router,
}: {
  profile: Record<string, any> | null
  recentGenerations: DashboardClientProps['recentGenerations']
  coinBalance: number
  router: ReturnType<typeof useRouter>
}) {
  // Determine recommended tools based on: unused tools + challenges
  const usedToolIds = new Set(recentGenerations.map((g) => g.tool_id))
  const challenges = profile?.marketing_challenges as string[] || []

  const challengeToolMap: Record<string, string[]> = {
    'not enough leads': ['lead-magnet-forge', 'funnel-builder', 'whatsapp-campaign-builder'],
    'social media': ['caption-craft', 'content-calendar', 'carousel-script-builder'],
    'sales conversion': ['sales-script-writer', 'follow-up-sequencer', 'pricing-narrator'],
    'brand awareness': ['brand-positioner', 'bio-builder', 'copy-brain'],
    'google visibility': ['local-seo-kit', 'keyword-hunter', 'website-copy-audit'],
    'customer retention': ['win-back-campaign', 'newsletter-ai', 'referral-program-builder'],
    'advertising roi': ['ad-pilot', 'budget-optimizer', 'retarget-engine'],
    'content creation': ['copy-brain', 'video-script-forge', 'blog-brain'],
  }

  // Build recommendation list
  let recommended: string[] = []
  for (const challenge of challenges) {
    const lower = challenge.toLowerCase()
    for (const [key, tools] of Object.entries(challengeToolMap)) {
      if (lower.includes(key) || key.includes(lower)) {
        recommended.push(...tools)
      }
    }
  }

  // Dedupe + filter already used + take 3
  const seen = new Set<string>()
  recommended = recommended
    .filter((id) => !usedToolIds.has(id) && !seen.has(id) && seen.add(id) !== undefined)
    .slice(0, 3)

  // Fallback: show popular tools the user hasn't used
  if (recommended.length < 3) {
    const fallbacks = ['strategy-brain', 'copy-brain', 'whatsapp-campaign-builder', 'caption-craft', 'ad-pilot']
    for (const id of fallbacks) {
      if (!usedToolIds.has(id) && !seen.has(id)) {
        recommended.push(id)
        seen.add(id)
        if (recommended.length >= 3) break
      }
    }
  }

  const tools = recommended.map((id) => getTool(id)).filter(Boolean) as NonNullable<ReturnType<typeof getTool>>[]
  const challengeLabel = challenges[0] || 'growing your business'

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white/50 uppercase tracking-wider">Recommended for you</h2>
        <button
          onClick={() => router.push('/tools')}
          className="inline-flex min-h-[40px] items-center text-xs text-[#E09818] hover:opacity-80"
        >
          See all tools →
        </button>
      </div>
      <p className="mb-3 text-xs text-white/50">
        Based on your challenge: <span className="text-white/50">{challengeLabel}</span>
      </p>
      <div className="space-y-2">
        {tools.map((tool, i) => {
          const canAfford = coinBalance >= tool.coinCost
          return (
            <motion.button
              key={tool.id}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.07 }}
              onClick={() => router.push(`/tools/${tool.id}`)}
              className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left transition-all hover:border-white/20 hover:bg-white/8 active:scale-[0.98]"
            >
              <span className="text-2xl shrink-0">{tool.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white">{tool.name}</p>
                <p className="text-xs text-white/40 truncate">{tool.tagline}</p>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <div className={`flex items-center gap-1 text-xs font-bold ${canAfford ? 'text-[#E09818]' : 'text-red-400'}`}>
                  <Coins className="h-3 w-3" />{tool.coinCost}
                </div>
                <span className="text-[10px] font-semibold text-[#E09818]/80">Run now →</span>
              </div>
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// RECENT GENERATIONS
// ─────────────────────────────────────────────────────────────

// Some tools save structured JSON. Show a readable line, never raw braces.
function previewOf(output: string): string {
  let text = output || ''
  const trimmed = text.trim()
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const found: string[] = []
      const walk = (v: any, depth = 0) => {
        if (found.length >= 1 || depth > 4 || v == null) return
        if (typeof v === 'string') { if (v.trim().length >= 20 && !/^https?:/.test(v)) found.push(v.trim()); return }
        if (Array.isArray(v)) { for (const x of v) walk(x, depth + 1); return }
        if (typeof v === 'object') { for (const x of Object.values(v)) walk(x, depth + 1) }
      }
      walk(JSON.parse(trimmed))
      if (found[0]) text = found[0]
    } catch { /* fall through to plain text */ }
  }
  text = text.replace(/#{1,6}\s/g, '').replace(/\*+/g, '').replace(/\s+/g, ' ').trim()
  return text.length > 110 ? text.slice(0, 110).trimEnd() + '…' : text
}

function RecentGenerations({
  generations,
  router,
}: {
  generations: DashboardClientProps['recentGenerations']
  router: ReturnType<typeof useRouter>
}) {
  const { toast } = useToast()

  const copyToClipboard = useCallback(async (text: string) => {
    try { await navigator.clipboard?.writeText(text) } catch { }
    toast({ type: 'success', title: 'Copied', description: 'Paste it into WhatsApp, Instagram or anywhere you like.' })
  }, [toast])

  const shareWhatsApp = useCallback((text: string) => {
    const encoded = encodeURIComponent(text.slice(0, 2000))
    window.open(`https://wa.me/?text=${encoded}`, '_blank')
  }, [])

  if (generations.length === 0) {
    return (
      <div>
        <h2 className="mb-3 text-sm font-semibold text-white/50 uppercase tracking-wider">Your recent work</h2>
        <div className="rounded-xl border border-dashed border-white/10 px-6 py-8 text-center">
          <Sparkles className="mx-auto mb-3 h-8 w-8 text-white/50" />
          <p className="text-sm font-medium text-white/60">Nothing created yet</p>
          <p className="mt-1 text-xs text-white/45">Your first result will appear here, ready to copy into WhatsApp or Instagram.</p>
          <button
            onClick={() => router.push('/tools')}
            className="mt-4 rounded-lg bg-[#E09818]/15 border border-[#E09818]/30 px-4 py-2 text-xs font-bold text-[#E09818] hover:bg-[#E09818]/25"
          >
            Pick a tool →
          </button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white/50 uppercase tracking-wider">Your recent work</h2>
        <button
          onClick={() => router.push('/history')}
          className="inline-flex min-h-[40px] items-center text-xs text-[#E09818] hover:opacity-80"
        >
          View all →
        </button>
      </div>
      <div className="space-y-2">
        {generations.map((gen, i) => {
          const tool = getTool(gen.tool_id)
          const preview = previewOf(gen.output)
          const date = new Date(gen.created_at).toLocaleDateString('en-NG', {
            day: 'numeric', month: 'short',
          })

          return (
            <motion.div
              key={gen.id}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="group rounded-xl border border-white/10 bg-white/5 p-4"
            >
              <div className="flex items-start gap-3">
                <span className="text-xl shrink-0">{tool?.icon || '✨'}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-white/60">{gen.tool_name}</span>
                    <span className="text-white/50">·</span>
                    <span className="text-xs text-white/50">{date}</span>
                  </div>
                  <p className="mt-1 text-sm text-white/70 leading-relaxed line-clamp-2">
                    {preview}
                  </p>
                </div>
              </div>

              {/* Action buttons (visible on hover/tap) */}
              <div className="mt-3 flex flex-wrap gap-2 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                <button
                  onClick={() => copyToClipboard(gen.output)}
                  className="flex items-center gap-1 rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-xs min-h-[40px] text-white/60 hover:text-white hover:bg-white/10"
                >
                  <Copy className="h-3 w-3" /> Copy
                </button>
                {tool && !(tool as any).externalRoute && (
                  <button
                    onClick={() => router.push(`/tools/${gen.tool_id}?again=${gen.id}`)}
                    className="flex items-center gap-1 rounded-lg bg-[#E09818]/10 border border-[#E09818]/25 px-3 py-2 text-xs font-semibold text-[#E09818] hover:bg-[#E09818]/20 min-h-[40px]"
                  >
                    <RefreshCw className="h-3 w-3" /> Make another
                  </button>
                )}
                <button
                  onClick={() => router.push(`/history?id=${gen.id}`)}
                  className="flex items-center gap-1 rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-xs min-h-[40px] text-white/60 hover:text-white hover:bg-white/10"
                >
                  <ExternalLink className="h-3 w-3" /> Open
                </button>
                <button
                  onClick={() => shareWhatsApp(gen.output)}
                  className="flex items-center gap-1 rounded-lg bg-[#25D366]/10 border border-[#25D366]/20 px-3 py-2 text-xs min-h-[40px] text-[#25D366] hover:bg-[#25D366]/20"
                >
                  <MessageCircle className="h-3 w-3" /> WhatsApp
                </button>
              </div>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// DAILY INSIGHTS
// ─────────────────────────────────────────────────────────────

const INSIGHT_BANK = [
  {
    icon: '📱',
    title: 'Post on your WhatsApp Status every day',
    body: 'Your customers already check WhatsApp daily. A short Status with a photo, a price and your number keeps you in front of them without any ad spend.',
    toolId: 'story-planner',
    toolName: 'StoryPlanner',
  },
  {
    icon: '⏰',
    title: 'Time your offers for when people have been paid',
    body: 'Many customers spend more in the last week of the month, after salary lands. If you run most of your promotions at the start of the month, try moving one later.',
    toolId: 'campaign-clock',
    toolName: 'CampaignClock',
  },
  {
    icon: '💡',
    title: 'Put your WhatsApp number in every caption',
    body: 'Most buyers would rather send a quick message than fill a form or write an email. Make it one tap for them to ask you a question.',
    toolId: 'copy-brain',
    toolName: 'CopyBrain AI',
  },
  {
    icon: '🌟',
    title: 'Collect reviews from happy customers',
    body: 'A page with real reviews feels safer to a stranger. After every good job, ask the customer to leave one. It takes them a minute and helps the next buyer trust you.',
    toolId: 'review-requestor',
    toolName: 'ReviewRequestor',
  },
  {
    icon: '🤝',
    title: 'Show proof that you are real',
    body: 'People worry about being cheated by a business they do not know. A real photo, your city, how long you have traded and a few named customers go a long way.',
    toolId: 'testimonial-collector',
    toolName: 'TestimonialCollector',
  },
  {
    icon: '🔄',
    title: 'Message your past customers',
    body: 'Someone who has already bought from you trusts you more than a stranger does. A friendly "we miss you" message with a small offer is one of the cheapest ways to get a sale.',
    toolId: 'win-back-campaign',
    toolName: 'WinBackCampaign',
  },
]

function DailyInsights({ industry, router }: { industry: string; router: ReturnType<typeof useRouter> }) {
  // Pick 3 insights (rotate daily based on date)
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000)
  const insights = [0, 1, 2].map((i) => INSIGHT_BANK[(dayOfYear + i) % INSIGHT_BANK.length])

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white/50 uppercase tracking-wider">Ideas to try this week</h2>
        <button
          onClick={() => router.push('/insights')}
          className="inline-flex min-h-[40px] items-center text-xs text-[#E09818] hover:opacity-80"
        >
          See all →
        </button>
      </div>
      <div className="space-y-3">
        {insights.map((insight, i) => (
          <motion.div
            key={insight.title}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 * i }}
            className="rounded-xl border border-white/10 bg-white/5 p-4"
          >
            <div className="flex items-start gap-3">
              <span className="text-xl shrink-0">{insight.icon}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white leading-snug">{insight.title}</p>
                <p className="mt-1 text-xs text-white/50 leading-relaxed">{insight.body}</p>
              </div>
            </div>
            <button
              onClick={() => router.push(`/tools/${insight.toolId}`)}
              className="mt-1 inline-flex min-h-[40px] items-center text-xs font-semibold text-[#E09818] hover:opacity-80"
            >
              Try it with {insight.toolName} →
            </button>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// PROFILE COMPLETENESS
// ─────────────────────────────────────────────────────────────

const PROFILE_FIELDS = [
  { key: 'business_name', label: 'Business name', path: '/profile?focus=business_name' },
  { key: 'industry', label: 'Industry', path: '/profile?focus=industry' },
  { key: 'city', label: 'City', path: '/profile?focus=city' },
  { key: 'description', label: 'Business description', path: '/profile?focus=description' },
  { key: 'unique_advantage', label: 'Unique advantage', path: '/profile?focus=unique_advantage' },
  { key: 'target_customer', label: 'Target customer', path: '/profile?focus=target_customer' },
  { key: 'whatsapp', label: 'WhatsApp number', path: '/profile?focus=whatsapp' },
  { key: 'social_proof', label: 'Social proof', path: '/profile?focus=social_proof' },
  { key: 'brand_voice', label: 'Brand voice', path: '/profile?focus=brand_voice' },
  { key: 'logo_url', label: 'Logo', path: '/profile?focus=logo_url' },
]

function ProfileCompleteness({
  profile,
  router,
}: {
  profile: Record<string, any> | null
  router: ReturnType<typeof useRouter>
}) {
  const filled = PROFILE_FIELDS.filter((f) => Boolean(profile?.[f.key]))
  const pct = Math.round((filled.length / PROFILE_FIELDS.length) * 100)
  const missing = PROFILE_FIELDS.filter((f) => !Boolean(profile?.[f.key])).slice(0, 3)

  if (pct >= 80) return null

  const qualityLabel =
    pct < 40 ? 'still quite general. A few more details will make them sound like you.'
      : pct < 60 ? 'decent, but a bit generic. Add a few more details to sharpen them.'
        : 'good. A few more details will make them even more specific to you.'

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="rounded-xl border border-white/10 bg-white/5 p-5"
    >
      <div className="flex items-center gap-3">
        {/* Ring */}
        <div className="relative h-14 w-14 shrink-0">
          <svg className="h-14 w-14 -rotate-90" viewBox="0 0 56 56">
            <circle cx="28" cy="28" r="24" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="4" />
            <circle
              cx="28" cy="28" r="24"
              fill="none"
              stroke={GOLD}
              strokeWidth="4"
              strokeDasharray={`${2 * Math.PI * 24}`}
              strokeDashoffset={`${2 * Math.PI * 24 * (1 - pct / 100)}`}
              strokeLinecap="round"
              className="transition-all duration-700"
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-white">
            {pct}%
          </span>
        </div>
        <div>
          <p className="text-sm font-semibold text-white">Tell us more about your business</p>
          <p className="mt-0.5 text-xs text-white/50">
            Your results are {qualityLabel}
          </p>
        </div>
      </div>

      {missing.length > 0 && (
        <div className="mt-4 space-y-1.5">
          {missing.map((field) => (
            <button
              key={field.key}
              onClick={() => router.push(field.path)}
              className="flex min-h-[44px] w-full items-center gap-2 rounded-lg border border-dashed border-white/10 px-3 py-2 text-left hover:border-[#E09818]/30 hover:bg-[#E09818]/5"
            >
              <Circle className="h-3.5 w-3.5 text-white/50 shrink-0" />
              <span className="text-xs text-white/50">Add {field.label}</span>
              <ChevronRight className="ml-auto h-3.5 w-3.5 text-white/50" />
            </button>
          ))}
        </div>
      )}

      <button
        onClick={() => router.push('/profile')}
        className="mt-3 min-h-[44px] w-full rounded-lg bg-[#E09818]/10 border border-[#E09818]/20 py-2 text-xs font-semibold text-[#E09818] hover:bg-[#E09818]/20"
      >
        Finish your business details →
      </button>
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────
// FOUNDING MEMBER BADGE
// ─────────────────────────────────────────────────────────────

function FoundingMemberBadge() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="inline-flex items-center gap-1.5 rounded-full border border-[#E09818]/40 bg-[#E09818]/10 px-3 py-1"
      style={{ boxShadow: `0 0 12px ${GOLD}30` }}
    >
      <Award className="h-3.5 w-3.5 text-[#E09818]" />
      <span className="text-xs font-bold text-[#E09818]">Founding Member</span>
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────
// STREAK INDICATOR
// ─────────────────────────────────────────────────────────────

function JourneyStreak({ daysSinceJoin }: { daysSinceJoin: number }) {
  const day = Math.min(daysSinceJoin + 1, 7)
  return (
    <div className="flex items-center gap-2">
      <Flame className="h-4 w-4 text-[#E09818]" />

      <span className="text-xs text-white/60">
        Day {day} of your Cerebre Plus journey
      </span>
      <div className="flex gap-1">
        {Array.from({ length: 7 }, (_, i) => (
          <div
            key={i}
            className={`h-1.5 w-4 rounded-full ${i < day ? 'bg-[#E09818]' : 'bg-white/10'}`}
          />
        ))}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// MAIN DASHBOARD CLIENT
// ─────────────────────────────────────────────────────────────

export function DashboardClient({
  user,
  profile,
  subscription,
  coins,
  recentGenerations,
  notifications,
  daysSinceJoin,
  isEarlyMember,
  isFoundingMember,
}: DashboardClientProps) {
  const router = useRouter()
  const { toast } = useToast()

  const firstName =
    (profile?.first_name || '').trim() ||
    (profile?.full_name || '').trim().split(' ')[0] ||
    profile?.business_name?.split(' ')[0] ||
    user.email.split('@')[0]
  const isNewUser = recentGenerations.length === 0
  const greeting = getGreeting(firstName)
  const challenges = profile?.marketing_challenges as string[] || []
  const referralUrl = `https://www.cerebreplus.com/signup?ref=${user.id.slice(0, 8).toUpperCase()}`;

  return (
    <div
      className="min-h-screen"
      style={{ background: `linear-gradient(180deg, ${NAVY} 0%, #071528 100%)` }}
    >
      <div className="mx-auto max-w-4xl px-4 py-6 space-y-6 pb-28 md:pb-8">

        {/* ── SECTION 1: Welcome header ─────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 rounded-xl border border-white/10 bg-white/5 px-6 py-5"
        >
          <div className='space-y-2'>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-xl font-black text-white">
                {greeting.text} {greeting.emoji}
              </h1>
              {isFoundingMember && <FoundingMemberBadge />}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-white/40">
              <span>{profile?.business_name || 'Your business'}</span>
            </div>

            {isEarlyMember && (
              <JourneyStreak daysSinceJoin={daysSinceJoin} />
            )}
          </div>
          {/* rating stars: only once they have something to rate */}
          {!isNewUser && <Rating
            onSubmit={async ({ rating, comment }) => {
              const res = await fetch("/api/feedback", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ product: "cerebre-plus", rating, comment }),
              });

              if (!res.ok) {
                const data = await res.json().catch(() => null);
                throw new Error(data?.error ?? "Failed to submit feedback");
              }
            }}
          />}
        </motion.div>

        {!isNewUser && <MakeAnother last={recentGenerations[0]} router={router} />}

        <StartHere router={router} balance={coins.balance} isNew={isNewUser} />

        {isNewUser ? (
          <>
            {/* New here: one clear next step, the coin balance, and a nudge that improves their first result */}
            <FreeToolWidget />
            <CoinWidget balance={coins.balance} onTopUp={() => router.push('/billing')} />
            <ProfileCompleteness profile={profile} router={router} />
          </>
        ) : (
          <>
            <RecentGenerations generations={recentGenerations} router={router} />
            <MarketingMomentBanner challenges={challenges} router={router} />
            <CoinWidget balance={coins.balance} onTopUp={() => router.push('/billing')} />
            <ToolRecommendations
              profile={profile}
              recentGenerations={recentGenerations}
              coinBalance={coins.balance}
              router={router}
            />
            <ReferralBanner referralUrl={referralUrl} />
            <DailyInsights industry={profile?.industry || ''} router={router} />
            <ProfileCompleteness profile={profile} router={router} />
          </>
        )}

      </div>
    </div >
  )
}
