'use client'
// ═══════════════════════════════════════════════════════════════
// /components/tools/outputs/CaptionGroupOutput.tsx
//
// Handles all 8 Group 1 (caption/short copy) tools.
// Each tool gets a UNIQUE visual frame that matches how the content
// will actually be used — the schema is identical across all tools,
// only the presentation changes.
//
// Tool → Visual Mode mapping:
//   caption-craft       → InstagramFrame  (social post preview)
//   ad-scribe           → AdUnitFrame     (Facebook/Google ad anatomy)
//   copy-brain          → CopyBriefFrame  (copywriter's document)
//   promo-blast         → UrgencyFrame    (limited offer card)
//   bio-builder         → PlatformBioFrame(platform profile preview)
//   product-describer   → ProductFrame    (e-commerce listing)
//   review-requestor    → ReviewFrame     (WhatsApp-style request)
//   pricing-narrator    → PricingFrame    (value narrative card)
// ═══════════════════════════════════════════════════════════════

import React, { useState, useMemo } from 'react'
import { Clock, Hash } from 'lucide-react'
import type { CaptionOutput, CaptionVariant } from '@/lib/tools/output-schemas'
import { DeepDiveProvider, DeepDiveTrigger, DeepDiveDrawer } from './DeepDiveDrawer'
import { useCopyText as useCopy, CopyBtn, WhatsAppBtn, ResultHeader, ResultFooter } from './result-kit'
import { captionWithTags, coinsText } from '@/lib/tools/share'

// ── Tokens ─────────────────────────────────────────────────────
const D = {
  dark:  '#060C1A', navy: '#0B1F3A', card: '#0D2040',
  gold:  '#E09818', gl:  '#F5B830', teal: '#12D4B4',
  red:   '#E55252', green: '#22C55E', purple: '#8B7FFF',
  w:     '#EBF2FC', dim: 'rgba(205,217,236,.78)',
  muted: 'rgba(205,217,236,.62)', faint: 'rgba(255,255,255,.04)',
  bdr:   'rgba(255,255,255,.08)',
}

const PLATFORM_COLORS: Record<string, string> = {
  Instagram: '#E1306C', Facebook: '#1877F2', LinkedIn: '#0A66C2',
  TikTok: '#69C9D0', Twitter: '#1DA1F2', WhatsApp: '#25D366', All: D.gold,
}

// ── HashPill ───────────────────────────────────────────────────
function HashPill({ tag }: { tag: string }) {
  const { done, copy } = useCopy(`#${tag}`)
  return (
    <button onClick={copy} style={{
      minHeight: 40, padding: '0 14px', borderRadius: 20, cursor: 'pointer', fontFamily: 'inherit',
      fontSize: 13, fontWeight: 600,
      border: `1px solid ${done ? 'rgba(18,212,180,.45)' : 'rgba(18,212,180,.22)'}`,
      background: done ? 'rgba(18,212,180,.14)' : 'rgba(18,212,180,.07)',
      color: done ? D.teal : 'rgba(18,212,180,.8)', transition: 'all .18s',
    }}>
      {done ? '✓ ' : '#'}{tag}
    </button>
  )
}

// ═══════════════════════════════════════════════════════════════
// VISUAL FRAME COMPONENTS — one per tool
// ═══════════════════════════════════════════════════════════════

// ── 1. INSTAGRAM FRAME — CaptionCraft ─────────────────────────
function InstagramFrame({ variant, businessName, platform }: {
  variant: CaptionVariant; businessName: string; platform: string
}) {
  const pColor = PLATFORM_COLORS[platform] ?? D.gold
  const initial = (businessName || 'B')[0].toUpperCase()
  const handle = '@' + businessName.toLowerCase().replace(/[^a-z0-9\s]/g,'').replace(/\s+/g,'_').slice(0,20)

  return (
    <div style={{ borderRadius: 14, border: `1.5px solid ${pColor}50`, background: D.card, overflow: 'hidden', boxShadow: `0 6px 28px ${pColor}12` }}>
      {/* Post header */}
      <div style={{ padding: '11px 14px', background: `linear-gradient(135deg,${D.navy},${D.card})`, borderBottom: `1px solid ${D.bdr}`, display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ width: 36, height: 36, borderRadius: '50%', background: `linear-gradient(135deg,${pColor},${pColor}88)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 800, color: '#fff', border: `2px solid ${pColor}55`, flexShrink: 0 }}>
          {initial}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: D.w }}>{businessName}</div>
          <div style={{ fontSize: 12.5, color: D.muted }}>{handle}</div>
        </div>
        <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 8px', borderRadius: 20, background: `${pColor}18`, border: `1px solid ${pColor}35`, color: pColor }}>{variant.label}</span>
      </div>
      {/* Color strip */}
      <div style={{ height: 3, background: `linear-gradient(90deg,${pColor}60,${D.teal}40,${pColor}30)` }}/>
      {/* Caption */}
      <div style={{ padding: '13px 14px 10px' }}>
        <p style={{ fontSize: 13.5, color: D.dim, lineHeight: 1.75, margin: '0 0 8px', whiteSpace: 'pre-wrap' }}>{variant.text}</p>
        {variant.hashtags.slice(0,5).map(t => (
          <span key={t} style={{ fontSize: 12, color: pColor, fontWeight: 600, marginRight: 5 }}>#{t}</span>
        ))}
      </div>
      {/* Footer */}
      <div style={{ padding: '9px 14px', borderTop: `1px solid ${D.bdr}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 12.5, color: D.muted }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: variant.char_count <= 150 ? D.teal : D.gl, display: 'inline-block', marginRight: 5 }}/>
          {variant.char_count} chars
        </span>
      </div>
    </div>
  )
}

// ── 2. AD UNIT FRAME — AdScribe ───────────────────────────────
function AdUnitFrame({ variant }: { variant: CaptionVariant }) {
  const lines = variant.text.split(/\n+/).filter(Boolean)
  const headline = lines[0] ?? ''
  const body     = lines.slice(1, -1).join('\n') || lines[1] || ''
  const cta      = lines[lines.length - 1] ?? 'Learn more'

  return (
    <div style={{ borderRadius: 14, border: `1.5px solid rgba(24,119,242,.35)`, background: D.card, overflow: 'hidden' }}>
      {/* Ad label */}
      <div style={{ padding: '8px 14px', background: 'rgba(24,119,242,.08)', borderBottom: `1px solid ${D.bdr}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: '#1877F2', letterSpacing: '1.5px', textTransform: 'uppercase' }}>Ad unit · {variant.label}</span>
        <span style={{ fontSize: 12, padding: '2px 7px', borderRadius: 4, background: 'rgba(24,119,242,.15)', color: '#1877F2', fontWeight: 700 }}>Sponsored</span>
      </div>
      {/* Image placeholder strip */}
      <div style={{ height: 48, background: `linear-gradient(90deg,${D.navy},rgba(24,119,242,.2),${D.navy})`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ fontSize: 12.5, color: D.muted, letterSpacing: '.5px' }}>[ Ad Creative / Image ]</span>
      </div>
      {/* Ad anatomy */}
      <div style={{ padding: '13px 14px' }}>
        {/* Headline */}
        <div style={{ marginBottom: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#1877F2', letterSpacing: '1px', textTransform: 'uppercase', marginBottom: 5, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span>Headline</span>
            <CopyBtn small text={headline} label="Copy" doneLabel="Copied"/>
          </div>
          <p style={{ fontSize: 16, fontWeight: 700, color: D.w, margin: 0, lineHeight: 1.3 }}>{headline}</p>
        </div>
        {/* Body */}
        {body && (
          <div style={{ marginBottom: 10, paddingTop: 10, borderTop: `1px solid ${D.bdr}` }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: D.muted, letterSpacing: '1px', textTransform: 'uppercase', marginBottom: 5, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>Body copy</span>
              <CopyBtn small text={body} label="Copy" doneLabel="Copied"/>
            </div>
            <p style={{ fontSize: 13.5, color: D.dim, margin: 0, lineHeight: 1.75 }}>{body}</p>
          </div>
        )}
        {/* CTA button */}
        <div style={{ paddingTop: 10, borderTop: `1px solid ${D.bdr}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ padding: '9px 20px', borderRadius: 8, background: '#1877F2', color: '#fff', fontSize: 13.5, fontWeight: 700, display: 'inline-block' }}>
            {cta}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── 3. COPYWRITER BRIEF FRAME — CopyBrain AI ──────────────────
function CopyBriefFrame({ variant }: { variant: CaptionVariant }) {
  const text  = variant.text
  const lines = text.split(/\n+/).filter(Boolean)

  // Try to identify Hook/Body/Proof/CTA sections
  const sections: Array<{ label: string; color: string; content: string }> = []
  let remaining = lines

  const hookLine = remaining.find(l => /hook|headline|opening/i.test(l))
  if (hookLine) {
    sections.push({ label: 'HOOK', color: D.gold, content: hookLine.replace(/^(hook|headline|opening)[:\-–\s]*/i, '') })
    remaining = remaining.filter(l => l !== hookLine)
  }

  const proofLine = remaining.find(l => /proof|testimonial|social|trust/i.test(l))
  if (proofLine) {
    sections.push({ label: 'PROOF', color: D.teal, content: proofLine.replace(/^(proof|testimonial|social|trust)[:\-–\s]*/i, '') })
    remaining = remaining.filter(l => l !== proofLine)
  }

  const ctaLine = remaining[remaining.length - 1]
  if (ctaLine && remaining.length > 1) {
    remaining = remaining.slice(0, -1)
    sections.unshift({ label: 'BODY', color: D.purple, content: remaining.join('\n') })
    sections.push({ label: 'CTA', color: D.green, content: ctaLine })
  } else {
    sections.unshift({ label: 'COPY', color: D.dim, content: remaining.join('\n') })
  }

  return (
    <div style={{ borderRadius: 14, border: `1.5px solid rgba(139,127,255,.3)`, background: D.card, overflow: 'hidden' }}>
      <div style={{ padding: '10px 14px', background: 'rgba(139,127,255,.06)', borderBottom: `1px solid ${D.bdr}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: D.purple, letterSpacing: '1.5px', textTransform: 'uppercase' }}>Copy brief · {variant.label}</span>
        <span style={{ fontSize: 12, color: D.muted }}>{variant.char_count} chars</span>
      </div>
      <div style={{ padding: '14px' }}>
        {sections.map(({ label, color, content }) => (
          <div key={label} style={{ display: 'flex', gap: 12, marginBottom: 14 }}>
            <div style={{ minWidth: 52, paddingTop: 2 }}>
              <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: '1px', textTransform: 'uppercase', color, display: 'block', lineHeight: 1 }}>{label}</span>
              <div style={{ width: 24, height: 2, background: color, borderRadius: 1, marginTop: 4 }}/>
            </div>
            <p style={{ flex: 1, fontSize: 13.5, color: D.dim, lineHeight: 1.75, margin: 0 }}>{content}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── 4. URGENCY FRAME — PromoBlast ─────────────────────────────
function UrgencyFrame({ variant }: { variant: CaptionVariant }) {
  const urgencyBadge = /flash|limited|today only|ends|deadline/i.test(variant.text) ? '⚡ FLASH PROMO' : '🔥 LIMITED OFFER'

  return (
    <div style={{ borderRadius: 14, border: `2px solid ${D.gold}55`, background: D.card, overflow: 'hidden', boxShadow: `0 4px 24px ${D.gold}12` }}>
      {/* Urgency banner */}
      <div style={{ padding: '8px 14px', background: `linear-gradient(90deg,${D.gold}20,${D.gl}14)`, borderBottom: `1px solid ${D.gold}30`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 12.5, fontWeight: 800, color: D.gl, letterSpacing: '1px' }}>{urgencyBadge}</span>
        <span style={{ fontSize: 12, fontWeight: 700, padding: '2px 9px', borderRadius: 20, background: `${D.gold}22`, border: `1px solid ${D.gold}40`, color: D.gl }}>
          {variant.label}
        </span>
      </div>
      {/* Content */}
      <div style={{ padding: '14px' }}>
        <p style={{ fontSize: 14, color: D.dim, lineHeight: 1.78, margin: '0 0 12px', whiteSpace: 'pre-wrap' }}>{variant.text}</p>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 12.5, color: D.muted }}>{variant.char_count} chars</span>
        </div>
      </div>
    </div>
  )
}

// ── 5. PLATFORM BIO FRAME — BioBuilder ────────────────────────
function PlatformBioFrame({ variant, platform }: { variant: CaptionVariant; platform: string }) {
  const pColor = PLATFORM_COLORS[platform] ?? D.gold
  const charLimits: Record<string, number> = { Instagram: 150, LinkedIn: 2600, Twitter: 160, Website: 500 }
  const limit = charLimits[platform] ?? 200
  const pct = Math.min(100, Math.round((variant.char_count / limit) * 100))

  return (
    <div style={{ borderRadius: 14, border: `1.5px solid ${pColor}35`, background: D.card, overflow: 'hidden' }}>
      {/* Platform header */}
      <div style={{ padding: '10px 14px', background: `${pColor}0a`, borderBottom: `1px solid ${D.bdr}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 12.5, fontWeight: 700, color: pColor }}>
          {platform} Profile Bio
        </span>
        <span style={{ fontSize: 12.5, fontWeight: 700, padding: '2px 9px', borderRadius: 20, background: `${pColor}15`, border: `1px solid ${pColor}30`, color: pColor }}>
          {variant.label}
        </span>
      </div>
      {/* Bio text */}
      <div style={{ padding: '14px' }}>
        <p style={{ fontSize: 13.5, color: D.dim, lineHeight: 1.75, margin: '0 0 12px', whiteSpace: 'pre-wrap' }}>{variant.text}</p>
        {/* Char progress */}
        <div style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ fontSize: 12, color: D.muted }}>{variant.char_count} / {limit} characters</span>
            <span style={{ fontSize: 12, color: pct > 90 ? D.red : pct > 75 ? D.gl : D.teal, fontWeight: 700 }}>{pct}%</span>
          </div>
          <div style={{ height: 3, borderRadius: 2, background: D.bdr, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${pct}%`, background: pct > 90 ? D.red : pct > 75 ? D.gl : D.teal, borderRadius: 2, transition: 'width .4s' }}/>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── 6. PRODUCT LISTING FRAME — ProductDescriber ───────────────
function ProductFrame({ variant, businessName }: { variant: CaptionVariant; businessName: string }) {
  const lines = variant.text.split(/\n+/).filter(Boolean)
  const productName = lines[0] ?? businessName
  const description = lines.slice(1).join('\n')

  return (
    <div style={{ borderRadius: 14, border: `1.5px solid rgba(34,197,94,.3)`, background: D.card, overflow: 'hidden' }}>
      {/* Product image placeholder */}
      <div style={{ height: 60, background: `linear-gradient(135deg,${D.navy},rgba(34,197,94,.12))`, display: 'flex', alignItems: 'center', padding: '0 14px', gap: 10 }}>
        <div style={{ width: 44, height: 44, borderRadius: 10, background: 'rgba(34,197,94,.15)', border: '1px solid rgba(34,197,94,.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>📦</div>
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: D.green, letterSpacing: '1px', textTransform: 'uppercase', marginBottom: 2 }}>Product · {variant.label}</div>
          <div style={{ fontSize: 13, fontWeight: 700, color: D.w }}>{productName}</div>
        </div>
      </div>
      <div style={{ padding: '14px' }}>
        {description && <p style={{ fontSize: 13.5, color: D.dim, lineHeight: 1.75, margin: '0 0 12px', whiteSpace: 'pre-wrap' }}>{description}</p>}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTop: `1px solid ${D.bdr}` }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <div style={{ padding: '6px 14px', borderRadius: 7, background: 'rgba(34,197,94,.12)', border: '1px solid rgba(34,197,94,.25)', fontSize: 12, fontWeight: 700, color: D.green }}>
              Add to cart
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── 7. REVIEW REQUEST FRAME — ReviewRequestor ─────────────────
function ReviewFrame({ variant }: { variant: CaptionVariant }) {
  return (
    <div style={{ borderRadius: 14, border: `1.5px solid rgba(37,211,102,.28)`, background: D.card, overflow: 'hidden' }}>
      <div style={{ padding: '10px 14px', background: 'rgba(37,211,102,.06)', borderBottom: `1px solid ${D.bdr}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: '#25D366', letterSpacing: '1.5px', textTransform: 'uppercase' }}>Review Request · {variant.label}</span>
        <span style={{ fontSize: 12, color: D.muted }}>Send via WhatsApp</span>
      </div>
      {/* WhatsApp-style sent bubble */}
      <div style={{ padding: '14px', display: 'flex', justifyContent: 'flex-end' }}>
        <div style={{ maxWidth: '85%', background: 'rgba(37,211,102,.18)', border: '1px solid rgba(37,211,102,.28)', borderRadius: '14px 14px 4px 14px', padding: '12px 14px', position: 'relative' }}>
          <p style={{ fontSize: 13.5, color: D.w, lineHeight: 1.72, margin: '0 0 8px', whiteSpace: 'pre-wrap' }}>{variant.text}</p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
            <span style={{ fontSize: 12, color: 'rgba(37,211,102,.6)' }}>{variant.char_count} chars</span>
            <span style={{ fontSize: 12.5, color: 'rgba(37,211,102,.8)' }}>✓✓</span>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── 8. PRICING CARD FRAME — PricingNarrator ───────────────────
function PricingFrame({ variant }: { variant: CaptionVariant }) {
  const lines = variant.text.split(/\n+/).filter(Boolean)
  const priceMatch = variant.text.match(/₦[\d,]+(?:K|M)?/g)

  return (
    <div style={{ borderRadius: 14, border: `1.5px solid ${D.gl}35`, background: D.card, overflow: 'hidden', boxShadow: `0 4px 20px ${D.gold}0d` }}>
      {/* Price header */}
      <div style={{ padding: '12px 16px', background: `linear-gradient(135deg,rgba(224,152,24,.1),${D.card})`, borderBottom: `1px solid ${D.bdr}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: D.gl, letterSpacing: '1px', textTransform: 'uppercase', marginBottom: 4 }}>Pricing narrative · {variant.label}</div>
          {priceMatch && <div style={{ fontSize: 22, fontWeight: 900, color: D.gl, fontFamily: "'Georgia',serif", lineHeight: 1 }}>{priceMatch[0]}</div>}
        </div>
        <div style={{ width: 36, height: 36, borderRadius: 8, background: `${D.gold}18`, border: `1px solid ${D.gold}35`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>💰</div>
      </div>
      <div style={{ padding: '14px' }}>
        <p style={{ fontSize: 13.5, color: D.dim, lineHeight: 1.78, margin: '0 0 12px', whiteSpace: 'pre-wrap' }}>{variant.text}</p>
      </div>
    </div>
  )
}

// ── Frame router — picks the right visual per tool ─────────────
function VariantFrame({ toolId, variant, businessName, platform, isActive }: {
  toolId: string; variant: CaptionVariant; businessName: string;
  platform: string; isActive: boolean
}) {
  switch (toolId) {
    case 'ad-scribe':          return <AdUnitFrame variant={variant}/>
    case 'copy-brain':         return <CopyBriefFrame variant={variant}/>
    case 'promo-blast':        return <UrgencyFrame variant={variant}/>
    case 'bio-builder':        return <PlatformBioFrame variant={variant} platform={platform}/>
    case 'product-describer':  return <ProductFrame variant={variant} businessName={businessName}/>
    case 'review-requestor':   return <ReviewFrame variant={variant}/>
    case 'pricing-narrator':   return <PricingFrame variant={variant}/>
    default:                   return <InstagramFrame variant={variant} businessName={businessName} platform={platform}/>
  }
}

// ═══════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════

export interface CaptionGroupOutputProps {
  outputJson:    CaptionOutput
  generationId:  string
  toolId:        string
  coinsSpent:    number
  deepDiveCost:  number
  onRegenerate?: () => void
  isSaved?:      boolean
  onSave?:       () => void
  businessName:  string
}

export function CaptionGroupOutput({
  outputJson, generationId, toolId, coinsSpent, deepDiveCost,
  onRegenerate, isSaved, onSave, businessName,
}: CaptionGroupOutputProps) {
  const [activeVariant, setActiveVariant] = useState(0)

  const variants    = outputJson.essentials?.variants ?? []
  const allHashtags = useMemo(() => [...new Set(variants.flatMap(v => v.hashtags ?? []))], [variants])
  const postingTime = outputJson.essentials?.posting_time ?? ''
  const platform    = outputJson.platform || 'Instagram'
  const headline    = outputJson.headline || 'Output generated'
  const pColor      = PLATFORM_COLORS[platform] ?? D.gold

  const allText = variants.map((v, i) =>
    `Variant ${i + 1} — ${v.label}\n${v.text}${v.hashtags.length ? '\n\n' + v.hashtags.map(h => `#${h}`).join(' ') : ''}`
  ).join('\n\n───\n\n')

  // Tool label for display
  const toolLabels: Record<string, string> = {
    'caption-craft': '✍️ CaptionCraft', 'ad-scribe': '📢 AdScribe',
    'copy-brain': '🧠 CopyBrain AI', 'promo-blast': '🔥 PromoBlast',
    'bio-builder': '👤 BioBuilder', 'product-describer': '📦 ProductDescriber',
    'review-requestor': '⭐ ReviewRequestor', 'pricing-narrator': '💰 PricingNarrator',
  }

  return (
    <DeepDiveProvider generationId={generationId} toolId={toolId} deepDiveCost={deepDiveCost} initialDeepDive={outputJson.deep_dive as any}>
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>

        <ResultHeader
          icon={(toolLabels[toolId] || '').split(' ')[0] || '✍️'} accent={typeof pColor === 'string' ? pColor : D.gold}
          headline={headline}
          meta={`${variants.length} version${variants.length !== 1 ? 's' : ''} · ${coinsText(coinsSpent)}`}
          onSave={onSave} isSaved={isSaved} onRegenerate={onRegenerate}
        />

        {/* Scrollable body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '14px' }}>

          {variants.length > 1 && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: D.dim, letterSpacing: '.6px', textTransform: 'uppercase' }}>
                {variants.length} versions to pick from
              </span>
              <span style={{ fontSize: 12.5, color: D.muted }}>Tap one to open it</span>
            </div>
          )}

          {/* Active variant frame */}
          {variants[activeVariant] && (
            <div style={{ marginBottom: 10 }}>
              <VariantFrame toolId={toolId} variant={variants[activeVariant]} businessName={businessName} platform={platform} isActive={true}/>
            </div>
          )}

          {/* Other versions: tap to open, or copy straight from here */}
          {variants.length > 1 && variants.map((variant, i) => (
            i === activeVariant ? null : (
              <CollapsedVariant key={i} variant={variant} pColor={typeof pColor === 'string' ? pColor : D.gold} onSelect={() => setActiveVariant(i)}/>
            )
          ))}
          {variants.length > 1 && (
            <div style={{ marginTop: 4 }}>
              <CopyBtn small text={allText} label={`Copy all ${variants.length} versions`} doneLabel="All copied"/>
            </div>
          )}

          {/* Hashtags */}
          {allHashtags.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 9 }}>
                <Hash size={14} style={{ color: D.teal }}/>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: D.dim, letterSpacing: '.6px', textTransform: 'uppercase' }}>All hashtags</span>
                <span style={{ marginLeft: 'auto' }}>
                  <CopyBtn small text={allHashtags.map(t => `#${t}`).join(' ')} label="Copy all" doneLabel="Copied"/>
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {allHashtags.map(tag => <HashPill key={tag} tag={tag}/>)}
              </div>
            </div>
          )}

          {/* Posting time */}
          {postingTime && (
            <div style={{ marginTop: 14, padding: '11px 14px', borderRadius: 10, background: 'rgba(224,152,24,.06)', border: '1px solid rgba(224,152,24,.2)', display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <Clock size={14} style={{ color: D.gl, marginTop: 2, flexShrink: 0 }}/>
              <div>
                <p style={{ fontSize: 13.5, fontWeight: 700, color: D.gl, margin: '0 0 2px' }}>Best time to use this</p>
                <p style={{ fontSize: 13.5, color: D.dim, margin: 0, lineHeight: 1.55 }}>{postingTime}</p>
              </div>
            </div>
          )}

          {/* Deep Dive trigger */}
          <div style={{ marginTop: 18 }}>
            <DeepDiveTrigger/>
          </div>
        </div>

        {/* Bottom bar: copy the open version (with its hashtags) or send it on WhatsApp */}
        {variants[activeVariant] && (
          <ResultFooter
            copyText={captionWithTags(variants[activeVariant].text, variants[activeVariant].hashtags)}
            copyLabel="Copy" copiedLabel="Copied"
            shareText={captionWithTags(variants[activeVariant].text, variants[activeVariant].hashtags)}
          />
        )}

        {/* Deep Dive drawer */}
        <DeepDiveDrawer headline={headline}/>
      </div>
    </DeepDiveProvider>
  )
}

// One of the other versions: tap the text to open it, or copy it from here.
function CollapsedVariant({ variant, pColor, onSelect }: { variant: CaptionVariant; pColor: string; onSelect: () => void }) {
  const full = captionWithTags(variant.text, variant.hashtags)
  return (
    <div style={{ background: D.faint, border: `1px solid ${D.bdr}`, borderRadius: 12, marginBottom: 8, overflow: 'hidden' }}>
      <button
        type="button" onClick={onSelect} aria-label={`Open the ${variant.label} version`}
        style={{ display: 'block', width: '100%', textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit', background: 'none', border: 'none', padding: '12px 14px 8px', minHeight: 44 }}
      >
        <span style={{ display: 'inline-block', fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: 20, marginBottom: 6, background: `${pColor}14`, border: `1px solid ${pColor}28`, color: pColor }}>{variant.label}</span>
        <span style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', fontSize: 14, color: D.dim, lineHeight: 1.55 }}>{variant.text}</span>
      </button>
      <div style={{ padding: '0 14px 12px', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <CopyBtn small text={full} label="Copy" doneLabel="Copied"/>
        <WhatsAppBtn small text={full} label="WhatsApp"/>
      </div>
    </div>
  )
}
