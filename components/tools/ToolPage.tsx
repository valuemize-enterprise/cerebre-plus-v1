'use client'
// ═══════════════════════════════════════════════════════════════
// /components/tools/ToolPage.tsx
// Universal tool page — handles all 40 tools.
// Desktop: 40% form | 60% output split layout.
// Mobile: Brief tab | Output tab.
// All UX North Star principles applied throughout.
// ═══════════════════════════════════════════════════════════════

import React, {
  useState, useCallback, useEffect, useRef, useMemo,
  type ChangeEvent,
} from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCompletion }    from 'ai/react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Coins, ChevronDown, ChevronUp, Sparkles,
  MessageCircle, Wifi, WifiOff, AlertTriangle,
  ArrowRight, CheckCircle2, Clock,
} from 'lucide-react'

import type { ToolDefinition, ToolFormField } from '@/lib/tools/registry'
import { getNextTools }    from '@/lib/tools/registry'
import { OutputRenderer }  from '@/components/tools/OutputRenderer'
import { LoadingStages }   from '@/components/ui/LoadingStages'
import { ToolCard }        from '@/components/tools/ToolCard'
import { CoinDisplay }     from '@/components/ui/CardBadgeSkeleton'
import { useUser }         from '@/lib/hooks/useUser'
import { useToast }        from '@/components/ui/ModalToastSelect'
import { SuggestionStrip } from '@/components/tools/SuggestionStrip'
import {
  buildQuickStart, remainingRequired, describeChoices, pickablePrefs, prefsKey,
  isEmptyValue, isProfileFillableKey,
  type FormValues, type AutoSource,
} from '@/lib/tools/quick-start'
import { AISuggestionStrip, AI_ELIGIBLE_SEMANTICS } from '@/components/tools/AISuggestionStrip'
import {
  getFieldSuggestions,
  detectFieldSemantic,
  fieldIsEligibleForSuggestions,
  type ProfileContext,
} from './form-suggestions'

// ─────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────

const NAVY  = '#0B1F3A'
const GOLD  = '#E09818'
const PRIMARY_FIELDS = 4  // Show this many before the "more context" toggle

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────

interface ToolPageProps {
  tool:            ToolDefinition
  coinBalance:     number
  prefill?:        Record<string, string | string[] | boolean> | null
  onCoinDeducted?: (cost: number) => void
}

type MobileTab = 'brief' | 'output'

interface FormState {
  [key: string]: string | string[] | boolean
}

// ─────────────────────────────────────────────────────────────
// FORM FIELD RENDERER
// ─────────────────────────────────────────────────────────────

function FormField({
  field,
  value,
  onChange,
  invalid,
}: {
  field:    ToolFormField
  value:    string | string[] | boolean
  onChange: (key: string, val: string | string[] | boolean) => void
  invalid?: boolean
}) {
  const id = `field_${field.key}`
  const base = `
    w-full rounded-lg border ${invalid ? 'border-red-400/70' : 'border-white/10'} bg-white/5 px-3 py-2.5
    text-sm text-white placeholder:text-white/45
    focus:outline-none focus:ring-2 focus:ring-[#E09818]/50 focus:border-[#E09818]/50
    transition-all duration-150
  `.trim()

  if (field.type === 'toggle') {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(value)}
        onClick={() => onChange(field.key, !value)}
        className={`
          relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200
          ${value ? 'bg-[#E09818]' : 'bg-white/20'}
        `}
      >
        <span className={`
          inline-block h-4 w-4 rounded-full bg-white shadow transition-transform duration-200
          ${value ? 'translate-x-6' : 'translate-x-1'}
        `} />
      </button>
    )
  }

  if (field.type === 'select') {
    return (
      <select
        id={id}
        value={value as string}
        onChange={(e) => onChange(field.key, e.target.value)}
        className={`${base} cursor-pointer`}
        style={{ background: NAVY }}
      >
        <option value="" disabled>Choose one…</option>
        {field.options?.map((opt) => (
          <option key={opt.value} className='bg-black' value={opt.value}>{opt.label}</option>
        ))}
      </select>
    )
  }

  if (field.type === 'multiselect') {
    const selected = Array.isArray(value) ? value as string[] : []
    return (
      <div className="flex flex-wrap gap-2">
        {field.options?.map((opt) => {
          const isOn = selected.includes(opt.value)
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                const next = isOn
                  ? selected.filter((v) => v !== opt.value)
                  : [...selected, opt.value]
                onChange(field.key, next)
              }}
              className={`
                rounded-full px-3 py-1 text-xs font-medium border transition-all duration-150
                ${isOn
                  ? 'bg-[#E09818] border-[#E09818] text-[#0B1F3A]'
                  : 'border-white/20 text-white/60 hover:border-white/40 hover:text-white'}
              `}
            >
              {opt.label}
            </button>
          )
        })}
      </div>
    )
  }

  if (field.type === 'textarea') {
    return (
      <textarea
        id={id}
        value={value as string}
        onChange={(e: ChangeEvent<HTMLTextAreaElement>) => onChange(field.key, e.target.value)}
        placeholder={field.placeholder}
        rows={field.rows ?? 3}
        maxLength={field.maxLength}
        className={`${base} resize-none`}
      />
    )
  }

  // Default: text / number
  return (
    <input
      id={id}
      type={field.type === 'number' ? 'number' : 'text'}
      value={value as string}
      onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(field.key, e.target.value)}
      placeholder={field.placeholder}
      maxLength={field.maxLength}
      className={base}
    />
  )
}

// Turn whatever the server or network threw into one calm sentence.
function friendlyError(raw?: string): string {
  const fallback = "Something went wrong on our side, and you weren't charged. Please try again."
  if (!raw) return fallback
  try {
    const parsed = JSON.parse(raw)
    if (typeof parsed?.message === 'string' && parsed.message.length < 200) return parsed.message
    return fallback
  } catch {
    // Plain text: only show it if it reads like a sentence for a person.
    const looksTechnical = /[{}<>]|stack|undefined|TypeError|fetch failed|ECONN|status code/i.test(raw)
    return !looksTechnical && raw.length < 160 ? raw : fallback
  }
}

// ─────────────────────────────────────────────────────────────
// RESTORE TOAST
// ─────────────────────────────────────────────────────────────

function RestoreToast({ onRestore, onDismiss }: { onRestore: () => void; onDismiss: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="flex items-center gap-3 rounded-lg border border-[#E09818]/30 bg-[#0B1F3A] px-4 py-3 shadow-lg"
    >
      <Clock className="h-4 w-4 text-[#E09818] shrink-0" />
      <span className="text-sm text-white/80">Pick up where you left off?</span>
      <button onClick={onRestore} className="ml-auto text-sm font-semibold text-[#E09818] hover:opacity-80">
        Yes, restore
      </button>
      <button onClick={onDismiss} className="text-sm text-white/40 hover:text-white/60">
        Start fresh
      </button>
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────
// MAIN TOOL PAGE
// ─────────────────────────────────────────────────────────────

export default function ToolPage({ tool, coinBalance, prefill, onCoinDeducted }: ToolPageProps) {
  const router       = useRouter()
  const searchParams = useSearchParams()
  // ?free=1 → user is running their one-time free tool from the dashboard widget
  const isFreeRun    = searchParams.get('free') === '1'
  const { toast } = useToast()
  const { profile } = useUser()

  // Build suggestion context from the user's saved profile.
  // useMemo so we don't recompute on every render.
  const profileCtx = useMemo((): ProfileContext => ({
    businessName:     profile?.business_name,
    industry:         profile?.industry,
    city:             profile?.city,
    targetCustomer:   profile?.target_customer,
    description:      profile?.description,
    uniqueAdvantage:  profile?.unique_advantage,
    primaryGoal:      (profile as any)?.primaryGoal    as string | undefined,
    primaryChallenge: (profile as any)?.primaryChallenge as string | undefined,
  }), [profile])

  // ── State ─────────────────────────────────────────────────
  const [mobileTab,     setMobileTab]     = useState<MobileTab>('brief')
  // Render ONE layout (not both, hidden with CSS) so each field's helper mounts once.
  const [isDesktop,     setIsDesktop]     = useState<boolean | null>(null)
  const [missingKeys,   setMissingKeys]   = useState<string[]>([])
  const [serverSaysShort, setServerSaysShort] = useState(false)
  const [showMore,      setShowMore]      = useState(false)
  const [form,          setForm]          = useState<FormState>({})
  const [showRestore,   setShowRestore]   = useState(false)
  const [savedForm,     setSavedForm]     = useState<FormState | null>(null)
  const [generationId,  setGenerationId]  = useState<string | undefined>(undefined)
  const [balanceAfter,  setBalanceAfter]  = useState(coinBalance)
  const [isOnline,      setIsOnline]      = useState(true)
  const [cachedOutput,  setCachedOutput]  = useState<string | null>(null)
  const [v2CachedJson,  setV2CachedJson]  = useState<Record<string, any> | null>(null)
  // Quick start: what we filled in for them, and which fields count as "picked for you"
  const touchedRef   = useRef<Set<string>>(new Set())
  const formRef      = useRef<FormState>({})
  const [autoSource,  setAutoSource]  = useState<Record<string, AutoSource>>({})
  const [pickedKeys,  setPickedKeys]  = useState<Set<string>>(new Set())
  const [choicesOpen, setChoicesOpen] = useState(false)
  const [savedPrefs,  setSavedPrefs]  = useState<FormValues | null>(null)

  const outputPanelRef = useRef<HTMLDivElement>(null)
  formRef.current = form
  const storageKey     = `cerebre_form_${tool.id}`
  const cacheKey       = `cerebre_output_${tool.id}`
  const genIdKey       = `cerebre_genid_${tool.id}`

  // ── Initialise default values ─────────────────────────────
  useEffect(() => {
    const defaults: FormState = {}
    tool.formBlocks.forEach((f) => {
      if (f.defaultValue !== undefined) {
        defaults[f.key] = f.defaultValue as string | string[] | boolean
      }
    })
    // Apply idea prefill if provided (overwrites defaults for matching keys)
    if (prefill) {
      Object.entries(prefill).forEach(([k, v]) => {
        defaults[k] = v
      })
    }
    touchedRef.current = new Set()
    setAutoSource({})
    setChoicesOpen(false)
    setForm(defaults)
  }, [tool.id, prefill])

  // What they chose last time on this tool (choices only, never typed text)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(prefsKey(tool.id))
      setSavedPrefs(raw ? (JSON.parse(raw) as FormValues) : null)
    } catch { setSavedPrefs(null) }
  }, [tool.id])

  // Fill in everything we can, so only what is truly personal is left to type.
  // Runs again when their profile arrives; never overwrites something they typed or a prefill.
  useEffect(() => {
    const qs = buildQuickStart(tool, {
      targetCustomer:  profile?.target_customer,
      description:     profile?.description,
      uniqueAdvantage: profile?.unique_advantage,
      city:            profile?.city,
    }, savedPrefs)

    setForm((prev) => {
      const next = { ...prev }
      let changed = false
      for (const [k, v] of Object.entries(qs.values)) {
        if (touchedRef.current.has(k)) continue
        if (prefill && k in prefill) continue
        const remembered = qs.source[k] === 'saved'
        if (remembered || isEmptyValue(next[k] as any)) {
          if (JSON.stringify(next[k]) !== JSON.stringify(v)) { next[k] = v; changed = true }
        }
      }
      return changed ? next : prev
    })
    setAutoSource(qs.source)

    // Multiple-choice fields that already have an answer go in the "Picked for you" card
    setPickedKeys(new Set(
      tool.formBlocks
        .filter((f) => f.tier === 'primary'
          && (f.type === 'select' || f.type === 'radio' || f.type === 'multiselect' || f.type === 'toggle')
          && (f.defaultValue !== undefined || qs.values[f.key] !== undefined || (prefill && f.key in prefill)))
        .map((f) => f.key),
    ))
  }, [tool, prefill, savedPrefs,
      profile?.target_customer, profile?.description, profile?.unique_advantage, profile?.city])

  // ── Which layout are we in? ────────────────────────────────
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)')
    const update = () => setIsDesktop(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  // A fresh balance from the app clears any "not enough coins" answer from the server.
  useEffect(() => { setServerSaysShort(false) }, [coinBalance])

  // ── Online / offline detection ────────────────────────────
  useEffect(() => {
    const online  = () => setIsOnline(true)
    const offline = () => setIsOnline(false)
    window.addEventListener('online',  online)
    window.addEventListener('offline', offline)
    return () => {
      window.removeEventListener('online',  online)
      window.removeEventListener('offline', offline)
    }
  }, [])

  // ── Load saved form from localStorage ────────────────────
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) {
        const parsed = JSON.parse(raw) as FormState
        const typedSomething = tool.formBlocks.some((f) =>
          (f.type === 'text' || f.type === 'textarea')
          && !isProfileFillableKey(f.key)
          && String(parsed[f.key] ?? '').trim().length > 0)
        if (typedSomething) {
          if (searchParams.get('resumed') === '1') {
            // Back from paying for coins: put their details straight back, no question asked.
            setForm((prev) => ({ ...prev, ...parsed }))
          } else {
            setSavedForm(parsed)
            setShowRestore(true)
          }
        }
      }
    } catch { /* ignore */ }

    // Load cached output
    try {
      const cached = localStorage.getItem(cacheKey)
      if (cached) setCachedOutput(cached)
    } catch { /* ignore */ }

    // Load cached generation ID (for deep-dive on refresh)
    try {
      const savedGenId = localStorage.getItem(genIdKey)
      if (savedGenId) setGenerationId(savedGenId)
    } catch { /* ignore */ }
  }, [storageKey, cacheKey, genIdKey, tool.formBlocks, searchParams])

  // ── Auto-save form to localStorage on every change ───────
  const handleFormChange = useCallback((key: string, val: string | string[] | boolean) => {
    touchedRef.current.add(key)
    setAutoSource((prev) => {
      if (!(key in prev)) return prev
      const { [key]: _gone, ...rest } = prev
      return rest
    })
    setMissingKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : prev))
    setForm((prev) => {
      const next = { ...prev, [key]: val }
      try {
        localStorage.setItem(storageKey, JSON.stringify(next))
      } catch { /* storage full — fail silently */ }
      return next
    })
  }, [storageKey])

  // ── Restore saved form ────────────────────────────────────
  const handleRestore = useCallback(() => {
    if (savedForm) setForm(savedForm)
    setShowRestore(false)
  }, [savedForm])

  // ── Streaming via Vercel AI SDK useCompletion ─────────────
  const {
    completion,
    complete,
    isLoading,
    error: completionError,
    stop,
  } = useCompletion({
    api: `/api/generate/${tool.id}`,
    onResponse: (response) => {
      // Read response headers for generation metadata
      const genId        = response.headers.get('X-Generation-Id')
      const balAfter     = response.headers.get('X-Balance-After')
      const coinCostHdr  = response.headers.get('X-Coin-Cost')
      if (genId) {
        setGenerationId(genId)
        try { localStorage.setItem(genIdKey, genId) } catch { /* ignore */ }
      }
      if (balAfter) {
        setBalanceAfter(parseInt(balAfter, 10))
      }
      if (coinCostHdr) {
        const cost = parseInt(coinCostHdr, 10)
        if (cost > 0) onCoinDeducted?.(cost)
      }

      // Switch to output tab on mobile
      setMobileTab('output')

      // Scroll output panel into view on desktop
      setTimeout(() => {
        outputPanelRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
      }, 100)
    },
    onFinish: (_prompt, completion) => {
      // Cache the last 10 outputs locally
      try {
        const history: string[] = JSON.parse(
          localStorage.getItem(`cerebre_history_${tool.id}`) || '[]'
        )
        history.unshift(completion)
        history.splice(10)
        localStorage.setItem(`cerebre_history_${tool.id}`, JSON.stringify(history))
        localStorage.setItem(cacheKey, completion)
        setCachedOutput(completion)
      } catch { /* ignore */ }
      try {
        // Next time: same choices already made, and no stale draft to ask about
        localStorage.setItem(prefsKey(tool.id), JSON.stringify(pickablePrefs(tool, formRef.current as FormValues)))
        localStorage.removeItem(storageKey)
      } catch { /* ignore */ }
    },
    onError: (err) => {
      const msg = friendlyError(err.message)
      try {
        const parsed = JSON.parse(err.message)
        if (parsed.code === 'INSUFFICIENT_COINS') {
          setServerSaysShort(true)
          toast({ type: 'warning', title: 'You need a few more coins', description: 'Top up and we will bring you straight back here.' })
          return
        }
      } catch { /* err.message is plain text */ }
      toast({ type: 'error', title: "That didn't work", description: msg })
    },
  })

  // ── Submit handler ────────────────────────────────────────
  const handleGenerate = useCallback(async () => {
    if (isLoading) { stop(); return }

    // Validate required fields
    const primaryFields = tool.formBlocks.filter((f) => f.tier === 'primary' && f.required)
    const missing = primaryFields.filter((f) => {
      const v = form[f.key]
      if (Array.isArray(v)) return v.length === 0
      return !v
    })

    if (missing.length > 0) {
      setMissingKeys(missing.map((f) => f.key))
      setMobileTab('brief')
      toast({
        type:        'warning',
        title:       missing.length === 1 ? 'One detail is missing' : `${missing.length} details are missing`,
        description: 'Fill in the highlighted fields and try again.',
      })
      setTimeout(() => {
        const el = document.getElementById(`field_${missing[0].key}`)
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        ;(el as HTMLElement | null)?.focus?.({ preventScroll: true })
      }, 60)
      return
    }

    if (!isOnline) {
      toast({
        type:        'warning',
        title:       'You\'re offline',
        description: 'Reconnect to the internet and try again.',
      })
      return
    }

    await complete('', {
      body: { inputs: form, freeRun: isFreeRun },
    })
  }, [isLoading, stop, form, tool.formBlocks, isOnline, complete, toast])

  // One tap for "give me another version" (same details, new wording)
  const handleRegenerate = useCallback(() => {
    if (isLoading) return
    toast({ type: 'info', title: 'Writing another version', description: `This uses ${tool.coinCost} coins.` })
    void handleGenerate()
  }, [isLoading, handleGenerate, toast, tool.coinCost])

  // ── Derived state ─────────────────────────────────────────
  const canAfford      = coinBalance >= tool.coinCost && !serverSaysShort
  const goTopUp        = () => router.push(
    `/billing?next=${encodeURIComponent(`/tools/${tool.id}`)}&needed=${tool.coinCost}`
  )
  const primaryFields  = tool.formBlocks.filter((f) => f.tier === 'primary')
  // What the person still has to give us, listed first. Multiple-choice answers we
  // already have are tucked into one "Picked for you" card.
  const pickedFields   = primaryFields.filter((f) => pickedKeys.has(f.key))
  const mainFields     = [...primaryFields.filter((f) => !pickedKeys.has(f.key))]
    .sort((a, b) => Number(Boolean(b.required)) - Number(Boolean(a.required)))
  const stillNeeded    = remainingRequired(tool, form as FormValues)
  const focusField     = (key: string) => {
    setMobileTab('brief')
    setTimeout(() => {
      const el = document.getElementById(`field_${key}`)
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      ;(el as HTMLElement | null)?.focus?.({ preventScroll: true })
    }, 60)
  }
  const moreFields     = tool.formBlocks.filter((f) => f.tier === 'more_context')
  const hasOutput      = Boolean(completion || cachedOutput)
  const displayOutput  = completion || cachedOutput || ''
  const nextTools      = getNextTools(tool.id)

  // V2 JSON detection: try to parse the completion as JSON
  const isV2Tool       = Boolean((tool as any).outputGroup)
  const parsedV2Json   = useMemo(() => {
    if (!isV2Tool) return null
    const raw = completion || cachedOutput
    if (!raw) return null
    try {
      const parsed = JSON.parse(raw)
      return parsed.output_json ?? parsed
    } catch { return null }
  }, [isV2Tool, completion, cachedOutput])

  // ── Profile chip data ─────────────────────────────────────
  // The first field that can get AI ideas loads them straight away. The rest wait
  // for a tap, so opening a tool doesn't fire a burst of AI calls.
  const firstAiKey = mainFields.find((f) =>
    fieldIsEligibleForSuggestions(f.type) &&
    AI_ELIGIBLE_SEMANTICS.has(detectFieldSemantic(f.key, f.label || ''))
  )?.key

  const profilingFields = tool.profiling ?? []
  const profileFieldsUsed = profilingFields.filter((f) => Boolean(profile?.[f as keyof typeof profile]))
  const profileComplete   = Math.round((profileFieldsUsed.length / Math.max(profilingFields.length, 1)) * 100)

  // ─────────────────────────────────────────────────────────
  // FORM PANEL
  // ─────────────────────────────────────────────────────────

  const FormPanel = (
    <div className="flex flex-col">
      {/* Tool header */}
      <div className="border-b border-white/10 bg-[#0B1F3A]/95 px-5 pt-4 pb-4 md:sticky md:top-0 md:z-10 md:pt-5 md:backdrop-blur-sm">
        <div className="flex items-start gap-3">
          <span className="text-2xl">{tool.icon}</span>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-bold text-white leading-tight">{tool.name}</h1>
            <p className="mt-0.5 text-xs text-white/50">{tool.tagline}</p>
          </div>
          {/* Coin cost badge */}
          <div className={`
            flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold shrink-0
            ${canAfford
              ? 'bg-[#E09818]/15 text-[#E09818] border border-[#E09818]/30'
              : 'bg-red-500/15 text-red-400 border border-red-500/30'}
          `}>
            <Coins className="h-3 w-3" />
            {tool.coinCost} coins
          </div>
        </div>

        {/* Business details in use (less typing for them) */}
        {profileFieldsUsed.length > 0 ? (
          <div className="mt-3 flex items-center gap-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            <span className="text-xs text-emerald-300">
              Using what we know about {profile?.business_name || 'your business'}, so you type less
            </span>
          </div>
        ) : profilingFields.length > 0 ? (
          <button
            type="button"
            onClick={() => router.push('/profile')}
            className="mt-3 flex w-full items-center gap-1.5 rounded-lg bg-[#E09818]/10 border border-[#E09818]/25 px-3 py-1.5 text-left hover:bg-[#E09818]/15"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#E09818] shrink-0" />
            <span className="text-xs text-[#F5B830]">
              Add your business details once and every tool fills itself in →
            </span>
          </button>
        ) : null}

        {/* Offline warning */}
        {!isOnline && (
          <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 px-3 py-1.5">
            <WifiOff className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="text-xs text-amber-300">You're offline. Reconnect to generate.</span>
          </div>
        )}
      </div>

      {/* Restore toast */}
      <div className="px-5 pt-3">
        <AnimatePresence>
          {showRestore && (
            <RestoreToast
              onRestore={handleRestore}
              onDismiss={() => setShowRestore(false)}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Form fields */}
      <div className="flex-1 space-y-5 px-5 py-4">
        {/* Primary fields (always visible) */}
        {mainFields.map((field) => {
          if (!fieldIsEligibleForSuggestions(field.type)) {
            return (
              <div key={field.key} className="space-y-1.5">
                <label htmlFor={`field_${field.key}`} className="flex flex-wrap items-center gap-x-1.5 text-sm font-medium text-white/80">
                  {field.label}
                  {field.required && <span className="text-[#E09818] text-xs" aria-label="required">*</span>}
                  {autoSource[field.key] === 'profile' && (
                    <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">From your profile</span>
                  )}
                  {field.helpText && (
                    <span className="text-white/40 text-xs font-normal">{field.helpText}</span>
                  )}
                </label>
                <FormField
                  field={field}
                  value={form[field.key] ?? (field.type === 'multiselect' ? [] : field.type === 'toggle' ? false : '')}
                  onChange={handleFormChange}
                  invalid={missingKeys.includes(field.key)}
                />
                {missingKeys.includes(field.key) && (
                  <p role="alert" className="text-xs text-red-400">Please fill this in so we can write it for you.</p>
                )}
              </div>
            )
          }

          const semantic  = detectFieldSemantic(field.key, field.label || '')
          const fieldVal  = String(form[field.key] ?? '')
          const showStrip = fieldVal.length < 30
          const existingInputs = Object.fromEntries(
            Object.entries(form).filter(([k]) => k !== field.key && typeof form[k] === 'string' && String(form[k]).length > 0)
          ) as Record<string, string>

          return (
            <div key={field.key} className="space-y-1.5">
              <label htmlFor={`field_${field.key}`} className="flex flex-wrap items-center gap-x-1.5 text-sm font-medium text-white/80">
                {field.label}
                {field.required && <span className="text-[#E09818] text-xs" aria-label="required">*</span>}
                  {autoSource[field.key] === 'profile' && (
                    <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">From your profile</span>
                  )}
                {field.helpText && (
                  <span className="text-white/40 text-xs font-normal">{field.helpText}</span>
                )}
              </label>
              <FormField
                field={field}
                value={form[field.key] ?? ''}
                onChange={handleFormChange}
                invalid={missingKeys.includes(field.key)}
              />
              {missingKeys.includes(field.key) && (
                <p role="alert" className="text-xs text-red-400">Please fill this in so we can write it for you.</p>
              )}
              {showStrip && AI_ELIGIBLE_SEMANTICS.has(semantic) ? (
                <AISuggestionStrip
                  fieldId={field.key}
                  fieldLabel={field.label || ''}
                  fieldSemantic={semantic}
                  toolId={tool.id}
                  toolName={tool.name}
                  existingInputs={existingInputs}
                  onSelect={v => handleFormChange(field.key, v)}
                  visible={showStrip}
                  autoLoad={field.key === firstAiKey}
                />
              ) : showStrip ? (
                <SuggestionStrip
                  suggestions={getFieldSuggestions(field.key, field.label || '', profileCtx)}
                  onSelect={v => handleFormChange(field.key, v)}
                  visible={showStrip}
                />
              ) : null}
            </div>
          )
        })}

        {/* Multiple-choice answers we already filled in */}
        {pickedFields.length > 0 && (
          <div className="rounded-xl border border-white/10 bg-white/5">
            <button
              type="button"
              onClick={() => setChoicesOpen((v) => !v)}
              aria-expanded={choicesOpen}
              className="flex min-h-[52px] w-full items-center gap-2 px-3 py-2.5 text-left"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold text-white/80">Picked for you</span>
                <span className="block break-words text-xs leading-snug text-white/50">
                  {describeChoices(pickedFields, form as FormValues) || 'Our usual settings'}
                </span>
              </span>
              <span className="shrink-0 text-xs font-semibold text-[#E09818]">
                {choicesOpen ? 'Done' : 'Change'}
              </span>
            </button>
            {choicesOpen && (
              <div className="space-y-4 border-t border-white/10 p-3">
                {pickedFields.map((field) => (
                  <div key={field.key} className="space-y-1.5">
                    <label htmlFor={`field_${field.key}`} className="text-sm font-medium text-white/80">
                      {field.label}
                    </label>
                    <FormField
                      field={field}
                      value={form[field.key] ?? (field.type === 'multiselect' ? [] : field.type === 'toggle' ? false : '')}
                      onChange={handleFormChange}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* More context toggle */}
        {moreFields.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setShowMore((v) => !v)}
              className="flex w-full items-center gap-2 rounded-lg border border-dashed border-white/15 px-3 py-2.5 text-sm text-white/50 hover:border-white/30 hover:text-white/70 transition-all duration-150"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#E09818]" />
              <span className="min-w-0 flex-1 text-left">Add more detail for a sharper result</span>
              <span className="ml-auto shrink-0 whitespace-nowrap text-[#E09818] text-xs">
                {moreFields.length} optional
              </span>
              {showMore
                ? <ChevronUp className="h-4 w-4" />
                : <ChevronDown className="h-4 w-4" />}
            </button>

            <AnimatePresence>
              {showMore && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="mt-4 space-y-5">
                    {moreFields.map((field) => {
                      const sugs = fieldIsEligibleForSuggestions(field.type)
                        ? getFieldSuggestions(field.key, field.label || '', profileCtx)
                        : []
                      const fieldVal = String(form[field.key] ?? '')
                      return (
                        <div key={field.key} className="space-y-1.5">
                          <label htmlFor={`field_${field.key}`} className="flex items-center gap-1.5 text-sm font-medium text-white/60">
                            {field.label}
                            <span className="text-white/40 text-xs font-normal">(optional)</span>
                          </label>
                          <FormField
                            field={field}
                            value={form[field.key] ?? (field.type === 'multiselect' ? [] : field.type === 'toggle' ? false : '')}
                            onChange={handleFormChange}
                          />
                          {(() => {
                            const sem = detectFieldSemantic(field.key, field.label || '')
                            const fv  = String(form[field.key] || '')
                            const show= fv.length < 30
                            const ei  = Object.fromEntries(Object.entries(form).filter(([k])=>k!==field.key&&typeof form[k]==='string'&&String(form[k]).length>0)) as Record<string,string>
                            if (!show) return null
                            return AI_ELIGIBLE_SEMANTICS.has(sem) ? (
                              <AISuggestionStrip fieldId={field.key} fieldLabel={field.label||''} fieldSemantic={sem} toolId={tool.id} toolName={tool.name} existingInputs={ei} onSelect={v=>handleFormChange(field.key,v)} visible={show} autoLoad={false}/>
                            ) : (
                              <SuggestionStrip suggestions={getFieldSuggestions(field.key,field.label||'',profileCtx)} onSelect={v=>handleFormChange(field.key,v)} visible={show}/>
                            )
                          })()}
                        </div>
                      )
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Sticky generate button */}
      <div className="sticky bottom-0 border-t border-white/10 bg-[#0B1F3A]/95 px-5 py-3 backdrop-blur-sm md:py-4">
        {canAfford && !isLoading && (
          stillNeeded.length === 0 ? (
            <p className="mb-2 flex items-center justify-center gap-1.5 text-center text-xs text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> All set. Tap Create it.
            </p>
          ) : (
            <button
              type="button"
              onClick={() => focusField(stillNeeded[0].key)}
              className="mb-2 block w-full text-center text-xs text-[#F5B830] underline-offset-2 hover:underline"
            >
              {stillNeeded.length === 1 ? 'One detail left: ' : `${stillNeeded.length} details left. Start with: `}
              {stillNeeded[0].label}
            </button>
          )
        )}
        {!canAfford && (
          <p className="mb-2 text-center text-xs text-white/60">
            This one uses {tool.coinCost} coins and you have {coinBalance}. Top up, and we will bring you straight back here.
          </p>
        )}

        <button
          onClick={canAfford ? handleGenerate : goTopUp}
          disabled={canAfford && !isOnline}
          className={`
            relative w-full overflow-hidden rounded-xl py-3.5 text-sm font-bold
            transition-all duration-200 active:scale-[0.98]
            ${isOnline || !canAfford
              ? 'bg-[#E09818] text-[#0B1F3A] hover:bg-[#F0A828] shadow-lg shadow-[#E09818]/20'
              : 'bg-white/10 text-white/40 cursor-not-allowed'}
          `}
        >
          {!canAfford && !isLoading ? (
            <span className="flex items-center justify-center gap-2">
              <Coins className="h-4 w-4" />
              Get coins to continue
            </span>
          ) : isLoading ? (
            <span className="flex items-center justify-center gap-2">
              <span>Writing it now</span>
              <span className="flex gap-0.5">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="inline-block h-1.5 w-1.5 rounded-full bg-current animate-bounce"
                    style={{ animationDelay: `${i * 0.15}s` }}
                  />
                ))}
              </span>
            </span>
          ) : (
            <span className="flex items-center justify-center gap-2">
              <Sparkles className="h-4 w-4" />
              Create it
              <span className="flex items-center gap-1 rounded-full bg-[#0B1F3A]/20 px-2 py-0.5 text-xs">
                <Coins className="h-3 w-3" />
                {tool.coinCost} coins
              </span>
            </span>
          )}

          {/* Animated shimmer when loading */}
          {isLoading && (
            <motion.div
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent"
              initial={{ x: '-100%' }}
              animate={{ x: ['-100%', '200%'] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
            />
          )}
        </button>

        {isLoading && (
          <button
            onClick={stop}
            className="mt-2 w-full text-center text-xs text-white/50 hover:text-white/50"
          >
            Stop
          </button>
        )}
      </div>
    </div>
  )

  // ─────────────────────────────────────────────────────────
  // OUTPUT PANEL
  // ─────────────────────────────────────────────────────────

  const OutputPanel = (
    <div ref={outputPanelRef} className="flex flex-col">
      {/* Loading stages (while streaming is in progress before text appears) */}
      <AnimatePresence>
        {isLoading && !completion && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex items-center justify-center p-8"
          >
            <LoadingStages
              messages={tool.loadingMessages ?? []}
              estimatedSeconds={tool.estimatedSeconds ?? 20}
              toolName={tool.name}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Empty state */}
      {!hasOutput && !isLoading && (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
          <div
            className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl text-3xl"
            style={{ background: `${tool.accentColour}15`, border: `1px solid ${tool.accentColour}30` }}
          >
            {tool.icon}
          </div>
          <h3 className="text-base font-semibold text-white">Your result will show up here</h3>
          <p className="mt-1.5 max-w-[300px] text-sm text-white/50">
            Fill in the details{' '}
            {isDesktop ? 'on the left' : (
              <button onClick={() => setMobileTab('brief')} className="text-[#E09818] hover:underline">
                on the first tab
              </button>
            )}
            {' '}and tap Create it. It usually takes about {tool.estimatedSeconds ?? 20} seconds.
          </p>

          {/* Output sections preview */}
          <div className="mt-6 w-full max-w-sm">
            <p className="mb-2 text-xs text-white/40 text-left">You will get:</p>
            <div className="space-y-1.5">
              {(tool.outputSections ?? []).slice(0, 5).map((section) => (
                <div
                  key={section}
                  className="flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-xs text-white/50"
                >
                  <div
                    className="h-1.5 w-1.5 rounded-full shrink-0"
                    style={{ background: tool.accentColour }}
                  />
                  {section}
                </div>
              ))}
              {(tool.outputSections ?? []).length > 5 && (
                <p className="text-center text-xs text-white/50">
                  +{(tool.outputSections ?? []).length - 5} more sections
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Streaming / complete output */}
      {(completion || (cachedOutput && !isLoading)) && (
        <div className="flex-1">
          <OutputRenderer
            text={completion || cachedOutput || ''}
            isStreaming={isLoading}
            toolId={tool.id}
            toolName={tool.name}
            toolCategory={tool.category as any}
            outputSections={tool.outputSections}
            coinsSpent={isFreeRun ? 0 : tool.coinCost}
            generationId={generationId}
            whatsappEnabled={tool.whatsappEnabled}
            outputJson={parsedV2Json ?? undefined}
            businessName={profile?.business_name}
            onRegenerate={!isLoading && canAfford ? handleRegenerate : undefined}
          />
        </div>
      )}

      {/* "What to do next" recommendations */}
      {hasOutput && !isLoading && nextTools.length > 0 && (
        <div className="border-t border-white/10 px-5 py-6 mb-9 md:mb-0">
          <h3 className="mb-3 text-[15px] font-semibold text-white/80">
            What to do next
          </h3>
          <div className="space-y-2">
            {nextTools.map((nextTool) => (
              <button
                key={nextTool.id}
                onClick={() => router.push(`/tools/${nextTool.id}`)}
                className="flex min-h-[60px] w-full items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left transition-all hover:border-white/20 hover:bg-white/8 active:scale-[0.98]"
              >
                <span className="text-2xl" aria-hidden>{nextTool.icon}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold leading-snug text-white">{nextTool.name}</p>
                  <p className="text-[13px] leading-snug text-white/65 line-clamp-2">{nextTool.tagline}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="text-[13px] font-semibold text-[#F5B830]">{nextTool.coinCost} coins</span>
                  <ArrowRight className="h-4 w-4 text-white/60" aria-hidden />
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Error state */}
      {completionError && !isLoading && (
        <div className="m-5 rounded-xl border border-red-500/20 bg-red-500/10 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-[15px] font-semibold text-red-200">That didn't work</p>
              <p className="mt-1 text-[14px] leading-snug text-red-200/90">
                {friendlyError(completionError.message)}
              </p>
              <button
                onClick={canAfford ? handleGenerate : goTopUp}
                className="mt-2 inline-flex min-h-[44px] items-center rounded-lg border border-red-300/40 px-4 text-[14px] font-semibold text-red-100 hover:bg-red-500/10"
              >
                {canAfford ? 'Try again' : 'Get coins'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )

  // ─────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────

  // Wait for the first client measurement so only one layout is ever mounted.
  if (isDesktop === null) {
    return <div className="min-h-[70dvh]" style={{ background: NAVY }} aria-busy="true" />
  }

  return (
    <div className="flex flex-col" style={{ background: NAVY }}>

      {/* ── MOBILE LAYOUT ─────────────────────────────────── */}
      {!isDesktop && (
      <div className="flex flex-col">

        {/* Mobile tab bar — sticky so it stays put while the form scrolls */}
        <div className="sticky top-0 z-10 flex border-b border-white/10 bg-[#0B1F3A]/95 shrink-0 backdrop-blur-sm">
          {(['brief', 'output'] as MobileTab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setMobileTab(tab)}
              className={`
                flex-1 py-3 text-sm font-semibold transition-all duration-150
                ${mobileTab === tab
                  ? 'text-[#E09818] border-b-2 border-[#E09818]'
                  : 'text-white/40 hover:text-white/60'}
              `}
            >
              {tab === 'brief' ? 'Your details' : 
              (
                <span className="flex items-center justify-center gap-1.5">
                  Result
                  {isLoading && (
                    <span className="flex gap-0.5">
                      {[0, 1, 2].map((i) => (
                        <span
                          key={i}
                          className="inline-block h-1 w-1 rounded-full bg-[#E09818] animate-bounce"
                          style={{ animationDelay: `${i * 0.15}s` }}
                        />
                      ))}
                    </span>
                  )}
                  {hasOutput && !isLoading && (
                    <span className="ml-1 h-2 w-2 rounded-full bg-emerald-400" />
                  )}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Mobile tab content
            FIX: was "absolute inset-0" against a parent with no resolved height → blank panels.
            Now uses natural flow. min-h-[70dvh] guarantees panels are tall enough to scroll.
            The outer <main> in DashboardShell is the scroll container; sticky header/footer
            in FormPanel work relative to it. */}
        <AnimatePresence mode="wait">
          <motion.div
            key={mobileTab}
            initial={{ opacity: 0, x: mobileTab === 'brief' ? -16 : 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: mobileTab === 'brief' ? 16 : -16 }}
            transition={{ duration: 0.15 }}
            className="min-h-[70dvh]"
          >
            {mobileTab === 'brief' ? FormPanel : OutputPanel}
          </motion.div>
        </AnimatePresence>
      </div>

      )}

      {/* ── DESKTOP LAYOUT ────────────────────────────────── */}
      {isDesktop && (
      <div className="flex">

        {/* Left: Form panel (40%) */}
        <div
          className="w-2/5 shrink-0 border-r border-white/10"
          style={{ maxWidth: 480 }}
        >
          {FormPanel}
        </div>

        {/* Right: Output panel (60%) */}
        <div className="flex-1">
          {OutputPanel}
        </div>
      </div>
      )}
    </div>
  )
}
