'use client'
// ═══════════════════════════════════════════════════════════════
// /components/tools/outputs/EmailGroupOutput.tsx
//
// Group 5 — Email Sequences
// Tools: email-scribe
//
// Visual: Email client inbox simulation — each email as an unread
// row. Tap to expand and read the full email. Copy per email.
// Deep Dive: full email bodies for all emails in the sequence.
// ═══════════════════════════════════════════════════════════════

import React, { useState, useMemo } from 'react'
import { Copy, Mail, ChevronDown, ChevronUp } from 'lucide-react'
import type { EmailOutput, EmailFull } from '@/lib/tools/output-schemas'
import { DeepDiveProvider, DeepDiveTrigger, DeepDiveDrawer } from './DeepDiveDrawer'
import { useCopyText as useCopy, CopyPill, ResultHeader, ResultFooter } from './result-kit'
import { coinsText } from '@/lib/tools/share'

// ── Tokens ─────────────────────────────────────────────────────
const D = {
  dark:'#060C1A', navy:'#0B1F3A', card:'#0D2040',
  gold:'#E09818', gl:'#F5B830',   teal:'#12D4B4',
  blue:'#3B82F6', w:'#EBF2FC',   dim:'rgba(205,217,236,.78)',
  muted:'rgba(205,217,236,.62)', faint:'rgba(255,255,255,.04)', bdr:'rgba(255,255,255,.08)',
}


// ── Single email row in inbox view ────────────────────────────
interface EmailRowProps {
  email: EmailOutput['essentials']['emails'][number]
  fullEmail?: EmailFull
  index: number
  isOpen: boolean
  onToggle: () => void
}

function EmailRow({ email, fullEmail, index, isOpen, onToggle }: EmailRowProps) {
  const copyText = fullEmail?.body || `${email.subject_line}\n\n${email.preview_text}\n\nSend timing: ${email.send_timing}`
  const { done, failed, copy } = useCopy(copyText)

  return (
    <div style={{
      borderRadius:11, overflow:'hidden', marginBottom:8,
      border:`1.5px solid ${isOpen ? 'rgba(59,130,246,.35)' : D.bdr}`,
      background: isOpen ? 'rgba(59,130,246,.04)' : D.faint,
      transition:'all .18s',
    }}>
      {/* Email row header — inbox list item */}
      <button onClick={onToggle} style={{
        width:'100%', display:'flex', alignItems:'center', gap:10,
        padding:'11px 14px', background:'transparent', border:'none',
        cursor:'pointer', fontFamily:'inherit', textAlign:'left',
      }}>
        {/* Unread dot */}
        <div style={{
          width:8, height:8, borderRadius:'50%', flexShrink:0,
          background: isOpen ? 'transparent' : D.blue,
          border: isOpen ? `1.5px solid ${D.bdr}` : 'none',
        }}/>
        {/* Email number badge */}
        <div style={{
          minWidth:22, height:22, borderRadius:6, flexShrink:0,
          background:'rgba(59,130,246,.14)', border:'1px solid rgba(59,130,246,.3)',
          display:'flex', alignItems:'center', justifyContent:'center',
          fontSize:12.5, fontWeight:800, color:D.blue,
        }}>{index + 1}</div>
        {/* Subject + preview */}
        <div style={{ flex:1, minWidth:0 }}>
          <p style={{
            fontSize:13.5, fontWeight: isOpen ? 700 : 700, color: isOpen ? D.blue : D.w,
            margin:'0 0 2px', overflow:'hidden', whiteSpace:'nowrap', textOverflow:'ellipsis',
          }}>{email.subject_line}</p>
          <p style={{
            fontSize:12.5, color:D.muted, margin:0,
            overflow:'hidden', whiteSpace:'nowrap', textOverflow:'ellipsis',
          }}>{email.preview_text}</p>
        </div>
        {/* Send timing */}
        {email.send_timing && (
          <span style={{ fontSize:12, color:D.muted, flexShrink:0, whiteSpace:'nowrap', marginLeft:8 }}>
            {email.send_timing}
          </span>
        )}
        {isOpen ? <ChevronUp size={14} style={{ color:D.blue, flexShrink:0 }}/> : <ChevronDown size={14} style={{ color:D.muted, flexShrink:0 }}/>}
      </button>

      {/* Expanded email reading view */}
      {isOpen && (
        <div style={{ borderTop:`1px solid rgba(59,130,246,.18)` }}>
          {/* Email header (from/to mimic) */}
          <div style={{ padding:'10px 14px', background:'rgba(59,130,246,.04)', borderBottom:`1px solid rgba(59,130,246,.1)`, display:'flex', alignItems:'center', gap:10 }}>
            <div style={{ width:32, height:32, borderRadius:'50%', background:'rgba(59,130,246,.18)', border:'1.5px solid rgba(59,130,246,.3)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
              <Mail size={14} style={{ color:D.blue }}/>
            </div>
            <div style={{ flex:1 }}>
              <p style={{ fontSize:12, fontWeight:700, color:D.blue, margin:'0 0 1px' }}>Your Business Name</p>
              <p style={{ fontSize:12.5, color:D.muted, margin:0 }}>to: [Customer Name] · {email.send_timing}</p>
            </div>
          </div>

          {/* Subject as email heading */}
          <div style={{ padding:'14px 16px 8px' }}>
            <h3 style={{ fontSize:16, fontWeight:800, color:D.w, margin:'0 0 8px', lineHeight:1.35 }}>{email.subject_line}</h3>
          </div>

          {/* Body — full email or core message */}
          <div style={{ padding:'0 16px 14px' }}>
            {fullEmail?.body ? (
              <div style={{ fontSize:13.5, color:D.dim, lineHeight:1.8, whiteSpace:'pre-wrap' }}>{fullEmail.body}</div>
            ) : (
              <div>
                <p style={{ fontSize:13.5, color:D.dim, lineHeight:1.75, margin:'0 0 14px' }}>{email.core_message}</p>
                <div style={{ padding:'10px 12px', borderRadius:8, background:'rgba(59,130,246,.06)', border:'1px solid rgba(59,130,246,.18)', display:'flex', alignItems:'center', gap:8 }}>
                  <span style={{ fontSize:13 }}>💡</span>
                  <p style={{ fontSize:12, color:'rgba(59,130,246,.8)', margin:0, lineHeight:1.5 }}>
                    Tap "Tell me more" below to generate the full email body (costs {'{deepDiveCost}'} coins)
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Email footer actions */}
          <div style={{ padding:'10px 14px', borderTop:`1px solid rgba(59,130,246,.12)`, display:'flex', alignItems:'center', justifyContent:'space-between', gap:8 }}>
            <div style={{ display:'flex', gap:6 }}>
              {email.subject_line && (
                <SubjectCopyBtn text={email.subject_line}/>
              )}
            </div>
            <CopyPill done={done} failed={failed} onClick={copy} label="Copy" doneLabel="Copied"/>
          </div>
        </div>
      )}
    </div>
  )
}

function SubjectCopyBtn({ text }: { text: string }) {
  const { done, failed, copy } = useCopy(text)
  return (
    <CopyPill done={done} failed={failed} onClick={copy} label="Copy" doneLabel="Copied"/>
  )
}

// ── Deep Dive content — full email bodies ─────────────────────
function EmailDeepDiveContent({ data }: { data: Record<string, unknown> }) {
  const deepDive   = data.deep_dive as any ?? data
  const fullEmails = deepDive?.full_emails as EmailFull[] | undefined
  const strategy   = deepDive?.sequence_strategy as string | undefined

  return (
    <div>
      {strategy && (
        <div style={{ marginBottom:20 }}>
          <p style={{ fontSize:12.5, fontWeight:700, color:D.teal, letterSpacing:'1.2px', textTransform:'uppercase', marginBottom:8 }}>Sequence strategy</p>
          <p style={{ fontSize:13.5, color:D.dim, lineHeight:1.75, margin:0 }}>{strategy}</p>
        </div>
      )}
      {fullEmails?.map((email, i) => (
        <EmailBodyCard key={i} email={email} index={i}/>
      ))}
    </div>
  )
}

function EmailBodyCard({ email, index }: { email: EmailFull; index: number }) {
  const { done, failed, copy } = useCopy(email.body || '')
  return (
    <div style={{ marginBottom:20 }}>
      <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:10 }}>
        <div style={{ minWidth:22, height:22, borderRadius:6, background:'rgba(59,130,246,.14)', border:'1px solid rgba(59,130,246,.3)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:12.5, fontWeight:800, color:D.blue }}>{index+1}</div>
        <p style={{ fontSize:13, fontWeight:700, color:D.blue, margin:0, flex:1 }}>{email.subject_line}</p>
        <CopyPill done={done} failed={failed} onClick={copy} label="Copy" doneLabel="Copied"/>
      </div>
      {email.body && (
        <div style={{ padding:'14px 16px', background:D.faint, borderRadius:10, border:`1px solid ${D.bdr}` }}>
          <p style={{ fontSize:13.5, color:D.dim, lineHeight:1.8, margin:0, whiteSpace:'pre-wrap' }}>{email.body}</p>
        </div>
      )}
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════

export interface EmailGroupOutputProps {
  outputJson:    EmailOutput
  generationId:  string
  toolId:        string
  coinsSpent:    number
  deepDiveCost:  number
  onRegenerate?: () => void
  isSaved?:      boolean
  onSave?:       () => void
}

export function EmailGroupOutput({
  outputJson, generationId, toolId, coinsSpent, deepDiveCost,
  onRegenerate, isSaved, onSave,
}: EmailGroupOutputProps) {
  const emails       = outputJson.essentials?.emails ?? []
  const seqType      = outputJson.sequence_type ?? ''
  const headline     = outputJson.headline ?? 'Email sequence generated'
  const totalEmails  = outputJson.total_emails ?? emails.length

  const [openEmail, setOpenEmail] = useState<number | null>(0)

  // Extract full emails from deep_dive if already loaded
  const fullEmails = useMemo(() => {
    const dd = outputJson.deep_dive as any
    return (dd?.full_emails ?? []) as EmailFull[]
  }, [outputJson.deep_dive])

  const allSubjects = emails.map(e => e.subject_line).join('\n')
  const { done: subsDone, failed: subsFailed, copy: copyAllSubjects } = useCopy(allSubjects)
  // Everything in one paste: subject, preview line, when to send, and the full body once it is unlocked
  const allEmailsText = emails.map((e, i) =>
    `Email ${i + 1}: ${e.subject_line}\n${e.preview_text}\n${e.send_timing}${fullEmails[i]?.body ? '\n\n' + fullEmails[i].body : ''}`
  ).join('\n\n---\n\n')

  return (
    <DeepDiveProvider generationId={generationId} toolId={toolId} deepDiveCost={deepDiveCost} initialDeepDive={outputJson.deep_dive as any}>
      <div style={{ display:'flex', flexDirection:'column', height:'100%', minHeight:0 }}>

        <ResultHeader
          icon="📧" accent={D.blue} headline={headline}
          meta={`${totalEmails} email${totalEmails !== 1 ? 's' : ''}${seqType ? ' · ' + seqType : ''} · ${coinsText(coinsSpent)}`}
          onSave={onSave} isSaved={isSaved} onRegenerate={onRegenerate}
        />

        {/* Tap-to-read hint and a one-tap copy of every subject line */}
        <div style={{ padding:'8px 14px', borderBottom:`1px solid ${D.bdr}`, flexShrink:0, display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:8 }}>
          <span style={{ fontSize:13, color:D.dim }}>Tap an email to read it</span>
          <CopyPill done={subsDone} failed={subsFailed} onClick={copyAllSubjects} label="Copy subject lines" doneLabel="Copied"/>
        </div>

        {/* Scrollable inbox */}
        <div style={{ flex:1, overflowY:'auto', padding:'14px' }}>
          {emails.map((email, i) => (
            <EmailRow
              key={i} email={email}
              fullEmail={fullEmails[i]}
              index={i}
              isOpen={openEmail === i}
              onToggle={() => setOpenEmail(openEmail === i ? null : i)}
            />
          ))}

          <div style={{ marginTop:18 }}>
            <DeepDiveTrigger/>
          </div>
        </div>

        {/* Bottom bar: copy every email, or send it on WhatsApp */}
        <ResultFooter copyText={allEmailsText} copyLabel={`Copy all ${totalEmails}`} copiedLabel="Copied" shareText={allEmailsText}/>

        <DeepDiveDrawer headline={headline} renderContent={data => <EmailDeepDiveContent data={data}/>}/>
      </div>
    </DeepDiveProvider>
  )
}
