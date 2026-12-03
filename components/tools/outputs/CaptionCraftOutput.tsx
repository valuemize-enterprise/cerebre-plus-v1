'use client'
// ═══════════════════════════════════════════════════════════════
// /components/tools/outputs/CaptionCraftOutput.tsx
//
// GROUP 1 — CAPTION (covers all caption/short-copy tools)
// Unique to CaptionCraft: Instagram post preview frame that renders
// the caption as it would look inside a real social feed post.
//
// Tools using this component:
//   caption-craft, ad-scribe, copy-brain, promo-blast,
//   bio-builder, product-describer, review-requestor, pricing-narrator
// ═══════════════════════════════════════════════════════════════

import React, { useState, useMemo } from 'react'
import { Clock, Hash } from 'lucide-react'
import type { CaptionOutput, CaptionVariant, CaptionDeepDive } from '@/lib/tools/output-schemas'
import { DeepDiveProvider, DeepDiveTrigger, DeepDiveDrawer } from './DeepDiveDrawer'
import { useCopyText as useCopy, CopyBtn, WhatsAppBtn, ResultHeader, ResultFooter } from './result-kit'
import { captionWithTags, coinsText } from '@/lib/tools/share'

// ── Design tokens ─────────────────────────────────────────────
const D = {
  dark:   '#060C1A',
  navy:   '#0B1F3A',
  card:   '#0D2040',
  gold:   '#E09818',
  gl:     '#F5B830',
  teal:   '#12D4B4',
  w:      '#EBF2FC',
  dim:    'rgba(205,217,236,.72)',
  muted:  'rgba(205,217,236,.62)',
  faint:  'rgba(255,255,255,.04)',
  bdr:    'rgba(255,255,255,.08)',
}

// Platform colour map
const PLATFORM_COLORS: Record<string, { primary: string; bg: string; name: string }> = {
  Instagram: { primary: '#E1306C', bg: 'rgba(225,48,108,.1)',  name: 'Instagram' },
  Facebook:  { primary: '#1877F2', bg: 'rgba(24,119,242,.1)', name: 'Facebook'  },
  LinkedIn:  { primary: '#0A66C2', bg: 'rgba(10,102,194,.1)', name: 'LinkedIn'  },
  TikTok:    { primary: '#69C9D0', bg: 'rgba(105,201,208,.1)',name: 'TikTok'    },
  Twitter:   { primary: '#1DA1F2', bg: 'rgba(29,161,242,.1)', name: 'Twitter'   },
  WhatsApp:  { primary: '#25D366', bg: 'rgba(37,211,102,.1)', name: 'WhatsApp'  },
  All:       { primary: D.gold,    bg: 'rgba(224,152,24,.1)',  name: 'All'       },
}

function getPlatformColor(platform: string) {
  return PLATFORM_COLORS[platform] ?? PLATFORM_COLORS.Instagram
}

// ── Hashtag pill ───────────────────────────────────────────────
function HashPill({ tag }: { tag: string }) {
  const { done, copy } = useCopy(`#${tag}`)
  return (
    <button onClick={copy} style={{
      minHeight: 40, padding: '0 14px', borderRadius: 20, cursor: 'pointer', fontFamily: 'inherit',
      fontSize: 13, fontWeight: 600,
      border:  `1px solid ${done ? 'rgba(18,212,180,.45)' : 'rgba(18,212,180,.22)'}`,
      background: done ? 'rgba(18,212,180,.14)' : 'rgba(18,212,180,.06)',
      color: done ? D.teal : 'rgba(18,212,180,.8)',
      transition: 'all .18s',
    }}>
      {done ? '✓ ' : '#'}{tag}
    </button>
  )
}

// ── Instagram post preview frame ───────────────────────────────
interface PostPreviewProps {
  variant:      CaptionVariant
  platform:     string
  businessName: string
  isActive:     boolean
}

function PostPreview({ variant, platform, businessName, isActive }: PostPreviewProps) {
  const pColor = getPlatformColor(platform)

  // Derive a clean Instagram handle from business name
  const handle = '@' + businessName
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 20)

  // First initial of business name for avatar
  const initial = (businessName || 'B')[0].toUpperCase()

  const charLimit = platform === 'Instagram' ? 2200
    : platform === 'Facebook' ? 63206
    : platform === 'LinkedIn' ? 3000
    : platform === 'Twitter' ? 280
    : 1000

  const isOverLimit = variant.char_count > charLimit

  return (
    <div style={{
      borderRadius: 14,
      border: `1.5px solid ${isActive ? pColor.primary + '50' : D.bdr}`,
      overflow: 'hidden',
      background: D.card,
      transition: 'all .22s',
      boxShadow: isActive ? `0 8px 32px ${pColor.primary}18` : 'none',
    }}>
      {/* Post header — mimics social feed */}
      <div style={{
        padding: '12px 14px',
        background: `linear-gradient(135deg, ${D.navy}, ${D.card})`,
        borderBottom: `1px solid ${D.bdr}`,
        display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10,
      }}>
        {/* Avatar */}
        <div style={{
          width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
          background: `linear-gradient(135deg, ${pColor.primary}, ${pColor.primary}88)`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 15, fontWeight: 800, color: '#fff',
          border: `2px solid ${pColor.primary}50`,
        }}>
          {initial}
        </div>
        {/* Handle + platform */}
        <div style={{ flex: '1 1 120px', minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: D.w, lineHeight: 1.2, overflowWrap: 'anywhere' }}>{businessName}</div>
          <div style={{ fontSize: 12.5, color: D.muted, marginTop: 2, overflowWrap: 'anywhere' }}>{handle}</div>
        </div>
        {/* Variant label */}
        <div style={{
          fontSize: 12, fontWeight: 700, padding: '4px 10px', borderRadius: 20,
          background: isActive ? `${pColor.primary}18` : D.faint,
          border: `1px solid ${isActive ? pColor.primary + '35' : D.bdr}`,
          color: isActive ? pColor.primary : D.muted, letterSpacing: '.3px',
        }}>
          {variant.label}
        </div>
      </div>

      {/* Image placeholder */}
      <div style={{
        height: 4, width: '100%',
        background: `linear-gradient(90deg, ${pColor.primary}40, ${D.teal}30, ${pColor.primary}20)`,
      }}/>

      {/* Caption body */}
      <div style={{ padding: '14px 14px 10px' }}>
        <p style={{
          fontSize: 13.5, color: D.dim, lineHeight: 1.78,
          margin: 0, whiteSpace: 'pre-wrap',
          fontFamily: "'system-ui', sans-serif",
        }}>
          {variant.text}
        </p>
      </div>

      {/* Hashtags inside the post */}
      {variant.hashtags.length > 0 && (
        <div style={{ padding: '0 14px 12px', display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          {variant.hashtags.slice(0, 5).map(tag => (
            <span key={tag} style={{ fontSize: 12, color: pColor.primary, fontWeight: 600 }}>#{tag}</span>
          ))}
          {variant.hashtags.length > 5 && (
            <span style={{ fontSize: 12, color: D.muted }}>+{variant.hashtags.length - 5} more</span>
          )}
        </div>
      )}

      {/* Post footer: size check only. Copy and WhatsApp are in the bar at the bottom. */}
      <div style={{
        padding: '10px 14px',
        borderTop: `1px solid ${D.bdr}`,
        display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8,
      }}>
        <span style={{
          fontSize: 12.5, color: D.dim,
          display: 'flex', alignItems: 'center', gap: 6,
        }}>
          <span style={{
            width: 7, height: 7, borderRadius: '50%', display: 'inline-block',
            background: variant.char_count <= 150 ? D.teal : variant.char_count <= 280 ? D.gl : D.gold,
          }}/>
          {platform} · {variant.char_count} characters
          {isOverLimit && (
            <span style={{ color: '#FF8A8A', marginLeft: 3 }}>· Too long for {platform}</span>
          )}
        </span>
      </div>
    </div>
  )
}

// ── Deep Dive content renderer (caption-specific) ──────────────
function CaptionDeepDiveContent({ data }: { data: Record<string, unknown> }) {
  const deepDive = (data.deep_dive ?? data) as Partial<CaptionDeepDive>

  const sections: Array<{ key: keyof CaptionDeepDive; label: string }> = [
    { key: 'strategy_notes',      label: 'Why these captions work'    },
    { key: 'why_this_works',      label: 'Platform psychology'         },
    { key: 'brand_voice_analysis',label: 'Brand voice analysis'        },
    { key: 'ab_test_suggestion',  label: 'A/B test recommendation'     },
  ]

  return (
    <div>
      {sections.map(({ key, label }) => {
        const val = deepDive[key]
        if (!val) return null
        return <DeepDiveSection key={key} title={label} content={String(val)}/>
      })}

      {deepDive.alternative_angles && deepDive.alternative_angles.length > 0 && (
        <DeepDiveSection
          title="Alternative angles to explore"
          content={deepDive.alternative_angles}
        />
      )}
    </div>
  )
}

function DeepDiveSection({ title, content }: { title: string; content: string | string[] }) {
  const text = Array.isArray(content) ? content.join('\n') : content

  return (
    <div style={{ marginBottom: 22 }}>
      <div style={{
        fontSize: 12.5, fontWeight: 700, letterSpacing: '1px', textTransform: 'uppercase',
        color: D.teal, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6,
      }}>
        <span style={{ width: 6, height: 6, borderRadius: '50%', background: D.teal, display: 'inline-block' }}/>
        {title}
      </div>

      {Array.isArray(content) ? (
        <div>
          {content.map((item, i) => (
            <div key={i} style={{
              display: 'flex', gap: 10, alignItems: 'flex-start',
              padding: '8px 0', borderTop: i > 0 ? `1px solid ${D.bdr}` : 'none',
            }}>
              <span style={{
                minWidth: 20, height: 20, borderRadius: '50%',
                background: 'rgba(18,212,180,.1)', border: '1px solid rgba(18,212,180,.22)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 10.5, fontWeight: 800, color: D.teal, flexShrink: 0, marginTop: 1,
              }}>{i + 1}</span>
              <span style={{ fontSize: 13.5, color: D.dim, lineHeight: 1.7 }}>{item}</span>
            </div>
          ))}
        </div>
      ) : (
        <div style={{
          position: 'relative',
          background: 'rgba(18,212,180,.05)', border: `1px solid rgba(18,212,180,.15)`,
          borderRadius: 10, padding: '14px 16px',
        }}>
          <p style={{ fontSize: 13.5, color: D.dim, lineHeight: 1.8, margin: '0 0 10px', whiteSpace: 'pre-wrap' }}>
            {content}
          </p>
          <CopyBtn small text={text} label="Copy" doneLabel="Copied"/>
        </div>
      )}
    </div>
  )
}

// ── MAIN COMPONENT ─────────────────────────────────────────────
interface CaptionCraftOutputProps {
  outputJson:   CaptionOutput
  generationId: string
  toolId?:      string
  coinsSpent:   number
  deepDiveCost: number
  onRegenerate?: () => void
  isSaved?:     boolean
  onSave?:      () => void
  // Business context for the post preview
  businessName: string
}

export function CaptionCraftOutput({
  outputJson,
  generationId,
  toolId = 'caption-craft',
  coinsSpent,
  deepDiveCost,
  onRegenerate,
  isSaved,
  onSave,
  businessName,
}: CaptionCraftOutputProps) {

  const [activeVariant, setActiveVariant] = useState(0)
  const variants = outputJson.essentials?.variants ?? []
  const allHashtags = useMemo(
    () => [...new Set(variants.flatMap(v => v.hashtags ?? []))],
    [variants],
  )
  const postingTime  = outputJson.essentials?.posting_time ?? ''
  const platform     = outputJson.platform || 'Instagram'
  const pColor       = getPlatformColor(platform)
  const headline     = outputJson.headline || 'Captions generated'

  const allText = variants.map((v, i) =>
    `Variant ${i + 1} — ${v.label}\n${v.text}\n\nHashtags: ${v.hashtags.map(h => `#${h}`).join(' ')}`
  ).join('\n\n---\n\n')

  return (
    <DeepDiveProvider
      generationId={generationId}
      toolId={toolId}
      deepDiveCost={deepDiveCost}
      initialDeepDive={outputJson.deep_dive as any}
    >
      <style>{`
        @keyframes cc-spin { to { transform: rotate(360deg) } }
      `}</style>

      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>

        {/* ── Header ────────────────────────────────────────── */}
        <ResultHeader
          icon="✍️" accent={pColor.primary} headline={headline}
          meta={`${variants.length} caption${variants.length !== 1 ? 's' : ''} · ${coinsText(coinsSpent)}`}
          onSave={onSave} isSaved={isSaved} onRegenerate={onRegenerate}
        />

        {/* ── Scrollable content ────────────────────────────── */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '14px' }}>

          {/* How to choose between versions */}
          {variants.length > 1 && (
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6,
              marginBottom: 12,
            }}>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: D.dim, letterSpacing: '.6px', textTransform: 'uppercase' }}>
                {variants.length} versions to pick from
              </span>
              <span style={{ fontSize: 12.5, color: D.muted }}>Tap one to open it</span>
            </div>
          )}

          {/* Active variant — Instagram post preview */}
          {variants[activeVariant] && (
            <div style={{ marginBottom: 12 }}>
              <PostPreview
                variant={variants[activeVariant]}
                platform={platform}
                businessName={businessName}
                isActive={true}
              />
            </div>
          )}

          {/* Other variants — tap to open, or copy straight from here */}
          {variants.length > 1 && variants.map((variant, i) => (
            i === activeVariant ? null : (
              <VariantRow
                key={i} variant={variant} color={pColor.primary}
                onOpen={() => setActiveVariant(i)}
              />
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
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10,
              }}>
                <Hash size={14} style={{ color: D.teal }}/>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: D.dim, letterSpacing: '.6px', textTransform: 'uppercase' }}>
                  All hashtags
                </span>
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
            <div style={{
              marginTop: 16, padding: '11px 14px', borderRadius: 10,
              background: 'rgba(224,152,24,.06)', border: '1px solid rgba(224,152,24,.2)',
              display: 'flex', alignItems: 'flex-start', gap: 10,
            }}>
              <Clock size={14} style={{ color: D.gl, marginTop: 2, flexShrink: 0 }}/>
              <div>
                <p style={{ fontSize: 13.5, fontWeight: 700, color: D.gl, margin: '0 0 2px' }}>
                  Best time to post
                </p>
                <p style={{ fontSize: 13.5, color: D.dim, margin: 0, lineHeight: 1.55 }}>
                  {postingTime}
                </p>
              </div>
            </div>
          )}

          {/* Tell me more trigger */}
          <div style={{ marginTop: 18 }}>
            <DeepDiveTrigger/>
          </div>
        </div>

        {/* ── Bottom bar: copy this caption (with its hashtags) or send it on WhatsApp ── */}
        {variants[activeVariant] && (
          <ResultFooter
            copyText={captionWithTags(variants[activeVariant].text, variants[activeVariant].hashtags)}
            copyLabel="Copy" copiedLabel="Copied"
            shareText={captionWithTags(variants[activeVariant].text, variants[activeVariant].hashtags)}
          />
        )}

        {/* Deep Dive Drawer — slides up when "Tell me more" is tapped */}
        <DeepDiveDrawer
          headline={headline}
          renderContent={(data) => <CaptionDeepDiveContent data={data}/>}
        />
      </div>
    </DeepDiveProvider>
  )
}


// One of the other versions: tap the row to open it, or copy it from here.
function VariantRow({ variant, color, onOpen }: { variant: CaptionVariant; color: string; onOpen: () => void }) {
  return (
    <div
      style={{
        background: D.faint, border: `1px solid ${D.bdr}`, borderRadius: 12,
        marginBottom: 8, overflow: 'hidden',
      }}
    >
      <button
        type="button" onClick={onOpen}
        aria-label={`Open the ${variant.label} version`}
        style={{
          display: 'block', width: '100%', textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit',
          background: 'none', border: 'none', padding: '12px 14px 8px', minHeight: 44,
        }}
      >
        <span style={{
          display: 'inline-block', fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: 20, marginBottom: 6,
          background: `${color}15`, border: `1px solid ${color}30`, color,
        }}>
          {variant.label}
        </span>
        <span style={{
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
          fontSize: 14, color: D.dim, lineHeight: 1.55,
        }}>
          {variant.text}
        </span>
      </button>
      <div style={{ padding: '0 14px 12px', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <CopyBtn small text={captionWithTags(variant.text, variant.hashtags)} label="Copy" doneLabel="Copied"/>
        <WhatsAppBtn small text={captionWithTags(variant.text, variant.hashtags)} label="WhatsApp"/>
      </div>
    </div>
  )
}
