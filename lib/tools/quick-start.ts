/**
 * Quick start: get a tool from "opened" to "ready to create" in as few taps as possible.
 *
 * What a person actually has to do on a tool page is type (or tap an idea for) the
 * one or two things only they know. Everything else is filled in for them:
 *
 *   saved    the choice they made last time they used this tool
 *   profile  facts we already know about their business (audience, location, ...)
 *   picked   the first option of a multiple-choice field (the most common one)
 *
 * Nothing here touches the network. It is pure, so it is safe on server and client.
 */

import type { ToolDefinition, ToolFormField } from './registry'

export type FormValue = string | string[] | boolean
export type FormValues = Record<string, FormValue>
export type AutoSource = 'saved' | 'profile' | 'picked'

// ─────────────────────────────────────────────────────────────
// Goals: the plain-language starting points shown on Home and in the Create sheet
// ─────────────────────────────────────────────────────────────

export interface QuickGoal {
  id:     string
  icon:   string
  title:  string
  sub:    string
  toolId: string
}

export const QUICK_GOALS: QuickGoal[] = [
  { id: 'whatsapp', icon: '💬', title: 'Get customers on WhatsApp', sub: 'A message you can send today', toolId: 'whatsapp-campaign-builder' },
  { id: 'post',     icon: '📸', title: 'Write an Instagram post',   sub: 'A caption that gets people to reply',            toolId: 'caption-craft' },
  { id: 'plan',     icon: '🗓️', title: 'Plan my month',            sub: 'Know exactly what to post, day by day',          toolId: 'content-calendar' },
  { id: 'ad',       icon: '📣', title: 'Make an ad that sells',     sub: 'For Facebook and Instagram',                     toolId: 'ad-scribe' },
  { id: 'promo',    icon: '🏷️', title: 'Announce a promo',         sub: 'Tell people about your offer, fast',             toolId: 'promo-blast' },
  { id: 'video',    icon: '🎬', title: 'Script a short video',      sub: 'Know what to say and show on camera',            toolId: 'video-script-forge' },
]

// ─────────────────────────────────────────────────────────────
// What we know about the business
// ─────────────────────────────────────────────────────────────

export interface QuickProfile {
  targetCustomer?:  string | null
  description?:     string | null
  uniqueAdvantage?: string | null
  city?:            string | null
}

// Explicit lists, so a wrong guess can never fill the wrong field.
const AUDIENCE_KEYS = new Set([
  'target_audience', 'target_audience_description', 'audience_profile', 'target_who_reads',
  'target_reader', 'reader_description', 'current_customer_description', 'target_customer', 'target_audience_detail',
])
const PRODUCT_KEYS  = new Set(['product_or_service', 'product_service', 'who_you_are', 'product_being_sold', 'product_or_offer'])
const USP_KEYS      = new Set(['your_differentiators', 'unique_advantage'])
const LOCATION_KEYS = new Set(['business_location', 'target_location'])

// Choices where a wrong guess would change the meaning of the result.
// These are never picked for the person.
const NEVER_PICK = new Set([
  'is_complaint_valid', 'crisis_type', 'objection', 'retarget_audience', 'time_since_interaction',
  'inactive_period', 'pricing_context', 'positioning_challenge', 'campaign_month', 'relationship_stage',
])

// Where the first option is not the best everyday starting point.
const PREFERRED: Record<string, string> = {
  emotional_hook: 'desire_angle',
}

/** True for fields we fill from the business profile (so they are not "typed by the person"). */
export const isProfileFillableKey = (key: string): boolean =>
  AUDIENCE_KEYS.has(key) || PRODUCT_KEYS.has(key) || USP_KEYS.has(key) || LOCATION_KEYS.has(key)

const isOptionType = (f: ToolFormField) =>
  f.type === 'select' || f.type === 'radio' || f.type === 'multiselect' || f.type === 'toggle'

const clean = (v: string | null | undefined, max?: number): string => {
  const t = (v ?? '').trim()
  return max && t.length > max ? t.slice(0, max).trimEnd() : t
}

export const isEmptyValue = (v: FormValue | undefined): boolean =>
  v === undefined || v === '' || (Array.isArray(v) && v.length === 0)

// ─────────────────────────────────────────────────────────────
// Remembering choices between visits
// ─────────────────────────────────────────────────────────────

export const prefsKey = (toolId: string) => `cerebre_prefs_${toolId}`

/** The multiple-choice answers worth remembering (never the typed text). */
export function pickablePrefs(tool: ToolDefinition, form: FormValues): FormValues {
  const out: FormValues = {}
  for (const f of tool.formBlocks) {
    if (!isOptionType(f)) continue
    const v = form[f.key]
    if (v !== undefined && !isEmptyValue(v)) out[f.key] = v
  }
  return out
}

// ─────────────────────────────────────────────────────────────
// The engine
// ─────────────────────────────────────────────────────────────

export interface QuickStart {
  /** Values to fill in, only for fields that are still empty. */
  values: FormValues
  /** Where each filled value came from, so the page can say so honestly. */
  source: Record<string, AutoSource>
}

export function buildQuickStart(
  tool:    ToolDefinition,
  profile: QuickProfile | null | undefined,
  saved?:  FormValues | null,
): QuickStart {
  const values: FormValues = {}
  const source: Record<string, AutoSource> = {}

  for (const f of tool.formBlocks) {
    // 1) What they chose last time, for any multiple-choice field
    const remembered = saved?.[f.key]
    if (isOptionType(f) && remembered !== undefined && !isEmptyValue(remembered)) {
      // Only reuse a remembered option that still exists
      const valid =
        f.type === 'toggle' ? typeof remembered === 'boolean'
        : f.type === 'multiselect'
          ? Array.isArray(remembered) && remembered.every((r) => f.options?.some((o) => o.value === r))
          : typeof remembered === 'string' && Boolean(f.options?.some((o) => o.value === remembered))
      if (valid) { values[f.key] = remembered; source[f.key] = 'saved'; continue }
    }

    // Fields with their own default are already handled by the tool definition
    if (f.defaultValue !== undefined) continue

    // 2) Facts we already know about the business
    if (f.type === 'text' || f.type === 'textarea') {
      let fact = ''
      if (AUDIENCE_KEYS.has(f.key))      fact = clean(profile?.targetCustomer,  f.maxLength)
      else if (PRODUCT_KEYS.has(f.key))  fact = clean(profile?.description,     f.maxLength)
      else if (USP_KEYS.has(f.key))      fact = clean(profile?.uniqueAdvantage, f.maxLength)
      else if (LOCATION_KEYS.has(f.key)) fact = clean(profile?.city,            f.maxLength)
      if (fact) { values[f.key] = fact; source[f.key] = 'profile' }
      continue
    }

    // 3) The most common option, for required multiple-choice fields
    if (f.required && f.tier !== 'more_context' && !NEVER_PICK.has(f.key) && f.options?.length) {
      if (f.type === 'select' || f.type === 'radio') {
        const preferred = PREFERRED[f.key]
        values[f.key] = f.options.some((o) => o.value === preferred) ? preferred : f.options[0].value
        source[f.key] = 'picked'
      } else if (f.type === 'multiselect') {
        values[f.key] = [f.options[0].value]
        source[f.key] = 'picked'
      }
    }
  }

  return { values, source }
}

/** Required first-screen fields that are still empty. */
export function remainingRequired(tool: ToolDefinition, form: FormValues): ToolFormField[] {
  return tool.formBlocks.filter(
    (f) => f.tier === 'primary' && f.required && isEmptyValue(form[f.key]),
  )
}

/**
 * One short line describing the multiple-choice settings, e.g.
 * "Instagram · Educational value · 3 caption variations".
 */
export function describeChoices(fields: ToolFormField[], form: FormValues): string {
  const parts: string[] = []
  for (const f of fields) {
    const v = form[f.key]
    if (v === undefined || isEmptyValue(v) || typeof v === 'boolean') continue
    const label = (val: string) =>
      (f.options?.find((o) => o.value === val)?.label ?? val).replace(/\s*\(recommended\)/i, '').trim()
    parts.push(Array.isArray(v) ? v.map(label).join(', ') : label(v))
  }
  return parts.join(' · ')
}

// ─────────────────────────────────────────────────────────────
// From a content idea straight into a tool
// ─────────────────────────────────────────────────────────────

export interface IdeaLike { hook: string; concept: string }

/**
 * Turns a daily content idea into form values for the tool it recommends.
 * The idea goes into the one box that asks "what is this about?": the first required
 * free-text field that is not already filled from the business profile. If a tool has
 * no such box (a calendar, say), it falls back to a long-text box, else nothing.
 */
export function ideaToPrefill(tool: ToolDefinition | undefined, idea: IdeaLike): FormValues {
  if (!tool) return {}
  const isText = (f: ToolFormField) => f.type === 'text' || f.type === 'textarea'
  const target =
    tool.formBlocks.find((f) => isText(f) && f.required && f.tier !== 'more_context' && !isProfileFillableKey(f.key)) ??
    tool.formBlocks.find((f) => f.type === 'textarea' && !isProfileFillableKey(f.key))
  if (!target) return {}

  const concept = clean(idea.concept)
  const hook = clean(idea.hook)
  let text = hook && concept ? `${concept} Start with: "${hook}"` : concept || hook
  const max = target.maxLength ?? 500
  if (text.length > max) text = hook && hook.length <= max ? hook : clean(text, max)
  return text ? { [target.key]: text } : {}
}
