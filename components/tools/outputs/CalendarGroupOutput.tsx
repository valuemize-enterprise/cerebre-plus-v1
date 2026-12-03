'use client'
// ═══════════════════════════════════════════════════════════════
// /components/tools/outputs/CalendarGroupOutput.tsx
//
// Group 8 — Content Calendar
// Tools: content-calendar (visual-content-calendar shares this)
//
// Layer 2: This Week strip — 7 day cards, today highlighted,
//           tap to expand day detail + caption hint.
// Layer 3: Full month grid in Deep Dive drawer (4 weeks × 7 days)
// ═══════════════════════════════════════════════════════════════

import React, { useState, useMemo } from 'react'
import type { CalendarOutput, CalendarPost } from '@/lib/tools/output-schemas'
import { DeepDiveProvider, DeepDiveTrigger, DeepDiveDrawer } from './DeepDiveDrawer'
import { useCopyText as useCopy, CopyPill, CopyIconBtn, ResultHeader, ResultFooter } from './result-kit'
import { coinsText } from '@/lib/tools/share'

// ── Tokens ─────────────────────────────────────────────────────
const D = {
  dark:'#060C1A', navy:'#0B1F3A', card:'#0D2040',
  gold:'#E09818', gl:'#F5B830',   teal:'#12D4B4',
  green:'#22C55E', red:'#E55252', purple:'#8B7FFF', amber:'#F97316',
  w:'#EBF2FC', dim:'rgba(205,217,236,.78)',
  muted:'rgba(205,217,236,.62)', faint:'rgba(255,255,255,.04)', bdr:'rgba(255,255,255,.08)',
}

const PLATFORM_DOT: Record<string, string> = {
  Instagram:'#E1306C', Facebook:'#1877F2', LinkedIn:'#0A66C2',
  TikTok:'#69C9D0', Twitter:'#1DA1F2', WhatsApp:'#25D366', YouTube:'#FF0000',
}

const POST_TYPE_COLOR: Record<string, string> = {
  Reel:'#E1306C', Carousel:'#8B7FFF', Story:'#F97316',
  Static:'#3B82F6', WhatsApp:'#25D366',
}

const DAY_ABBR = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']


// ── Platform dot badge ─────────────────────────────────────────
function PlatformBadge({ platform }: { platform: string }) {
  const color = PLATFORM_DOT[platform] ?? D.muted
  return (
    <span style={{ fontSize:12, fontWeight:700, padding:'2px 6px', borderRadius:20, background:`${color}18`, border:`1px solid ${color}35`, color, whiteSpace:'nowrap' }}>
      {platform}
    </span>
  )
}

// ── Post type chip ─────────────────────────────────────────────
function PostTypeChip({ type }: { type: string }) {
  const color = POST_TYPE_COLOR[type] ?? D.muted
  return (
    <span style={{ fontSize:12, fontWeight:700, padding:'1px 6px', borderRadius:4, background:`${color}14`, color }}>
      {type}
    </span>
  )
}

// ── Single day card (compact) ──────────────────────────────────
function DayCard({ post, isToday, isSelected, onClick }: {
  post: CalendarPost; isToday: boolean; isSelected: boolean; onClick: () => void
}) {
  const platColor = PLATFORM_DOT[post.platform] ?? D.teal
  return (
    <button type="button" onClick={onClick} aria-label={`${post.day}: ${post.platform} ${post.post_type}`} style={{
      flex:'1 1 0', minWidth:0, padding:'8px 6px', borderRadius:10,
      border:`1.5px solid ${isSelected ? D.teal + '55' : isToday ? D.gl + '40' : D.bdr}`,
      background: isSelected ? 'rgba(18,212,180,.08)' : isToday ? 'rgba(245,184,48,.06)' : D.faint,
      cursor:'pointer', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:4,
      transition:'all .15s', fontFamily:'inherit', minHeight:64,
    }}>
      {/* Day abbr */}
      <span style={{ fontSize:12, fontWeight:700, color: isToday ? D.gl : D.muted, letterSpacing:'.5px', textTransform:'uppercase' }}>
        {post.day ? post.day.split(' ')[0]?.slice(0,3) ?? '' : ''}
      </span>
      {/* Date number */}
      <span style={{ fontSize:16, fontWeight:800, color: isToday ? D.gl : isSelected ? D.teal : D.w, lineHeight:1 }}>
        {post.date}
      </span>
      {/* Platform dot (the full platform and post type are in the list below) */}
      <div style={{ width:8, height:8, borderRadius:'50%', background: platColor }}/>
    </button>
  )
}

// ── Expanded day detail panel ──────────────────────────────────
function DayDetail({ post }: { post: CalendarPost }) {
  const platColor = PLATFORM_DOT[post.platform] ?? D.teal
  const copyText  = `${post.day}\n${post.theme}\n\n${post.caption_hint}`
  const { done, failed, copy } = useCopy(copyText)

  return (
    <div style={{ borderRadius:12, border:`1px solid ${platColor}30`, background:`${platColor}06`, padding:'14px', marginTop:10 }}>
      {/* Day header */}
      <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:12, flexWrap:'wrap' }}>
        <span style={{ fontSize:13, fontWeight:700, color:D.w }}>{post.day}</span>
        <PlatformBadge platform={post.platform}/>
        <PostTypeChip type={post.post_type}/>
      </div>
      {/* Theme */}
      <div style={{ marginBottom:10 }}>
        <p style={{ fontSize:12, fontWeight:700, color:D.muted, letterSpacing:'1.2px', textTransform:'uppercase', margin:'0 0 4px' }}>Content theme</p>
        <p style={{ fontSize:14, fontWeight:700, color:D.w, margin:0, lineHeight:1.5 }}>{post.theme}</p>
      </div>
      {/* Caption hint */}
      {post.caption_hint && (
        <div style={{ marginBottom:12 }}>
          <p style={{ fontSize:12, fontWeight:700, color:D.muted, letterSpacing:'1.2px', textTransform:'uppercase', margin:'0 0 4px' }}>Caption hook</p>
          <p style={{ fontSize:13.5, color:D.dim, lineHeight:1.7, margin:0, fontStyle:'italic' }}>"{post.caption_hint}"</p>
        </div>
      )}
      <div style={{ display:'flex', justifyContent:'flex-end' }}>
        <CopyPill done={done} failed={failed} onClick={copy} label="Copy brief" doneLabel="Copied"/>
      </div>
    </div>
  )
}

// ── Month grid (Deep Dive content) ────────────────────────────
function MonthGrid({ data }: { data: Record<string, unknown> }) {
  const deepDive = data.deep_dive as any
  const weeks    = deepDive?.full_month as Array<{ week: number; posts: CalendarPost[] }> | undefined
  const strategy = deepDive?.content_strategy as string | undefined
  const rhythm   = deepDive?.posting_rhythm   as string | undefined

  if (!weeks?.length) {
    return (
      <div style={{ padding:'20px', textAlign:'center', color:D.muted, fontSize:13 }}>
        Full month content will appear here after Deep Dive is generated.
      </div>
    )
  }

  return (
    <div>
      {strategy && (
        <div style={{ marginBottom:20 }}>
          <p style={{ fontSize:12.5, fontWeight:700, color:D.teal, letterSpacing:'1.2px', textTransform:'uppercase', marginBottom:8 }}>Content strategy</p>
          <p style={{ fontSize:13.5, color:D.dim, lineHeight:1.75, margin:0 }}>{strategy}</p>
        </div>
      )}
      {weeks.map(week => (
        <div key={week.week} style={{ marginBottom:20 }}>
          <p style={{ fontSize:12.5, fontWeight:700, color:D.muted, letterSpacing:'1.2px', textTransform:'uppercase', marginBottom:10 }}>Week {week.week}</p>
          <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
            {(week.posts ?? []).map((post, pi) => (
              <div key={pi} style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 12px', borderRadius:9, background:D.faint, border:`1px solid ${D.bdr}` }}>
                <span style={{ fontSize:12.5, fontWeight:700, color:D.muted, minWidth:90, flexShrink:0 }}>{post.day}</span>
                <PlatformBadge platform={post.platform}/>
                <PostTypeChip type={post.post_type}/>
                <p style={{ fontSize:12.5, color:D.dim, margin:0, flex:1, lineHeight:1.4, overflow:'hidden', display:'-webkit-box', WebkitLineClamp:1, WebkitBoxOrient:'vertical' }}>{post.theme}</p>
              </div>
            ))}
          </div>
        </div>
      ))}
      {rhythm && (
        <div style={{ padding:'12px 14px', borderRadius:10, background:'rgba(18,212,180,.06)', border:'1px solid rgba(18,212,180,.2)' }}>
          <p style={{ fontSize:12.5, fontWeight:700, color:D.teal, letterSpacing:'1px', textTransform:'uppercase', marginBottom:6 }}>Posting rhythm</p>
          <p style={{ fontSize:13, color:D.dim, lineHeight:1.7, margin:0 }}>{rhythm}</p>
        </div>
      )}
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════

export interface CalendarGroupOutputProps {
  outputJson:    CalendarOutput
  generationId:  string
  toolId:        string
  coinsSpent:    number
  deepDiveCost:  number
  onRegenerate?: () => void
  isSaved?:      boolean
  onSave?:       () => void
}

export function CalendarGroupOutput({
  outputJson, generationId, toolId, coinsSpent, deepDiveCost,
  onRegenerate, isSaved, onSave,
}: CalendarGroupOutputProps) {
  const thisWeek   = outputJson.essentials?.this_week ?? []
  const topTheme   = outputJson.essentials?.top_theme ?? ''
  const month      = outputJson.month ?? ''
  const totalPosts = outputJson.total_posts ?? 0
  const headline   = outputJson.headline ?? 'Content calendar generated'

  const [selectedDay, setSelectedDay] = useState<number | null>(null)

  const allText = useMemo(() =>
    thisWeek.map(p => `${p.day} · ${p.platform} ${p.post_type}\nTheme: ${p.theme}\nHook: ${p.caption_hint}`).join('\n\n'),
  [thisWeek])

  // Determine today's date to highlight it
  const today = new Date().getDate()

  return (
    <DeepDiveProvider generationId={generationId} toolId={toolId} deepDiveCost={deepDiveCost} initialDeepDive={outputJson.deep_dive as any}>
      <style>{`
        @media(max-width:600px){
          .cal-week-strip{gap:4px!important}
        }
      `}</style>

      <div style={{ display:'flex', flexDirection:'column', height:'100%', minHeight:0 }}>

        <ResultHeader
          icon="📅" accent={D.teal} headline={headline}
          meta={`${month}${totalPosts ? ' · ' + totalPosts + ' posts' : ''} · ${coinsText(coinsSpent)}`}
          onSave={onSave} isSaved={isSaved} onRegenerate={onRegenerate}
        />

        {/* Scrollable body */}
        <div style={{ flex:1, overflowY:'auto', padding:'14px' }}>

          {/* Month theme banner */}
          {topTheme && (
            <div style={{ padding:'10px 14px', borderRadius:10, background:'rgba(18,212,180,.06)', border:'1px solid rgba(18,212,180,.2)', marginBottom:14, display:'flex', alignItems:'flex-start', gap:8 }}>
              <span style={{ fontSize:15, flexShrink:0 }}>🎯</span>
              <div>
                <p style={{ fontSize:12, fontWeight:700, color:D.teal, letterSpacing:'1.2px', textTransform:'uppercase', margin:'0 0 3px' }}>Month anchor theme</p>
                <p style={{ fontSize:13.5, fontWeight:600, color:D.w, margin:0, lineHeight:1.5 }}>{topTheme}</p>
              </div>
            </div>
          )}

          {/* This week label */}
          <p style={{ fontSize:12.5, fontWeight:700, color:D.muted, letterSpacing:'1.2px', textTransform:'uppercase', marginBottom:10 }}>
            This week — {thisWeek.length} posts scheduled
          </p>

          {/* 7-day horizontal strip */}
          {thisWeek.length > 0 && (
            <div className="cal-week-strip" style={{ display:'flex', gap:6, marginBottom:14 }}>
              {thisWeek.map((post, i) => (
                <DayCard
                  key={i} post={post}
                  isToday={post.date === today}
                  isSelected={selectedDay === i}
                  onClick={() => setSelectedDay(selectedDay === i ? null : i)}
                />
              ))}
            </div>
          )}

          {/* Expanded day detail */}
          {selectedDay !== null && thisWeek[selectedDay] && (
            <DayDetail post={thisWeek[selectedDay]}/>
          )}

          {/* Post list below the strip (full this-week schedule) */}
          <div style={{ marginTop:16 }}>
            <p style={{ fontSize:12.5, fontWeight:700, color:D.muted, letterSpacing:'1.2px', textTransform:'uppercase', marginBottom:10 }}>Full week schedule</p>
            {thisWeek.map((post, i) => (
              <WeekRow
                key={i} post={post} selected={selectedDay === i}
                onToggle={() => setSelectedDay(selectedDay === i ? null : i)}
              />
            ))}
          </div>

          <div style={{ marginTop:18 }}>
            <DeepDiveTrigger/>
          </div>
        </div>

        {/* Bottom bar: copy this week's plan, or send it on WhatsApp (to whoever posts for you) */}
        <ResultFooter copyText={allText} copyLabel="Copy" copiedLabel="Copied" shareText={allText}/>

        <DeepDiveDrawer headline={headline} renderContent={data => <MonthGrid data={data}/>}/>
      </div>
    </DeepDiveProvider>
  )
}


// One post in the week. Tap the row to open it; the copy button copies the brief.
function WeekRow({ post, selected, onToggle }: { post: CalendarPost; selected: boolean; onToggle: () => void }) {
  const platColor = PLATFORM_DOT[post.platform] ?? D.teal
  const brief = `${post.day}\n${post.theme}\n\n${post.caption_hint}`
  return (
    <div style={{
      display:'flex', alignItems:'flex-start', gap:10, padding:'10px 12px',
      borderRadius:10, background: selected ? `${platColor}08` : D.faint,
      border:`1px solid ${selected ? platColor + '30' : D.bdr}`,
      marginBottom:7,
    }}>
      <div style={{ width:3, alignSelf:'stretch', borderRadius:2, background:platColor, flexShrink:0, minHeight:40 }}/>
      <button type="button" onClick={onToggle} style={{ flex:1, minWidth:0, textAlign:'left', background:'none', border:'none', padding:0, cursor:'pointer', fontFamily:'inherit', minHeight:44 }}>
        <span style={{ display:'flex', alignItems:'center', gap:6, marginBottom:4, flexWrap:'wrap' }}>
          <span style={{ fontSize:13.5, fontWeight:700, color:D.w }}>{post.day}</span>
          <PlatformBadge platform={post.platform}/>
          <PostTypeChip type={post.post_type}/>
        </span>
        <span style={{ display:'block', fontSize:14, color:D.dim, lineHeight:1.55 }}>{post.theme}</span>
        {post.caption_hint && (
          <span style={{ display:'block', fontSize:13, color:D.muted, margin:'3px 0 0', lineHeight:1.5, fontStyle:'italic' }}>"{post.caption_hint}"</span>
        )}
      </button>
      <CopyIconBtn text={brief} label={`Copy the ${post.day} plan`}/>
    </div>
  )
}
