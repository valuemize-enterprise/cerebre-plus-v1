/**
 * Turns a saved result into plain text a person can read, copy, or send.
 *
 * Why this exists: newer results are stored as structured JSON
 * (`generations.output_json`), and `generations.output_content` holds the JSON
 * string for them, not readable text. History's "Copy" and "Share on WhatsApp",
 * and the public share page, all need readable text.
 *
 * Safe on the server and in the browser (no imports, no side effects).
 * Reads defensively: stored JSON is never assumed to be complete.
 */

type Json = Record<string, unknown>

const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const objs = (v: unknown): Json[] => list(v).filter(isObj)
const strs = (v: unknown): string[] => list(v).map(str).filter(Boolean)

/** "Label: value", or nothing when the value is empty. */
const field = (label: string, v: unknown): string => {
  const t = str(v)
  return t ? `${label}: ${t}` : ''
}

/** A titled block, or nothing when the body is empty. */
const section = (title: string, body: string | string[]): string => {
  const text = (Array.isArray(body) ? body.filter(Boolean).join('\n') : body).trim()
  return text ? `${title}\n${text}` : ''
}

const bullets = (items: string[]): string => items.map(i => `• ${i}`).join('\n')

const join = (parts: string[]): string => parts.filter(Boolean).join('\n\n').trim()

// ─────────────────────────────────────────────────────────────
// One formatter per output group
// ─────────────────────────────────────────────────────────────

function caption(o: Json, ess: Json, dd: Json | null): string {
  const variants = objs(ess.variants).map((v, i) => {
    const label = str(v.label) || `Option ${i + 1}`
    const tags = strs(v.hashtags).map(t => `#${t.replace(/^#/, '')}`).join(' ')
    return join([`${label}\n${str(v.text)}`, tags])
  })
  return join([
    ...variants,
    field('Best time to post', ess.posting_time),
    field('Call to action', ess.cta_label),
    dd ? section('Why this works', [str(dd.strategy_notes), str(dd.why_this_works)]) : '',
    dd ? section('Other angles to try', bullets(strs(dd.alternative_angles))) : '',
    dd ? section('Brand voice', str(dd.brand_voice_analysis)) : '',
    dd ? section('Worth testing', str(dd.ab_test_suggestion)) : '',
  ])
}

function longDocument(o: Json, ess: Json, dd: Json | null): string {
  return join([
    str(ess.summary),
    section('Key points', bullets(strs(ess.key_points))),
    field('Best use', ess.recommended_use),
    dd ? str(dd.full_document) : '',
    dd ? section('Before you publish', str(dd.editing_notes)) : '',
    dd ? section('SEO tips', str(dd.seo_tips)) : '',
    dd ? section('Publishing checklist', bullets(strs(dd.publishing_checklist))) : '',
  ])
}

const scene = (s: Json): string => {
  const head = [str(s.duration), str(s.label)].filter(Boolean).join(' · ')
  return [head, str(s.spoken) || str(s.direction)].filter(Boolean).join('\n')
}

function script(o: Json, ess: Json, dd: Json | null): string {
  const scenes = dd && objs(dd.scene_breakdown).length ? objs(dd.scene_breakdown) : objs(ess.structure)
  return join([
    field('Opening line', ess.hook),
    field('Length', o.duration_estimate),
    dd && str(dd.full_script) ? section('Full script', str(dd.full_script)) : section('Scenes', scenes.map(scene).join('\n\n')),
    dd ? section('How to deliver it', str(dd.delivery_notes)) : '',
    dd ? section('Filming tips', str(dd.production_tips)) : '',
  ])
}

function whatsapp(o: Json, ess: Json, dd: Json | null): string {
  const msgs = objs(ess.messages).map((m, i) =>
    join([
      [`Message ${m.number ?? i + 1}`, str(m.type), str(m.timing)].filter(Boolean).join(' · '),
      str(m.text),
      field('Tip', m.send_tip),
    ]),
  )
  return join([
    ...msgs,
    dd ? section('Campaign plan', str(dd.campaign_strategy)) : '',
    dd ? section('Tone', str(dd.tone_guide)) : '',
    dd ? section('Getting replies', str(dd.conversion_tips)) : '',
    dd ? section('Follow-ups', str(dd.follow_up_notes)) : '',
    dd ? section('Why this timing', str(dd.timing_rationale)) : '',
  ])
}

function email(o: Json, ess: Json, dd: Json | null): string {
  const full = dd ? objs(dd.full_emails) : []
  const source = full.length ? full : objs(ess.emails)
  const emails = source.map((e, i) =>
    join([
      [`Email ${e.number ?? i + 1}`, str(e.send_timing)].filter(Boolean).join(' · '),
      field('Subject', e.subject_line),
      field('Preview', e.preview_text),
      str(e.body) || str(e.core_message),
    ]),
  )
  return join([
    ...emails,
    dd ? section('Sequence plan', str(dd.sequence_strategy)) : '',
    dd ? section('Subject line tips', str(dd.subject_line_tips)) : '',
    dd ? section('Unsubscribe notes', str(dd.unsubscribe_notes)) : '',
  ])
}

function strategy(o: Json, ess: Json, dd: Json | null): string {
  const actions = objs(ess.actions).map(
    (a, i) =>
      `${i + 1}. ${str(a.action)}` +
      [str(a.timeframe), str(a.effort) && `${str(a.effort)} effort`, str(a.expected_result)]
        .filter(Boolean)
        .map(t => `\n   ${t}`)
        .join(''),
  )
  const phases = dd
    ? objs(dd.phases).map(p =>
        join([
          [str(p.phase_name), str(p.week_range)].filter(Boolean).join(' · '),
          bullets(strs(p.tasks)),
          field('Goal', p.milestone),
        ]),
      )
    : []
  return join([
    field('Goal', o.key_metric),
    field('Timeframe', o.timeframe),
    field('Do this today', ess.quick_win),
    section('Priority actions', actions.join('\n')),
    dd ? str(dd.full_strategy) : '',
    phases.length ? section('Phases', phases.join('\n\n')) : '',
    dd ? section('Budget', str(dd.budget_guidance)) : '',
    dd ? section('Watch out for', str(dd.risk_factors)) : '',
    dd ? section('How to measure it', bullets(strs(dd.success_metrics))) : '',
  ])
}

function intelligence(o: Json, ess: Json, dd: Json | null): string {
  const findings = objs(ess.findings).map(f =>
    `• ${str(f.label)}: ${str(f.value)}${str(f.importance) ? ` (${str(f.importance)} priority)` : ''}`,
  )
  return join([
    field('About', o.subject),
    str(ess.core_insight),
    section('Findings', findings.join('\n')),
    field('Do this now', ess.immediate_action),
    dd ? section('Full analysis', str(dd.full_analysis)) : '',
    dd ? section('What to do', str(dd.detailed_recommendations)) : '',
    dd ? section('How to put it in place', str(dd.implementation_guide)) : '',
  ])
}

const calendarPost = (p: Json): string => {
  const head = [str(p.day), str(p.platform), str(p.post_type)].filter(Boolean).join(' · ')
  const body = [str(p.theme), str(p.caption_hint)].filter(Boolean).join(' — ')
  return [head, body].filter(Boolean).join('\n')
}

function calendar(o: Json, ess: Json, dd: Json | null): string {
  const weeks = dd ? objs(dd.full_month) : []
  const body = weeks.length
    ? weeks.map(w => section(`Week ${w.week ?? ''}`.trim(), objs(w.posts).map(calendarPost).join('\n\n'))).join('\n\n')
    : section('This week', objs(ess.this_week).map(calendarPost).join('\n\n'))
  return join([
    field('Month', o.month),
    field('Theme', ess.top_theme),
    body,
    dd ? section('Strategy', str(dd.content_strategy)) : '',
    dd ? section('Posting rhythm', str(dd.posting_rhythm)) : '',
    dd ? section('Why these themes', str(dd.theme_rationale)) : '',
  ])
}

function competitor(o: Json, ess: Json, dd: Json | null): string {
  const opps = objs(ess.opportunities).map(
    x => `• ${str(x.gap)}${str(x.urgency) ? ` (${str(x.urgency)} urgency)` : ''}`,
  )
  const scores =
    typeof ess.your_score === 'number' && typeof ess.leader_score === 'number'
      ? `Your score: ${ess.your_score}/100 · Market leader: ${ess.leader_score}/100`
      : ''
  return join([
    strs(o.competitors).length ? `Compared with: ${strs(o.competitors).join(', ')}` : '',
    str(ess.top_finding),
    scores,
    section('Opportunities', opps.join('\n')),
    dd ? section('Full audit', str(dd.full_audit)) : '',
    dd ? section('What to do', str(dd.detailed_recommendations)) : '',
    dd ? section('Roadmap', str(dd.implementation_roadmap)) : '',
  ])
}

function design(o: Json, ess: Json, dd: Json | null): string {
  const images = [str(ess.primary_url), ...strs(ess.variations)].filter(Boolean)
  return join([
    section('Images', images.join('\n')),
    field('Size', ess.dimensions),
    field('Suggested caption', (dd && str(dd.caption_expanded)) || ess.caption_suggestion),
    dd ? section('Design notes', str(dd.design_notes)) : '',
    dd ? section('How to use it', bullets(strs(dd.usage_tips))) : '',
  ])
}

/** Last resort for a group we do not know: walk the object and print readable pairs. */
function generic(value: unknown, depth = 0): string {
  if (depth > 4) return ''
  if (typeof value === 'string' || typeof value === 'number') return str(value)
  if (Array.isArray(value)) {
    return value
      .map(v => (typeof v === 'string' || typeof v === 'number' ? `• ${str(v)}` : generic(v, depth + 1)))
      .filter(Boolean)
      .join('\n')
  }
  if (isObj(value)) {
    return Object.entries(value)
      .filter(([k]) => !['schema_version', 'output_group', 'headline'].includes(k))
      .map(([k, v]) => {
        const label = k.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase())
        const body = generic(v, depth + 1)
        if (!body) return ''
        return body.includes('\n') ? `${label}\n${body}` : `${label}: ${body}`
      })
      .filter(Boolean)
      .join('\n\n')
  }
  return ''
}

const FORMATTERS: Record<string, (o: Json, ess: Json, dd: Json | null) => string> = {
  caption,
  document: longDocument,
  script,
  whatsapp,
  email,
  strategy,
  intelligence,
  calendar,
  competitor,
  design,
}

// ─────────────────────────────────────────────────────────────
// Public API
// ─────────────────────────────────────────────────────────────

/** Structured (v2) output → readable text. Returns '' when there is nothing to show. */
export function structuredOutputToText(output: unknown, opts: { headline?: boolean } = {}): string {
  if (!isObj(output)) return ''
  const ess = isObj(output.essentials) ? output.essentials : {}
  const dd = isObj(output.deep_dive) ? output.deep_dive : null
  const format = FORMATTERS[str(output.output_group)]

  let body = ''
  try {
    body = format ? format(output, ess, dd) : ''
  } catch {
    body = ''
  }
  if (!body) body = generic({ ...ess, ...(dd ?? {}) })

  const headline = opts.headline ? str(output.headline) : ''
  return join([headline, body])
}

/**
 * Readable text for a saved generation, whichever way it was stored:
 *  - new results: structured JSON in `output_json` (or as a JSON string in `output_content`)
 *  - older results: plain text in `output_content`
 */
export function generationToText(
  gen: { output_json?: unknown; output_content?: string | null },
  opts: { headline?: boolean } = {},
): string {
  if (isObj(gen.output_json)) {
    const t = structuredOutputToText(gen.output_json, opts)
    if (t) return t
  }

  const raw = typeof gen.output_content === 'string' ? gen.output_content.trim() : ''
  if (!raw) return ''

  if (raw.startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(raw)
      if (isObj(parsed) && (parsed.schema_version != null || parsed.essentials != null)) {
        const t = structuredOutputToText(parsed, opts)
        if (t) return t
      }
    } catch {
      /* not JSON, fall through to plain text */
    }
  }
  return raw
}
