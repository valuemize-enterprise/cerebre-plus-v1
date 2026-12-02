'use client'
// ═══════════════════════════════════════════════════════════════
// /app/(dashboard)/history/page.tsx  (v2 — JSON-aware)
//
// "Your work": everything the customer has made, newest first.
//   • Every card has one-tap "Send on WhatsApp" and "Copy" without opening it.
//   • Tapping the card body opens the full result (new-format results render
//     with the same component as the tool page; older ones as plain text).
//   • Search looks at the words in the result and the tool name.
//   • Filtering and paging happen on the server, so "Show more" always works.
// ═══════════════════════════════════════════════════════════════

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search, X, Copy, MessageCircle, ExternalLink,
  ChevronDown, ChevronUp, Check, Sparkles, Loader2,
} from 'lucide-react'
import { createBrowserClient } from '@/lib/supabase/client'
import { getTool, getToolsByCategory, CATEGORY_LABELS, type ToolCategory } from '@/lib/tools/registry'
import { useUser }    from '@/lib/hooks/useUser'
import { useToast }   from '@/components/ui/ModalToastSelect'

// v2 output components — dispatched from GenerationRow when output_json is present
import { CaptionGroupOutput }      from '@/components/tools/outputs/CaptionGroupOutput'
import { CaptionCraftOutput }      from '@/components/tools/outputs/CaptionCraftOutput'
import { WhatsAppGroupOutput }     from '@/components/tools/outputs/WhatsAppGroupOutput'
import { StrategyGroupOutput }     from '@/components/tools/outputs/StrategyGroupOutput'
import { CalendarGroupOutput }     from '@/components/tools/outputs/CalendarGroupOutput'
import { EmailGroupOutput }        from '@/components/tools/outputs/EmailGroupOutput'
import { DocumentGroupOutput }     from '@/components/tools/outputs/DocumentGroupOutput'
import { ScriptGroupOutput }       from '@/components/tools/outputs/ScriptGroupOutput'
import { IntelligenceGroupOutput } from '@/components/tools/outputs/IntelligenceGroupOutput'
import { DesignOutput }            from '@/components/design/DesignOutput'

import type {
  CaptionOutput, WhatsAppOutput, StrategyOutput, CalendarOutput,
  EmailOutput, DocumentOutput, ScriptOutput, IntelligenceOutput,
} from '@/lib/tools/output-schemas'
import { generationToText } from '@/lib/tools/output-to-text'
import { whenLabel, coinLabel, previewText, searchTerm } from '@/lib/tools/history-format'

// ── Type ───────────────────────────────────────────────────────
type Generation = {
  id:               string
  tool_id:          string
  tool_name:        string
  output:           string
  output_json:      Record<string, unknown> | null
  output_group:     string | null
  schema_version:   number
  created_at:       string
  coin_cost:        number            // the table column is coins_deducted; the query aliases it
  initial_coin_cost: number | null
  status:           string
}

// ── V2 output dispatcher ───────────────────────────────────────
function V2OutputRenderer({
  gen, businessName,
}: {
  gen: Generation
  businessName: string
}) {
  const group       = gen.output_group
  const outputJson  = gen.output_json!
  const coinsSpent  = gen.initial_coin_cost ?? gen.coin_cost
  const tool        = getTool(gen.tool_id)
  const deepDiveCost = tool?.coinCost ?? coinsSpent

  const common = {
    generationId: gen.id,
    toolId:       gen.tool_id,
    coinsSpent,
    deepDiveCost,
  }

  switch (group) {
    case 'caption':
      return gen.tool_id === 'caption-craft'
        ? <CaptionCraftOutput  {...common} outputJson={outputJson as unknown as CaptionOutput} businessName={businessName}/>
        : <CaptionGroupOutput  {...common} outputJson={outputJson as unknown as CaptionOutput} businessName={businessName}/>
    case 'whatsapp':
      return <WhatsAppGroupOutput   {...common} outputJson={outputJson as unknown as WhatsAppOutput}/>
    case 'strategy':
      return <StrategyGroupOutput   {...common} outputJson={outputJson as unknown as StrategyOutput}/>
    case 'calendar':
      return <CalendarGroupOutput   {...common} outputJson={outputJson as unknown as CalendarOutput}/>
    case 'email':
      return <EmailGroupOutput      {...common} outputJson={outputJson as unknown as EmailOutput}/>
    case 'document':
      return <DocumentGroupOutput   {...common} outputJson={outputJson as unknown as DocumentOutput}/>
    case 'script':
      return <ScriptGroupOutput     {...common} outputJson={outputJson as unknown as ScriptOutput}/>
    case 'intelligence':
      return <IntelligenceGroupOutput {...common} outputJson={outputJson as unknown as IntelligenceOutput}/>
    case 'design': {
      const ess = (outputJson.essentials as any) ?? {}
      const imageUrls = [ess.primary_url, ...(ess.variations ?? [])].filter(Boolean)
      return (
        <DesignOutput
          toolId={gen.tool_id}
          toolName={gen.tool_name}
          engine={(ess.tier === 'Premium' ? 'premium' : 'standard') as 'standard' | 'premium'}
          saved={{
            imageUrls,
            coinCost:    coinsSpent,
            engine:      ess.tier === 'Premium' ? 'premium' : 'standard',
            generationId: gen.id,
            brandApplied: { primaryColor: '', logoOverlaid: false, footerApplied: true },
          }}
        />
      )
    }
    default:
      return null
  }
}


// ── Generation row ─────────────────────────────────────────────
const PER_PAGE = 20

const SELECT_COLUMNS =
  'id, tool_id, tool_name, output:output_content, output_json, output_group, schema_version, created_at, coin_cost:coins_deducted, initial_coin_cost, status'

// Short names for the filter chips (the full names are long for a phone screen).
const SHORT_CATEGORY: Record<ToolCategory, string> = {
  copywriting:      'Writing',
  content_planning: 'Planning',
  whatsapp:         'WhatsApp',
  strategy:         'Strategy',
  advertising:      'Ads',
  sales:            'Sales',
  reputation:       'Reviews',
  seo:              'Google',
  growth:           'Growth',
}

function GenerationRow({ gen, isExpanded, onToggle, businessName }: {
  gen:          Generation
  isExpanded:   boolean
  onToggle:     () => void
  businessName: string
}) {
  const { toast } = useToast()
  const [copied, setCopied] = useState(false)
  const [sharing, setSharing] = useState(false)
  const router = useRouter()

  const tool    = getTool(gen.tool_id)
  const isV2    = gen.schema_version === 2 && gen.output_json != null
  const rawText = gen.output || ''
  // Readable text for copying, sharing and the preview line (new-format results are stored as structured data).
  const plainText = generationToText({ output_json: gen.output_json, output_content: gen.output }, { headline: true })
  // New-format results carry a short headline that names the piece of work; use it to recognise the card.
  const headline = isV2 && typeof gen.output_json?.headline === 'string' ? gen.output_json.headline : ''
  const preview = previewText(headline || plainText)
  const when    = whenLabel(gen.created_at)
  const coins   = coinLabel(gen.coin_cost)

  const copy = async () => {
    try { await navigator.clipboard?.writeText(plainText) } catch {}
    setCopied(true)
    toast({ type:'success', title:'Copied!', description:'Now paste it wherever you need it.' })
    setTimeout(() => setCopied(false), 2000)
  }

  // Shares a link to a read-only copy of this result. If a link can't be made,
  // it falls back to sending the text itself.
  const shareWA = async () => {
    if (sharing) return
    setSharing(true)
    // Open the tab now, before the request, so phone browsers don't block it.
    const tab = window.open('', '_blank')
    const go = (url: string) => { if (tab) tab.location.href = url; else window.location.href = url }
    try {
      const res = await fetch('/api/share/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ generationId: gen.id }),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && data?.waMessage) { go(`https://wa.me/?text=${encodeURIComponent(data.waMessage)}`); return }
    } catch {}
    finally { setSharing(false) }
    if (!plainText) {
      tab?.close()
      toast({ type:'error', title:"We couldn't create a share link", description:'Please try again in a moment.' })
      return
    }
    go(`https://wa.me/?text=${encodeURIComponent(plainText.slice(0, 2000))}`)
  }

  const close = () => {
    onToggle()
    // Keep the person's place: after it folds up, bring this card back into view.
    setTimeout(() => document.getElementById(`gen-${gen.id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 260)
  }

  return (
    <div id={`gen-${gen.id}`} className="scroll-mt-4 overflow-hidden rounded-2xl border border-white/10 bg-white/5">
      {/* Tap here to read it */}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isExpanded}
        aria-label={`${isExpanded ? 'Close' : 'Read'} ${gen.tool_name}`}
        className="flex w-full items-start gap-3 p-4 pb-3 text-left transition-colors hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#12D4B4]"
      >
        <span className="mt-0.5 shrink-0 text-2xl leading-none" aria-hidden="true">{tool?.icon || '✨'}</span>
        <span className="min-w-0 flex-1">
          <span className="block break-words text-sm font-semibold text-white">{gen.tool_name}</span>
          {preview && (
            <span className="mt-0.5 line-clamp-2 break-words text-sm text-white/65">{preview}</span>
          )}
          <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/60">
            {when  && <span>{when}</span>}
            {when && coins && <span aria-hidden="true">·</span>}
            {coins && <span>{coins}</span>}
            <span className="ml-auto inline-flex items-center gap-0.5 font-semibold text-[#12D4B4]">
              {isExpanded ? 'Close' : 'Read'}
              {isExpanded ? <ChevronUp className="h-4 w-4" aria-hidden="true"/> : <ChevronDown className="h-4 w-4" aria-hidden="true"/>}
            </span>
          </span>
        </span>
      </button>

      {/* One-tap actions: always visible, no need to open the result first */}
      <div className="flex gap-2 px-4 pb-4">
        <button
          type="button"
          onClick={shareWA}
          disabled={sharing}
          className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#25D366]/30 bg-[#25D366]/15 px-3 text-sm font-semibold text-[#25D366] transition-colors hover:bg-[#25D366]/25 disabled:opacity-60"
        >
          {sharing ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true"/> : <MessageCircle className="h-4 w-4" aria-hidden="true"/>}
          <span>{sharing ? 'Opening…' : 'Send on WhatsApp'}</span>
        </button>
        <button
          type="button"
          onClick={copy}
          className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors ${copied ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300' : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10'}`}
        >
          {copied ? <Check className="h-4 w-4" aria-hidden="true"/> : <Copy className="h-4 w-4" aria-hidden="true"/>}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>

      {/* Full result */}
      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div initial={{ height:0, opacity:0 }} animate={{ height:'auto', opacity:1 }} exit={{ height:0, opacity:0 }} transition={{ duration:0.2 }} className="overflow-hidden">
            <div className="border-t border-white/10 px-4 pb-4 pt-4">

              {/* New format: render with the same component the tool page uses */}
              {isV2 ? (
                <div className="min-w-0 overflow-x-hidden rounded-xl">
                  <V2OutputRenderer gen={gen} businessName={businessName}/>
                </div>
              ) : (
                /* Older results: plain text */
                <pre className="whitespace-pre-wrap break-words rounded-xl bg-white/5 p-4 font-sans text-sm leading-relaxed text-white/80">
                  {rawText}
                </pre>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => router.push(`/tools/${gen.tool_id}?again=${gen.id}`)}
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#E09818]/30 bg-[#E09818]/15 px-4 text-sm font-semibold text-[#E09818] transition-colors hover:bg-[#E09818]/25"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true"/> Make another like this
                </button>
                <button
                  type="button"
                  onClick={close}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-semibold text-white/80 transition-colors hover:bg-white/10"
                >
                  <ChevronUp className="h-4 w-4" aria-hidden="true"/> Close
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ── Main page ──────────────────────────────────────────────────
export default function HistoryPage() {
  const { user, profile } = useUser()
  const { toast }   = useToast()
  const router      = useRouter()
  const searchParams = useSearchParams()
  const focusId      = searchParams.get('id')
  const userId       = user?.id ?? null

  const [generations,    setGenerations]    = useState<Generation[]>([])
  const [loading,        setLoading]        = useState(true)
  const [loadError,      setLoadError]      = useState(false)
  const [query,          setQuery]          = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<ToolCategory | 'all'>('all')
  const [expandedId,     setExpandedId]     = useState<string | null>(focusId)
  const [page,           setPage]           = useState(0)
  const [hasMore,        setHasMore]        = useState(false)

  const supabase     = useMemo(() => createBrowserClient(), [])
  const businessName = (profile as any)?.businessName || (profile as any)?.business_name || 'Your Business'
  const term         = searchTerm(debouncedQuery)
  const requestId    = useRef(0)
  const focusTried   = useRef(false)
  const focusScrolled = useRef(false)

  // Wait for a pause in typing before asking the server.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 300)
    return () => clearTimeout(t)
  }, [query])

  // Loads one page. Page 0 replaces the list; later pages are added to the end.
  // A newer request always wins, so a slow answer to an old search can't overwrite a fresh one.
  const load = useCallback(async (pageIndex: number) => {
    if (!userId) return
    const id = ++requestId.current
    setLoading(true)
    setLoadError(false)
    const offset = pageIndex * PER_PAGE

    let q = supabase
      .from('generations')
      .select(SELECT_COLUMNS)
      .eq('user_id', userId)
      .eq('status', 'completed')
      .order('created_at', { ascending: false })
      .range(offset, offset + PER_PAGE - 1)

    if (categoryFilter !== 'all') {
      q = q.in('tool_id', getToolsByCategory(categoryFilter).map(t => t.id))
    }
    if (term) {
      q = q.or(`output_content.ilike.%${term}%,tool_name.ilike.%${term}%`)
    }

    const { data, error } = await q
    if (id !== requestId.current) return

    if (error) {
      setLoadError(true)
      toast({ type:'error', title:"We couldn't load your work", description:'Check your connection and tap Try again.' })
    } else {
      // Cast via unknown: the generated DB types predate several columns.
      const list = (Array.isArray(data) ? data : []) as unknown as Generation[]
      setGenerations(prev => {
        if (pageIndex === 0) return list
        const seen = new Set(prev.map(g => g.id))
        return [...prev, ...list.filter(g => !seen.has(g.id))]
      })
      setPage(pageIndex)
      setHasMore(list.length === PER_PAGE)
    }
    setLoading(false)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, supabase, categoryFilter, term])

  // First page, and again whenever the search or filter changes.
  useEffect(() => { load(0) }, [load])

  // Coming from "Recent work" on the dashboard (?id=…): make sure that result is
  // here even if it's older than the first page, then scroll to it.
  useEffect(() => {
    if (!focusId || !userId || loading || focusTried.current) return
    focusTried.current = true
    if (generations.some(g => g.id === focusId)) return
    supabase
      .from('generations')
      .select(SELECT_COLUMNS)
      .eq('id', focusId)
      .eq('user_id', userId)
      .eq('status', 'completed')
      .maybeSingle()
      .then(({ data }) => {
        const row = data as unknown as Generation | null
        if (row) setGenerations(prev => (prev.some(g => g.id === row.id) ? prev : [row, ...prev]))
      })
  }, [focusId, userId, loading, generations, supabase])

  useEffect(() => {
    if (!focusId || focusScrolled.current || !generations.some(g => g.id === focusId)) return
    focusScrolled.current = true
    const t = setTimeout(() => document.getElementById(`gen-${focusId}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 150)
    return () => clearTimeout(t)
  }, [generations, focusId])

  const filtering = term !== '' || categoryFilter !== 'all'
  const clearFilters = () => { setQuery(''); setDebouncedQuery(''); setCategoryFilter('all') }
  const categories = Object.keys(CATEGORY_LABELS) as ToolCategory[]

  return (
    <div className="mx-auto max-w-3xl space-y-4">

      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-white">Your work</h1>
        <p className="mt-1 text-sm text-white/65">
          Everything you've made, newest first. Tap one to read it, or send it to WhatsApp in one tap.
        </p>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/55" aria-hidden="true"/>
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search by word or tool name"
          aria-label="Search your work"
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className="h-12 w-full rounded-xl border border-white/10 bg-white/5 pl-10 pr-12 text-base text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-[#E09818]/50"
        />
        {query && (
          <button
            type="button"
            onClick={() => { setQuery(''); setDebouncedQuery('') }}
            aria-label="Clear search"
            className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-white/60 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true"/>
          </button>
        )}
      </div>

      {/* Filter chips: scroll sideways on a phone; the faded edge hints there's more */}
      <div className="relative -mx-4 md:mx-0">
        <div className="flex gap-2 overflow-x-auto px-4 pb-1 md:px-0" style={{ scrollbarWidth:'none' }} role="group" aria-label="Filter by kind of work">
          {(['all', ...categories] as const).map(id => {
            const active = categoryFilter === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setCategoryFilter(id)}
                aria-pressed={active}
                className={`min-h-[40px] shrink-0 rounded-full px-4 text-sm font-semibold transition-colors ${active ? 'bg-[#E09818] text-[#0B1F3A]' : 'border border-white/15 text-white/70 hover:bg-white/5'}`}
              >
                {id === 'all' ? 'All' : SHORT_CATEGORY[id]}
              </button>
            )
          })}
        </div>
        <div className="pointer-events-none absolute right-0 top-0 h-full w-8 bg-gradient-to-l from-[#0B1F3A] to-transparent md:hidden" aria-hidden="true"/>
      </div>

      {/* Results */}
      {loading && generations.length === 0 ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading your work">
          {Array.from({length:4}).map((_,i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl bg-white/5"/>
          ))}
        </div>
      ) : loadError && generations.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 px-4 py-12 text-center">
          <p className="text-base font-semibold text-white">We couldn't load your work</p>
          <p className="mt-1 text-sm text-white/65">Check your connection and try again.</p>
          <button type="button" onClick={() => load(0)}
            className="mt-4 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#E09818] px-6 text-sm font-bold text-[#0B1F3A] hover:opacity-90">
            Try again
          </button>
        </div>
      ) : generations.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 px-4 py-12 text-center">
          <Sparkles className="mx-auto mb-3 h-8 w-8 text-[#E09818]" aria-hidden="true"/>
          {filtering ? (
            <>
              <p className="text-base font-semibold text-white">
                {term ? <>Nothing found for “{term}”</> : 'Nothing here yet in this group'}
              </p>
              <p className="mt-1 text-sm text-white/65">Try a different word, or look at everything.</p>
              <button type="button" onClick={clearFilters}
                className="mt-4 inline-flex min-h-[48px] items-center justify-center rounded-xl border border-white/20 bg-white/5 px-6 text-sm font-semibold text-white hover:bg-white/10">
                Show everything
              </button>
            </>
          ) : (
            <>
              <p className="text-base font-semibold text-white">Nothing here yet</p>
              <p className="mt-1 text-sm text-white/65">Everything you make is saved here, ready to copy or send.</p>
              <button type="button" onClick={() => router.push('/dashboard')}
                className="mt-4 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#E09818] px-6 text-sm font-bold text-[#0B1F3A] hover:opacity-90">
                Pick something to make
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {generations.map(gen => (
            <GenerationRow
              key={gen.id} gen={gen}
              isExpanded={expandedId === gen.id}
              onToggle={() => setExpandedId(expandedId === gen.id ? null : gen.id)}
              businessName={businessName}
            />
          ))}
        </div>
      )}

      {/* Show more */}
      {hasMore && generations.length > 0 && (
        <button
          type="button"
          onClick={() => load(page + 1)}
          disabled={loading}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 text-sm font-semibold text-white/80 hover:bg-white/10 disabled:opacity-60"
        >
          {loading ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true"/> Loading…</> : 'Show more'}
        </button>
      )}
    </div>
  )
}
