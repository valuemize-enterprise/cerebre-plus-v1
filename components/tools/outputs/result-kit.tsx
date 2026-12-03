'use client'
// ═══════════════════════════════════════════════════════════════
// Shared pieces for every result screen (captions, WhatsApp, strategy…).
// One place for: copy that tells the truth, a labelled "Send on WhatsApp"
// button, a header that shows the whole headline, and a bottom bar that
// stays within thumb reach above the phone's bottom menu.
// All buttons are at least 44px tall so they are easy to hit with a thumb.
// ═══════════════════════════════════════════════════════════════

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Copy, Check, RefreshCw, Bookmark, BookmarkCheck } from 'lucide-react'
import { openWhatsApp } from '@/lib/tools/share'

export const K = {
  gold:  '#E09818',
  gl:    '#F5B830',
  teal:  '#12D4B4',
  wa:    '#25D366',
  w:     '#EBF2FC',
  dim:   'rgba(205,217,236,.78)',
  muted: 'rgba(205,217,236,.62)',   // 4.5:1 on the navy background
  faint: 'rgba(255,255,255,.05)',
  bdr:   'rgba(255,255,255,.12)',
}

// ── Copy that only says "Copied" when it really copied ─────────
async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch { /* fall through to the older way */ }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'
    document.body.appendChild(ta)
    ta.select()
    ta.setSelectionRange(0, text.length)
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch {
    return false
  }
}

export function useCopyText(text: string, ms = 2200) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
  const copy = useCallback(async () => {
    const ok = await writeClipboard(text)
    setState(ok ? 'done' : 'failed')
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setState('idle'), ms)
  }, [text, ms])
  return { done: state === 'done', failed: state === 'failed', copy }
}

const base: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7,
  fontFamily: 'inherit', cursor: 'pointer', transition: 'background .18s, border-color .18s, color .18s',
  minHeight: 44, borderRadius: 10, lineHeight: 1.2,
}

// ── Copy button ────────────────────────────────────────────────
export function CopyBtn({
  text, label = 'Copy', doneLabel = 'Copied', primary = false, grow = false, small = false,
}: {
  text: string; label?: string; doneLabel?: string
  primary?: boolean   // gold, bigger
  grow?: boolean      // share the row equally with a sibling
  small?: boolean     // quieter, for lists of many copy buttons
}) {
  const { done, failed, copy } = useCopyText(text)
  const gold = primary
  return (
    <button
      type="button"
      onClick={copy}
      style={{
        ...base,
        padding: small ? '0 14px' : '0 14px',
        fontSize: small ? 13.5 : 14.5, fontWeight: 700, whiteSpace: failed ? 'normal' : 'nowrap',
        flex: grow ? '1 1 auto' : '0 0 auto',
        border: `1px solid ${done ? 'rgba(18,212,180,.5)' : failed ? 'rgba(229,82,82,.5)' : gold ? 'rgba(224,152,24,.5)' : K.bdr}`,
        background: done ? 'rgba(18,212,180,.16)' : failed ? 'rgba(229,82,82,.12)' : gold ? 'rgba(224,152,24,.2)' : K.faint,
        color: done ? K.teal : failed ? '#FF8A8A' : gold ? K.gl : K.dim,
      }}
    >
      {done ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
      <span aria-live="polite">{done ? doneLabel : failed ? 'Could not copy. Press and hold the text.' : label}</span>
    </button>
  )
}

// ── WhatsApp icon + button ─────────────────────────────────────
export function WhatsAppIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347zM12 0C5.373 0 0 5.373 0 12c0 2.125.558 4.12 1.533 5.851L.057 23.526a.5.5 0 0 0 .617.608l5.87-1.539A11.934 11.934 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0z" />
    </svg>
  )
}

export function WhatsAppBtn({
  text, label = 'Send on WhatsApp', grow = false, small = false,
}: { text: string; label?: string; grow?: boolean; small?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => openWhatsApp(text)}
      style={{
        ...base,
        padding: small ? '0 14px' : '0 14px',
        fontSize: small ? 13.5 : 14.5, fontWeight: 700, whiteSpace: 'nowrap',
        flex: grow ? '1 1 auto' : '0 0 auto',
        border: '1px solid rgba(37,211,102,.45)',
        background: 'rgba(37,211,102,.14)',
        color: K.wa,
      }}
    >
      <WhatsAppIcon size={small ? 15 : 17} />
      {label}
    </button>
  )
}

// ── Header: whole headline, cost, and "try another" ────────────
export function ResultHeader({
  icon, accent = K.gold, headline, meta, onSave, isSaved, onRegenerate,
}: {
  icon: React.ReactNode; accent?: string; headline: string; meta?: string
  onSave?: () => void; isSaved?: boolean; onRegenerate?: () => void
}) {
  return (
    <div style={{ padding: '12px 14px 6px', borderBottom: `1px solid ${K.bdr}`, flexShrink: 0 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
        <div style={{
          width: 36, height: 36, borderRadius: 10, flexShrink: 0, fontSize: 17,
          background: `${accent}1F`, border: `1px solid ${accent}45`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }} aria-hidden>{icon}</div>
        <div role="heading" aria-level={3} style={{
          flex: 1, minWidth: 0, margin: 0, paddingTop: 1,
          fontSize: 15.5, fontWeight: 700, lineHeight: 1.35, color: K.w, overflowWrap: 'anywhere',
        }}>{headline}</div>
        {onSave && (
          <button
            type="button" onClick={onSave} aria-label={isSaved ? 'Saved' : 'Save this'}
            style={{
              ...base, width: 44, minWidth: 44, padding: 0, marginTop: -4, flexShrink: 0,
              border: `1px solid ${isSaved ? 'rgba(224,152,24,.45)' : K.bdr}`,
              background: isSaved ? 'rgba(224,152,24,.14)' : K.faint,
              color: isSaved ? K.gl : K.dim,
            }}
          >
            {isSaved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
          </button>
        )}
      </div>
      {(meta || onRegenerate) && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4, marginTop: 2 }}>
          <span style={{ fontSize: 12.5, color: K.muted }}>{meta}</span>
          {onRegenerate && (
            <button
              type="button" onClick={onRegenerate}
              style={{
                ...base, padding: '0 10px', margin: '0 -10px', border: 'none', background: 'none',
                fontSize: 13.5, fontWeight: 700, color: K.dim,
              }}
            >
              <RefreshCw size={15} aria-hidden /> Try another version
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// ── Bottom bar: Copy + Send on WhatsApp, always within reach ───
export function ResultFooter({
  copyText, copyLabel = 'Copy', copiedLabel = 'Copied', shareText, shareLabel = 'Send on WhatsApp',
}: {
  copyText: string; copyLabel?: string; copiedLabel?: string; shareText?: string; shareLabel?: string
}) {
  return (
    <>
      {/* Sticks to the bottom of the page area. The page area already leaves room for
          the phone's bottom menu, so this sits just above it. */}
      <div style={{
        position: 'sticky', bottom: 0, zIndex: 15,
        padding: '10px 14px', borderTop: `1px solid ${K.bdr}`, flexShrink: 0,
        display: 'flex', flexWrap: 'wrap', gap: 10,
        background: 'rgba(6,12,26,.97)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)',
      }}>
        <CopyBtn text={copyText} label={copyLabel} doneLabel={copiedLabel} primary grow />
        {shareText && <WhatsAppBtn text={shareText} label={shareLabel} grow />}
      </div>
    </>
  )
}

// ── Icon-only copy button, for dense lists (still a full 44px target) ──
export function CopyIconBtn({ text, label = 'Copy' }: { text: string; label?: string }) {
  const { done, failed, copy } = useCopyText(text)
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={done ? 'Copied' : failed ? 'Could not copy' : label}
      style={{
        ...base, width: 44, minWidth: 44, padding: 0, flexShrink: 0,
        border: `1px solid ${done ? 'rgba(18,212,180,.5)' : failed ? 'rgba(229,82,82,.5)' : K.bdr}`,
        background: done ? 'rgba(18,212,180,.16)' : K.faint,
        color: done ? K.teal : failed ? '#FF8A8A' : K.dim,
      }}
    >
      {done ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />}
    </button>
  )
}

// ── Presentational copy button for places that already have their own hook ──
export function CopyPill({
  done, failed = false, onClick, label = 'Copy', doneLabel = 'Copied',
}: { done: boolean; failed?: boolean; onClick: () => void; label?: string; doneLabel?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        ...base, padding: '0 14px', fontSize: 13.5, fontWeight: 700, flexShrink: 0,
        whiteSpace: failed ? 'normal' : 'nowrap',
        border: `1px solid ${done ? 'rgba(18,212,180,.5)' : failed ? 'rgba(229,82,82,.5)' : K.bdr}`,
        background: done ? 'rgba(18,212,180,.16)' : failed ? 'rgba(229,82,82,.12)' : K.faint,
        color: done ? K.teal : failed ? '#FF8A8A' : K.dim,
      }}
    >
      {done ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
      <span aria-live="polite">{done ? doneLabel : failed ? 'Could not copy. Press and hold the text.' : label}</span>
    </button>
  )
}
