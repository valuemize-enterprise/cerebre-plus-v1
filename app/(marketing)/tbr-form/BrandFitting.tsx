'use client'
// ═══════════════════════════════════════════════════════════════
// /app/(marketing)/tbr-form/BrandFitting.tsx
// TBR Africa Brand Fitting — one question per screen, progress shown
// as a tailor's tape. Answers save to localStorage as the client types
// and are sent to the Google Sheet via /api/tbr-form on finish.
// ═══════════════════════════════════════════════════════════════

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import { Cormorant_Garamond, Jost } from 'next/font/google'
import {
  QUESTIONS, SECTIONS, TOTAL,
  firstOpen, formatAnswer, isAnswered, missingRequired, payload, plainText, sectionCount, sectionOf,
  type Answer, type Answers, type MultiAnswer, type Question,
} from './questions'
import './brand-fitting.css'

const display = Cormorant_Garamond({
  subsets:  ['latin'],
  weight:   ['500', '600'],
  style:    ['normal', 'italic'],
  variable: '--font-tbr-display',
  display:  'swap',
})
const body = Jost({
  subsets:  ['latin'],
  weight:   ['400', '500', '600'],
  variable: '--font-tbr-body',
  display:  'swap',
})

/* ===== Settings you can change ===== */
const SUBMIT_URL  = '/api/tbr-form'
// Optional: an address to show for sending brand files. Leave empty to say "reply to our email".
const REPLY_EMAIL = ''
const STORAGE_KEY = 'tbr-brand-fitting-v1'

const LETTERS     = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const SEND_FAILED = 'We couldn’t send your answers just now. They are saved on this device. Check your connection and press Send again, or copy them into a reply to our email from the next screen.'

type Screen = 'welcome' | 'q' | 'review' | 'done'
interface FittingState {
  screen:     Screen
  idx:        number
  answers:    Answers
  sent:       boolean
  sentAt:     string | null
  fromReview: boolean
}
const INITIAL: FittingState = { screen: 'welcome', idx: 0, answers: {}, sent: false, sentAt: null, fromReview: false }

const clampIdx = (i: number) => Math.max(0, Math.min(TOTAL - 1, i))

function errorFor(q: Question, answers: Answers): string {
  if (q.type === 'three') return 'Please give all three words.'
  if (q.type === 'multi') {
    const a = answers[q.id] as MultiAnswer | undefined
    return a?.sel?.includes('Other') ? 'Please tell us what ‘Other’ means.' : 'Please choose at least one option.'
  }
  if (q.type === 'single' || q.type === 'scale') return 'Please choose one option.'
  return 'Please answer this one to continue. A few words is enough.'
}

async function copyText(t: string) {
  try { await navigator.clipboard.writeText(t); return true } catch { return false }
}

const CheckIcon = () => (
  <svg className="chk" viewBox="0 0 20 20" aria-hidden="true">
    <path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export function BrandFitting() {
  const [state,   setState]   = useState<FittingState>(INITIAL)
  const [loaded,  setLoaded]  = useState(false)
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const [err,     setErr]     = useState('')
  const [banner,  setBanner]  = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  // Actions read the latest state from here, so delayed callbacks
  // (auto-advance, keyboard handler) never act on a stale render.
  const stateRef   = useRef(state)
  const qBodyRef   = useRef<HTMLDivElement>(null)
  const skipSave   = useRef(true)

  function commit(patch: Partial<FittingState>) {
    const next = { ...stateRef.current, ...patch }
    stateRef.current = next
    setState(next)
  }

  // ── Load / save ──────────────────────────────────────────────
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const s = JSON.parse(raw)
        if (s && typeof s === 'object' && s.answers) {
          const restored: FittingState = { ...INITIAL, ...s }
          if (restored.sent) restored.screen = 'done'
          stateRef.current = restored
          setState(restored)
        }
      }
    } catch { /* storage unavailable: start fresh */ }
    setLoaded(true)
  }, [])

  useEffect(() => {
    if (!loaded) return
    if (skipSave.current) { skipSave.current = false; return }
    const t = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
        setSavedAt(new Date())
      } catch { /* storage full or blocked */ }
    }, 250)
    return () => clearTimeout(t)
  }, [state, loaded])

  // New screen: back to the top, and focus the first field on desktop.
  useEffect(() => {
    if (!loaded) return
    window.scrollTo({ top: 0, behavior: 'instant' })
    if (state.screen !== 'q') return
    const f = document.querySelector<HTMLElement>('.tbr .q .field:not([hidden])')
    if (f && window.matchMedia('(min-width: 621px)').matches) f.focus({ preventScroll: true })
  }, [loaded, state.screen, state.idx])

  // ── Navigation ───────────────────────────────────────────────
  function go(i: number, fromReview = stateRef.current.fromReview) {
    setErr('')
    commit({ screen: 'q', idx: clampIdx(i), fromReview })
  }
  function showReview(bannerMsg: string | null = null) {
    setBanner(bannerMsg)
    commit({ screen: 'review', fromReview: false })
  }
  function showWelcome() {
    commit({ screen: 'welcome' })
  }
  function shake() {
    const b = qBodyRef.current
    if (!b) return
    b.classList.remove('shake')
    void b.offsetWidth
    b.classList.add('shake')
  }
  function next() {
    const s = stateRef.current
    const q = QUESTIONS[s.idx]
    if (!q.optional && !isAnswered(q, s.answers)) {
      setErr(errorFor(q, s.answers))
      shake()
      return
    }
    if (s.fromReview || s.idx === TOTAL - 1) { showReview(); return }
    go(s.idx + 1)
  }
  function prev() {
    const s = stateRef.current
    if (s.fromReview) { showReview(); return }
    if (s.idx === 0) { showWelcome(); return }
    go(s.idx - 1)
  }

  // ── Answering ────────────────────────────────────────────────
  function setAnswer(id: string, value: Answer) {
    setErr('')
    commit({ answers: { ...stateRef.current.answers, [id]: value } })
  }
  function advanceSoon(q: Question) {
    window.setTimeout(() => {
      const s = stateRef.current
      if (s.screen === 'q' && QUESTIONS[s.idx] === q) next()
    }, 380)
  }
  function toggleOption(q: Question, k: number) {
    const options = q.options ?? []
    const opt = options[k]
    if (q.type === 'single') {
      setAnswer(q.id, opt)
      advanceSoon(q)
      return
    }
    const cur = (stateRef.current.answers[q.id] as MultiAnswer | undefined) ?? { sel: [], other: '' }
    let sel: string[]
    if (cur.sel.includes(opt)) sel = cur.sel.filter(x => x !== opt)
    else if (q.exclusive && opt === q.exclusive) sel = [opt]
    else sel = [...cur.sel.filter(x => x !== q.exclusive), opt]
    sel = options.filter(o => sel.includes(o))
    setAnswer(q.id, { ...cur, sel })
    if (opt === 'Other' && sel.includes('Other')) {
      requestAnimationFrame(() => document.getElementById(`f-${q.id}-other`)?.focus())
    }
  }
  function pickScale(q: Question, v: number) {
    setAnswer(q.id, v)
    advanceSoon(q)
  }

  // ── Send ─────────────────────────────────────────────────────
  async function send() {
    setSending(true)
    try {
      const res = await fetch(SUBMIT_URL, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(payload(stateRef.current.answers)),
      })
      const j = await res.json().catch(() => null) as { ok?: boolean } | null
      if (!res.ok || !j?.ok) throw new Error('bad response')
      commit({ sent: true, sentAt: new Date().toISOString(), screen: 'done' })
    } catch {
      showReview(SEND_FAILED)
    } finally {
      setSending(false)
    }
  }

  function startOver() {
    setErr('')
    setBanner(null)
    commit({ ...INITIAL })
  }

  // ── Keyboard ─────────────────────────────────────────────────
  const onKeyRef = useRef<(e: KeyboardEvent) => void>()
  onKeyRef.current = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey) return
    const t      = e.target as HTMLElement | null
    const tag    = t?.tagName
    const inText = tag === 'TEXTAREA' || (tag === 'INPUT' && (t as HTMLInputElement).type === 'text')
    const s      = stateRef.current

    if (s.screen === 'welcome' && e.key === 'Enter' && !inText && tag !== 'BUTTON') {
      e.preventDefault()
      document.getElementById('startBtn')?.click()
      return
    }
    if (s.screen !== 'q') return
    const q = QUESTIONS[s.idx]

    if (e.key === 'Enter') {
      if (tag === 'TEXTAREA') {
        if (e.ctrlKey || e.metaKey) { e.preventDefault(); next() }
        return
      }
      const onChoice = !!t?.classList.contains('choice')
      if (tag === 'BUTTON' && !onChoice) return
      // A single choice advances by itself once picked.
      if (onChoice && q.type === 'single') return
      // On a multi choice, Enter continues; Space still ticks the focused option.
      e.preventDefault()
      next()
      return
    }
    if (inText || e.ctrlKey || e.metaKey) return
    if ((q.type === 'single' || q.type === 'multi') && /^[a-z]$/i.test(e.key)) {
      const k = LETTERS.indexOf(e.key.toUpperCase())
      if (k >= 0 && k < (q.options?.length ?? 0)) { e.preventDefault(); toggleOption(q, k) }
    }
    if (q.type === 'scale' && /^[1-5]$/.test(e.key)) { e.preventDefault(); pickScale(q, Number(e.key)) }
  }
  useEffect(() => {
    const h = (e: KeyboardEvent) => onKeyRef.current?.(e)
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [])

  // ── Render ───────────────────────────────────────────────────
  const { screen, idx, answers } = state
  const screenKey = screen === 'q' ? `q-${idx}` : screen

  return (
    <div className={`tbr ${display.variable} ${body.variable}`}>
      <header className="top gutter">
        <div className="brand"><b>TBR Africa</b><span>Brand session preparation</span></div>
        <div className="save" aria-live="polite">
          {savedAt
            ? 'Saved on this device · ' + savedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : 'Saves on this device'}
        </div>
      </header>

      <Tape state={state} onVisit={i => go(i)} />

      <main className="stage gutter">
        {loaded && screen === 'welcome' && (
          <Welcome key={screenKey} answers={answers} onBegin={go} onReview={() => showReview()} onStartOver={startOver} />
        )}
        {loaded && screen === 'q' && (
          <QuestionScreen
            key={screenKey}
            q={QUESTIONS[idx]}
            idx={idx}
            answers={answers}
            fromReview={state.fromReview}
            err={err}
            bodyRef={qBodyRef}
            readAnswers={() => stateRef.current.answers}
            onAnswer={setAnswer}
            onToggle={toggleOption}
            onPick={pickScale}
            onNext={next}
            onPrev={prev}
          />
        )}
        {loaded && screen === 'review' && (
          <Review
            key={screenKey}
            answers={answers}
            banner={banner}
            sending={sending}
            onChange={i => go(i, true)}
            onSend={send}
            onCopyInstead={() => commit({ screen: 'done' })}
          />
        )}
        {loaded && screen === 'done' && (
          <Done key={screenKey} sent={state.sent} answers={answers} onBack={() => showReview()} />
        )}
      </main>

      <footer className="foot gutter">
        <span>Prepared by Cerebre Media Africa</span>
        <span>Your answers are only shared when you finish.</span>
      </footer>
    </div>
  )
}

/* ===== Tape ===== */
function Tape({ state, onVisit }: { state: FittingState; onVisit: (i: number) => void }) {
  const { screen, idx, answers } = state
  const onQ     = screen === 'q'
  const allDone = screen === 'review' || screen === 'done'
  const open    = firstOpen(answers)
  const canVisit = (i: number) => i <= Math.max(open, idx) || isAnswered(QUESTIONS[i], answers)
  const curSec  = onQ ? QUESTIONS[idx].s : null

  let col = 1
  const secCols = SECTIONS.map(s => {
    const count = sectionCount(s.id)
    const start = col
    col += count
    return { s, start, count }
  })

  return (
    <div className="tape-wrap gutter">
      <div className="tape" role="group" aria-label="Questions, one inch each">
        {QUESTIONS.map((q, i) => {
          const answered = isAnswered(q, answers)
          const done     = answered || (allDone && q.optional)
          const current  = onQ && i === idx
          const cls = ['unit',
            i > 0 && QUESTIONS[i - 1].s !== q.s && 'sec',
            !done && !current && !allDone && 'future',
            current && 'current',
          ].filter(Boolean).join(' ')
          return (
            <button
              key={q.id}
              type="button"
              className={cls}
              disabled={!canVisit(i) || screen === 'done'}
              aria-label={'Question ' + (i + 1) + (answered ? ', answered' : '') + (current ? ', current' : '')}
              onClick={() => { if (canVisit(i)) onVisit(i) }}
            >
              <span>{i + 1}</span>
            </button>
          )
        })}
      </div>
      <div className="tape-secs" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${TOTAL}, minmax(0, 1fr))` }}>
        {secCols.map(({ s, start, count }) => (
          <span key={s.id} className={s.id === curSec ? 'on' : undefined} style={{ gridColumn: `${start} / span ${count}` }}>
            {s.short}
          </span>
        ))}
      </div>
    </div>
  )
}

/* ===== Welcome ===== */
function Welcome({ answers, onBegin, onReview, onStartOver }: {
  answers:     Answers
  onBegin:     (i: number) => void
  onReview:    () => void
  onStartOver: () => void
}) {
  const [armed, setArmed] = useState(false)
  const resumeAt  = Object.keys(answers).length ? Math.min(firstOpen(answers), TOTAL - 1) : -1
  const complete  = missingRequired(answers).length === 0

  return (
    <section className="screen welcome">
      <div className="copy">
        <div className="prepared">
          Prepared for
          <Image src="/tbr-africa-logo.png" alt="TBR Africa, The Bespoke Royal" width={260} height={193} priority />
        </div>
        <h1>Before we cut, <em>we measure.</em></h1>
        <p className="lead">
          {TOTAL} short questions to prepare for your one-on-one brand session with Dr Wale Ekundayo.
          Your answers shape the session: brand identity, messaging and tone, how TBR shows up in the market, and PR.
        </p>
        <ul className="facts"><li>About 15 minutes</li><li>One question at a time</li><li>Saves as you go</li></ul>
        <div className="start-row">
          {resumeAt >= 0 ? (
            <>
              <button className="btn btn-gold" type="button" id="startBtn" onClick={() => (complete ? onReview() : onBegin(resumeAt))}>
                {complete ? 'Review my answers' : 'Continue from question ' + (resumeAt + 1)}
              </button>
              <span className="hint">or press <kbd>Enter ↵</kbd></span>
              <button
                className="btn-text"
                type="button"
                onClick={() => {
                  if (!armed) { setArmed(true); return }
                  setArmed(false)
                  onStartOver()
                }}
              >
                {armed ? 'Tap again to clear all answers' : 'Start over'}
              </button>
            </>
          ) : (
            <>
              <button className="btn btn-gold" type="button" id="startBtn" onClick={() => onBegin(0)}>Begin the fitting</button>
              <span className="hint">or press <kbd>Enter ↵</kbd></span>
            </>
          )}
        </div>
      </div>
      <aside className="card" aria-label="What we will cover">
        <div className="card-head"><h2>Fitting card</h2><span>TBR Africa</span></div>
        <ol>
          {SECTIONS.map(s => (
            <li key={s.id}>
              <span className="n">{s.n}</span>
              <span className="t">{s.name}</span>
              <span className="lead-dots" />
              <span className="c">{sectionCount(s.id)}</span>
            </li>
          ))}
        </ol>
        <div className="card-foot">
          <span>Client <b>TBR Africa</b></span>
          <span>Session <b>One-on-one</b></span>
          <span>Questions <b>{TOTAL}</b></span>
        </div>
      </aside>
    </section>
  )
}

/* ===== Question ===== */
function LongField({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const ta = ref.current
    if (!ta) return
    const max = window.innerHeight * 0.45
    ta.style.height   = 'auto'
    ta.style.height   = Math.min(ta.scrollHeight + 2, max) + 'px'
    ta.style.overflow = ta.scrollHeight > max ? 'auto' : 'hidden'
  }, [value])
  return (
    <textarea
      ref={ref}
      className="field"
      id={id}
      rows={3}
      placeholder="Type your answer"
      aria-labelledby="qtitle"
      value={value}
      onChange={e => onChange(e.target.value)}
    />
  )
}

function QuestionScreen({ q, idx, answers, fromReview, err, bodyRef, readAnswers, onAnswer, onToggle, onPick, onNext, onPrev }: {
  q:           Question
  idx:         number
  answers:     Answers
  fromReview:  boolean
  err:         string
  bodyRef:     React.RefObject<HTMLDivElement>
  readAnswers: () => Answers
  onAnswer:    (id: string, v: Answer) => void
  onToggle:    (q: Question, k: number) => void
  onPick:      (q: Question, v: number) => void
  onNext:      () => void
  onPrev:      () => void
}) {
  const sec   = sectionOf(q.s)
  const a     = answers[q.id]
  const last  = idx === TOTAL - 1
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || '')
  const okLabel = fromReview ? 'Back to review'
    : last ? 'Review answers'
    : q.optional && !isAnswered(q, answers) ? 'Skip' : 'OK, next'

  let field: React.ReactNode = null
  if (q.type === 'short') {
    field = (
      <input
        className="field" id={`f-${q.id}`} type="text" autoComplete="off"
        placeholder={q.placeholder || ''} aria-labelledby="qtitle"
        value={typeof a === 'string' ? a : ''}
        onChange={e => onAnswer(q.id, e.target.value)}
      />
    )
  }
  if (q.type === 'long') {
    field = <LongField id={`f-${q.id}`} value={typeof a === 'string' ? a : ''} onChange={v => onAnswer(q.id, v)} />
  }
  if (q.type === 'three') {
    const vals = Array.isArray(a) ? a : ['', '', '']
    field = (
      <div className="three">
        {['First word', 'Second word', 'Third word'].map((lab, k) => (
          <label key={lab}>
            {lab}
            <input
              className="field" id={`f-${q.id}-${k + 1}`} type="text" autoComplete="off" maxLength={40}
              value={vals[k] || ''}
              onChange={e => {
                const cur = readAnswers()[q.id]
                const v = Array.isArray(cur) ? [...cur] : ['', '', '']
                v[k] = e.target.value
                onAnswer(q.id, v)
              }}
              onKeyDown={e => {
                if (e.key === 'Enter' && k < 2) {
                  e.preventDefault()
                  e.stopPropagation()
                  document.getElementById(`f-${q.id}-${k + 2}`)?.focus()
                }
              }}
            />
          </label>
        ))}
      </div>
    )
  }
  if (q.type === 'single' || q.type === 'multi') {
    const multi = q.type === 'multi'
    const m     = (a as MultiAnswer | undefined) ?? { sel: [], other: '' }
    const options = q.options ?? []
    field = (
      <>
        <div className="choices" role={multi ? 'group' : 'radiogroup'} aria-labelledby="qtitle">
          {options.map((opt, k) => {
            const on = multi ? (m.sel || []).includes(opt) : a === opt
            return (
              <button
                key={opt}
                className="choice" type="button" role={multi ? 'checkbox' : 'radio'}
                id={`f-${q.id}-${k}`} aria-checked={on ? 'true' : 'false'}
                onClick={() => onToggle(q, k)}
              >
                <span className="key">{LETTERS[k]}</span>
                <span className="lbl">{opt}</span>
                <CheckIcon />
              </button>
            )
          })}
        </div>
        {multi && options.includes('Other') && (
          <input
            className="field other" id={`f-${q.id}-other`} type="text" autoComplete="off"
            placeholder="Tell us what ‘Other’ means" aria-label="Other, please specify"
            hidden={!(m.sel || []).includes('Other')}
            value={m.other || ''}
            onChange={e => {
              const cur = (readAnswers()[q.id] as MultiAnswer | undefined) ?? { sel: [], other: '' }
              onAnswer(q.id, { ...cur, other: e.target.value })
            }}
          />
        )}
        {multi && <p className="choice-note">Press the letter keys to choose, then Enter to continue.</p>}
      </>
    )
  }
  if (q.type === 'scale') {
    field = (
      <div className="scale">
        <div className="scale-row" role="radiogroup" aria-labelledby="qtitle">
          {[1, 2, 3, 4, 5].map(v => (
            <button
              key={v} type="button" role="radio" id={`f-${q.id}-${v}`}
              aria-label={v + ' out of 5'} aria-checked={a === v ? 'true' : 'false'}
              onClick={() => onPick(q, v)}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="scale-ends"><span>1 · {q.ends?.[0]}</span><span>5 · {q.ends?.[1]}</span></div>
      </div>
    )
  }

  return (
    <section className="screen q" aria-labelledby="qtitle">
      <div className="q-meta">
        <p className="eyebrow">{sec.n} · {sec.name}</p>
        <span className="q-num"><b>{String(idx + 1).padStart(2, '0')}</b> / {TOTAL}</span>
        {q.optional && <span className="pill">Optional</span>}
      </div>
      <h2 id="qtitle">{q.label}</h2>
      {q.help && <p className="help">{q.help}</p>}
      <div className="q-body" ref={bodyRef}>{field}</div>
      <p className="err" role="alert">{err}</p>
      <div className="actions">
        <button className="btn btn-gold" type="button" onClick={onNext}>{okLabel}</button>
        <button className="btn btn-line" type="button" onClick={onPrev}>Back</button>
        <span className="hint">
          or press {q.type === 'long' && <kbd>{isMac ? '⌘' : 'Ctrl'}</kbd>}<kbd>Enter ↵</kbd>
        </span>
      </div>
    </section>
  )
}

/* ===== Review ===== */
function Review({ answers, banner, sending, onChange, onSend, onCopyInstead }: {
  answers:       Answers
  banner:        string | null
  sending:       boolean
  onChange:      (i: number) => void
  onSend:        () => void
  onCopyInstead: () => void
}) {
  const missing = missingRequired(answers)
  return (
    <section className="screen review">
      <div className="review-head">
        <p className="eyebrow">Final check</p>
        <h1>Check your <em>measurements.</em></h1>
        <p className="lead">Read through your answers. Tap Change to edit any of them.</p>
      </div>
      {banner && <div className="banner" role="alert">{banner}</div>}
      {SECTIONS.map(s => (
        <div className="rsec" key={s.id}>
          <h3><span>{s.n}</span>{s.name}</h3>
          {QUESTIONS.map((q, i) => {
            if (q.s !== s.id) return null
            const ans = formatAnswer(q, answers)
            return (
              <div className="rrow" key={q.id}>
                <span className="rn">{String(i + 1).padStart(2, '0')}</span>
                <span className="rq">{q.label}</span>
                <span className={'ra' + (ans ? '' : q.optional ? ' none' : ' missing')}>
                  {ans || (q.optional ? 'Not answered' : 'Still needed')}
                </span>
                <button className="btn-text" type="button" aria-label={'Change answer to question ' + (i + 1)} onClick={() => onChange(i)}>
                  Change
                </button>
              </div>
            )
          })}
        </div>
      ))}
      <div className="submit-bar">
        {missing.length ? (
          <>
            <p>{missing.length === 1 ? 'One answer is still needed before you finish.' : missing.length + ' answers are still needed before you finish.'}</p>
            <button className="btn btn-gold" type="button" onClick={() => onChange(QUESTIONS.indexOf(missing[0]))}>
              Go to question {QUESTIONS.indexOf(missing[0]) + 1}
            </button>
          </>
        ) : (
          <>
            <p>Everything is in place. Send your answers to the Cerebre team.</p>
            <button className="btn btn-gold" type="button" disabled={sending} onClick={onSend}>
              {sending ? 'Sending…' : 'Send my answers'}
            </button>
            {banner && <button className="btn btn-line" type="button" onClick={onCopyInstead}>Copy my answers instead</button>}
          </>
        )}
      </div>
    </section>
  )
}

/* ===== Done ===== */
function FilesLine({ attach }: { attach?: boolean }) {
  if (REPLY_EMAIL) {
    return <>Email your brand guidelines, logo files and a few recent posts or adverts to <span className="addr"><code>{REPLY_EMAIL}</code></span>.</>
  }
  return <>{attach ? 'Attach' : 'Reply to our email with'} your brand guidelines, logo files and a few recent posts or adverts.</>
}

function Done({ sent, answers, onBack }: { sent: boolean; answers: Answers; onBack: () => void }) {
  const text = useMemo(() => plainText(answers), [answers])
  const [copyLabel, setCopyLabel] = useState('Copy my answers')
  const [note,      setNote]      = useState('Your answers are saved on this device until you clear them.')
  const [open,      setOpen]      = useState(false)
  const taRef = useRef<HTMLTextAreaElement>(null)

  async function copy() {
    if (await copyText(text)) {
      setCopyLabel('Copied')
      setNote('Copied. Now paste them into your reply.')
      return
    }
    setOpen(true)
    if (sent) { setCopyLabel('Select the text below to copy'); return }
    setNote('Your browser blocked copying. The text below is selected: copy it, then paste it into your reply.')
    requestAnimationFrame(() => { taRef.current?.focus(); taRef.current?.select() })
  }

  const answersText = (
    <details open={open} onToggle={e => setOpen(e.currentTarget.open)}>
      <summary>Show my answers as text</summary>
      <textarea ref={taRef} className="copytext" readOnly aria-label="Your answers as text" value={text} />
    </details>
  )
  const canvasStep = (
    <li><span>If they were collected, include the Brand Canvas answers from the 24 October training.<small>Photos of the worksheets are fine.</small></span></li>
  )

  return (
    <section className="screen done">
      {sent ? (
        <>
          <p className="eyebrow">Received</p>
          <h1>Measurements <em>taken.</em></h1>
          <p className="lead">Thank you. Your answers are with the Cerebre team, and we’ll review them before your session with Dr Wale Ekundayo.</p>
          <ol className="steps">
            <li><span><FilesLine /><small>Anything you ticked under brand identity is useful.</small></span></li>
            {canvasStep}
            <li><span>We’ll confirm the session date, time and venue with you.</span></li>
          </ol>
          <div className="copybox">
            <p>Keep a copy of your answers for your records.</p>
            <button className="btn btn-line" type="button" onClick={copy}>{copyLabel}</button>
            {answersText}
          </div>
        </>
      ) : (
        <>
          <p className="eyebrow">One last step</p>
          <h1>Measurements <em>taken.</em></h1>
          <p className="lead">Copy your answers, then paste them into a reply to our email. Nothing is sent until you do.</p>
          <div className="copybox">
            <button className="btn btn-gold" type="button" onClick={copy}>{copyLabel}</button>
            <p aria-live="polite">{note}</p>
            {answersText}
          </div>
          <ol className="steps">
            <li><span>Paste your answers into a reply to our email.</span></li>
            <li><span><FilesLine attach /><small>Anything you ticked under brand identity is useful.</small></span></li>
            {canvasStep}
          </ol>
        </>
      )}
      <button className="btn-text" type="button" onClick={onBack}>Back to my answers</button>
    </section>
  )
}
