'use client'
/**
 * CopywritingOutput.tsx
 * Handles: carousel + sequence layouts
 * Tools: CaptionCraft, CopyBrain AI, AdScribe, PromoBlast, BioBuilder,
 *        VideoScriptForge, EmailScribe, BlogBrain, PressRelease AI, etc.
 *
 * UX: Platform tabs → pick a version → Copy or Send on WhatsApp (bar stays in view)
 */

import React, { useState } from 'react'
import { Clock, Hash } from 'lucide-react'
import type { ParsedSection } from '@/lib/tools/output-parsers'
import type { ActProps }       from '@/components/tools/OutputRenderer'
import { useCopyText, CopyBtn, ResultHeader, ResultFooter } from './result-kit'
import { captionWithTags, coinsText } from '@/lib/tools/share'

// ── Tokens ─────────────────────────────────────────────────────
const GOLD  = '#E09818', GL = '#F5B830', TEAL = '#12D4B4'
const WA_G  = '#25D366', W  = '#EBF2FC'
const DIM   = 'rgba(205,217,236,.78)', MUTED = 'rgba(205,217,236,.62)'
const FAINT = 'rgba(255,255,255,.05)', BDR = 'rgba(255,255,255,.09)'
const N2    = '#0D2040'

const PLAT: Record<string, string> = {
  Instagram:'#E1306C', Facebook:'#1877F2', LinkedIn:'#0A66C2',
  TikTok:'#69C9D0', Twitter:'#1DA1F2', WhatsApp:WA_G, YouTube:'#FF0000',
}

// ── Hashtag pill (tap to copy that one) ────────────────────────
function HashPill({ tag }: { tag: string }) {
  const { done, copy } = useCopyText(`#${tag.replace(/^#/, '')}`)
  return (
    <button type="button" onClick={copy} style={{
      padding:'0 13px', minHeight:40, borderRadius:20, cursor:'pointer', fontFamily:'inherit',
      fontSize:13, fontWeight:600, border:`1px solid ${done ? 'rgba(18,212,180,.4)' : 'rgba(18,212,180,.22)'}`,
      background: done ? 'rgba(18,212,180,.14)' : 'rgba(18,212,180,.07)',
      color: done ? TEAL : 'rgba(18,212,180,.95)', transition:'all .18s',
    }}>
      {done ? '✓ ' : '#'}{tag.replace(/^#/, '')}
    </button>
  )
}

// ── Variant card ───────────────────────────────────────────────
function VariantCard({ section, index, isActive, onClick, isSequence = false }: {
  section: ParsedSection; index: number; isActive: boolean; onClick: () => void; isSequence?: boolean
}) {
  const platformColor = section.platform ? (PLAT[section.platform] ?? GOLD) : GOLD

  // Clean text — strip markdown
  const text = section.text
    .replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '').trim()

  const body = section.subject ? `Subject: ${section.subject}\n\n${text}` : text
  const full = captionWithTags(body, section.hashtags ?? [])
  const charCount = text.length
  const showLabel = !!section.label && !/variant|option|version/i.test(section.label)
  const title = isSequence
    ? (section.label || `Step ${index + 1}`)
    : `Version ${index + 1}${showLabel ? ` · ${section.label}` : ''}`

  return (
    <div style={{
      background: isActive ? 'rgba(224,152,24,.07)' : FAINT,
      border: `1px solid ${isActive ? 'rgba(224,152,24,.35)' : BDR}`,
      borderRadius:12, marginBottom:10, overflow:'hidden',
      transition:'all .2s',
    }}>
      {/* Tap the header to open this version */}
      <button type="button" onClick={onClick} aria-expanded={isActive} style={{
        display:'block', width:'100%', textAlign:'left', background:'none', border:'none',
        padding:'12px 14px', minHeight:48, cursor:'pointer', fontFamily:'inherit',
      }}>
        <span style={{
          display:'inline-block', fontSize:12.5, fontWeight:700, padding:'3px 11px', borderRadius:20,
          background: isActive ? `${platformColor}20` : FAINT,
          border:`1px solid ${isActive ? platformColor + '40' : BDR}`,
          color: isActive ? platformColor : DIM, letterSpacing:'.2px',
        }}>
          {title}
        </span>
        {!isActive && (
          <span style={{ display:'-webkit-box', WebkitLineClamp:2, WebkitBoxOrient:'vertical', overflow:'hidden', fontSize:14, color:DIM, lineHeight:1.55, marginTop:8 }}>
            {section.subject ? section.subject : text}
          </span>
        )}
      </button>

      {isActive && (
        <div style={{ padding:'0 14px 14px' }}>
          {section.subject && (
            <p style={{ fontSize:15.5, fontWeight:700, color:W, lineHeight:1.4, margin:'0 0 8px' }}>{section.subject}</p>
          )}
          <p style={{ fontSize:15, color:W, lineHeight:1.7, margin:'0 0 10px', whiteSpace:'pre-wrap' }}>
            {text}
          </p>
          <p style={{ fontSize:12.5, color:MUTED, display:'flex', alignItems:'center', gap:6, margin:0 }}>
            <span style={{ width:7, height:7, borderRadius:'50%', background:charCount < 150 ? TEAL : charCount < 220 ? GL : MUTED, display:'inline-block' }}/>
            {charCount} characters · {charCount < 150 ? 'Short, easy to read' : charCount < 280 ? 'Good length' : 'A little long, trim if you can'}
          </p>
        </div>
      )}
    </div>
  )
}

// ── Platform tab ───────────────────────────────────────────────
function PlatformTab({ platform, active, onClick }: { platform: string; active: boolean; onClick: () => void }) {
  const color = PLAT[platform] ?? GOLD
  return (
    <button type="button" onClick={onClick} style={{
      display:'flex', alignItems:'center', gap:6,
      padding:'0 16px', minHeight:46, cursor:'pointer', fontFamily:'inherit',
      fontSize:14, fontWeight: active ? 700 : 500,
      color: active ? color : DIM,
      background:'none', border:'none',
      borderBottom: `2px solid ${active ? color : 'transparent'}`,
      transition:'all .15s', whiteSpace:'nowrap', flexShrink:0,
    }}>
      <span style={{ width:8, height:8, borderRadius:'50%', background: active ? color : MUTED }}/>
      {platform}
    </button>
  )
}

// ── Main ───────────────────────────────────────────────────────
interface Props {
  copy:        ParsedSection[]
  guidance:    ParsedSection[]
  allText:     string
  isStreaming?: boolean
  toolName?:   string
  coinsSpent?: number
  onRegenerate?: () => void
  isSaved?:    boolean
  onSave?:     () => void
  toolId?:     string
  toolCategory?: ActProps['toolCategory']
  generationId?: string
  layout?:     string   // 'sequence' = steps in order (emails, scripts); anything else = versions to pick from
}

export function CopywritingOutput({
  copy, guidance, allText, isStreaming, toolName, coinsSpent,
  onRegenerate, isSaved, onSave, layout,
}: Props) {
  const isSeq = layout === 'sequence'
  // Detect platforms from sections
  const platforms = [...new Set(copy.map(s => s.platform).filter(Boolean))] as string[]
  const hasMultiplePlatforms = platforms.length > 1
  const [activePlatform, setActivePlatform] = useState(platforms[0] ?? '')

  // Filter copy sections by active platform (or show all if single platform)
  const visibleSections = hasMultiplePlatforms && activePlatform
    ? copy.filter(s => s.platform === activePlatform || !s.platform)
    : copy

  // Active variant index
  const [activeVariant, setActiveVariant] = useState(0)

  // Aggregate hashtags from all copy sections
  const allHashtags = [...new Set(copy.flatMap(s => s.hashtags ?? []))]

  // Find timing hints from guidance or section timing fields
  const timingHint = copy.find(s => s.timing)?.timing
    ?? guidance.find(s => s.text.toLowerCase().includes('time') || s.text.toLowerCase().includes('when'))?.text.split('\n')[0]

  const strip = (t: string) => t.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1').replace(/^#{1,6}\s+/gm, '').trim()
  const activeSection = visibleSections[Math.min(activeVariant, Math.max(0, visibleSections.length - 1))]
  const sectionText = (s: ParsedSection) => captionWithTags(s.subject ? `Subject: ${s.subject}\n\n${strip(s.text)}` : strip(s.text), s.hashtags ?? [])
  const allVariantsText = visibleSections.map(sectionText).join('\n\n---\n\n')
  // A set of steps is copied whole; a set of versions copies the one you are looking at
  const activeText = isSeq ? allVariantsText : activeSection ? sectionText(activeSection) : allText

  return (
    <>
      <div style={{ display:'flex', flexDirection:'column', height:'100%', minHeight:0 }}>
        <ResultHeader
          icon="✍️" accent={GOLD} headline={toolName || 'Your result'}
          meta={coinsSpent ? `${visibleSections.length} ${isSeq ? 'step' : 'version'}${visibleSections.length === 1 ? '' : 's'} · ${coinsText(coinsSpent)}` : undefined}
          onSave={onSave} isSaved={isSaved}
          onRegenerate={isStreaming ? undefined : onRegenerate}
        />

        {/* Platform tabs (if multiple platforms) */}
        {hasMultiplePlatforms && (
          <div className="co-platform-tabs" style={{ display:'flex', borderBottom:`1px solid ${BDR}`, overflowX:'auto', scrollbarWidth:'none' }}>
            {platforms.map(p => (
              <PlatformTab key={p} platform={p} active={activePlatform === p} onClick={() => { setActivePlatform(p); setActiveVariant(0) }}/>
            ))}
          </div>
        )}

        {/* Scrollable content area */}
        <div style={{ flex:1, overflowY:'auto', padding:'14px' }}>

          {/* Streaming skeleton */}
          {isStreaming && copy.length === 0 && (
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              {[90, 75, 85].map((w, i) => (
                <div key={i} style={{ height:80, borderRadius:12, background:FAINT, animation:`or-pulse 1.4s ${i*.15}s ease infinite` }}/>
              ))}
            </div>
          )}

          {/* Version count + copy them all */}
          {visibleSections.length > 1 && !isStreaming && (
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:8, marginBottom:10 }}>
              <span style={{ fontSize:14, fontWeight:700, color:DIM }}>
                {isSeq ? `${visibleSections.length} steps, in order` : `${visibleSections.length} versions to pick from`}
              </span>
              {!isSeq && <CopyBtn text={allVariantsText} label={`Copy all ${visibleSections.length}`} small />}
            </div>
          )}

          {/* Variant cards */}
          {visibleSections.map((section, i) => (
            <VariantCard
              key={section.id}
              section={section}
              index={i}
              isActive={i === activeVariant}
              onClick={() => setActiveVariant(i)}
              isSequence={isSeq}
            />
          ))}

          {/* Hashtags */}
          {allHashtags.length > 0 && (
            <div style={{ marginTop:4 }}>
              <div style={{ display:'flex', alignItems:'center', flexWrap:'wrap', gap:8, marginBottom:9 }}>
                <Hash size={14} style={{ color:TEAL }}/>
                <span style={{ fontSize:12, fontWeight:700, color:DIM, letterSpacing:'1px', textTransform:'uppercase' }}>All hashtags</span>
                <CopyBtn text={allHashtags.map(t => `#${t.replace(/^#/, '')}`).join(' ')} label="Copy all" small />
              </div>
              <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
                {allHashtags.map(tag => <HashPill key={tag} tag={tag}/>)}
              </div>
            </div>
          )}

          {/* Posting time */}
          {timingHint && (
            <div style={{ marginTop:14, padding:'10px 14px', borderRadius:10, background:'rgba(224,152,24,.07)', border:'1px solid rgba(224,152,24,.22)', display:'flex', alignItems:'flex-start', gap:10 }}>
              <Clock size={16} style={{ color:GL, marginTop:2, flexShrink:0 }}/>
              <div>
                <p style={{ fontSize:13.5, fontWeight:700, color:GL, margin:'0 0 2px' }}>Best time to post</p>
                <p style={{ fontSize:13.5, color:DIM, margin:0, lineHeight:1.55 }}>{timingHint}</p>
              </div>
            </div>
          )}

          {/* Guidance sections (collapsed) */}
          {guidance.map(g => (
            <GuidanceBlock key={g.id} section={g}/>
          ))}
        </div>

        {/* Bottom bar: copy or send the version you are looking at */}
        {!isStreaming && activeText && (
          <ResultFooter copyText={activeText} copyLabel={isSeq ? 'Copy all' : 'Copy'} copiedLabel="Copied" shareText={activeText} shareLabel={isSeq ? 'WhatsApp' : undefined} />
        )}
      </div>
    </>
  )
}

// ── Guidance block (collapsed strategy notes) ──────────────────
function GuidanceBlock({ section }: { section: ParsedSection }) {
  const [open, setOpen] = useState(false)
  return (
    <div style={{ marginTop:12, border:`1px solid rgba(18,212,180,.18)`, borderRadius:10, overflow:'hidden' }}>
      <button type="button" onClick={() => setOpen(!open)} style={{ width:'100%', display:'flex', alignItems:'center', justifyContent:'space-between', padding:'0 14px', minHeight:48, background:'rgba(18,212,180,.05)', border:'none', cursor:'pointer', fontFamily:'inherit' }}>
        <span style={{ fontSize:12.5, fontWeight:700, color:TEAL, letterSpacing:'1px', textTransform:'uppercase' }}>
          {section.label || 'Tips for using this'}
        </span>
        <span style={{ fontSize:16, color:TEAL, transform: open ? 'rotate(180deg)' : 'none', transition:'transform .2s' }}>▾</span>
      </button>
      {open && (
        <div style={{ padding:'10px 14px', borderTop:`1px solid rgba(18,212,180,.14)` }}>
          <p style={{ fontSize:14, color:DIM, lineHeight:1.7, margin:0, whiteSpace:'pre-wrap' }}>
            {section.text.replace(/\*\*(.+?)\*\*/g,'$1')}
          </p>
        </div>
      )}
    </div>
  )
}
