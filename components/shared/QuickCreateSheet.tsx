'use client'

// The "Create" shortcut: from any page, tap Create, tap what you need, and you land on a
// tool that is already filled in. Bottom sheet on phones, centred card on larger screens.

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { X, Coins, ArrowRight } from 'lucide-react'
import { QUICK_GOALS } from '@/lib/tools/quick-start'
import { getTool, TOOL_REGISTRY } from '@/lib/tools/registry'

export function QuickCreateSheet({
  open, onClose, coinBalance,
}: {
  open:         boolean
  onClose:      () => void
  coinBalance?: number
}) {
  const router = useRouter()

  React.useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const go = (href: string) => {
    onClose()
    router.push(href)
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-modal flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label="What do you want to make?">
          <motion.button
            type="button"
            aria-label="Close"
            className="absolute inset-0 bg-black/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="relative w-full max-h-[88dvh] overflow-y-auto rounded-t-2xl border border-cerebre-border bg-cerebre-surface px-4 pt-3 md:max-w-md md:rounded-2xl"
            style={{ paddingBottom: 'max(20px, env(safe-area-inset-bottom))' }}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-cerebre-border md:hidden" />
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-cerebre-text">What do you want to make?</h2>
                <p className="text-xs text-cerebre-muted">Tap one. We fill in the rest.</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-cerebre-muted hover:bg-cerebre-border/30"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2">
              {QUICK_GOALS.map((g) => {
                const cost = getTool(g.toolId)?.coinCost
                const short = cost !== undefined && coinBalance !== undefined && coinBalance < cost
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => go(`/tools/${g.toolId}`)}
                    className="flex min-h-[60px] w-full items-center gap-3 rounded-xl border border-cerebre-border bg-white/5 px-3.5 py-2.5 text-left transition-colors hover:bg-white/10 active:scale-[0.99]"
                  >
                    <span className="text-2xl" aria-hidden>{g.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-cerebre-text">{g.title}</span>
                      <span className="block truncate text-xs text-cerebre-muted">{g.sub}</span>
                    </span>
                    {cost !== undefined && (
                      <span className={`flex shrink-0 items-center gap-1 text-xs font-bold ${short ? 'text-amber-300' : 'text-cerebre-gold'}`}>
                        <Coins className="h-3 w-3" />{cost}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              onClick={() => go('/tools')}
              className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-xl text-sm font-semibold text-cerebre-gold hover:bg-white/5"
            >
              See all {TOOL_REGISTRY.length} tools <ArrowRight className="h-4 w-4" />
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
