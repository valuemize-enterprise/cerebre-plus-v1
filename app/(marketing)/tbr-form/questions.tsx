// /app/(marketing)/tbr-form/questions.tsx
// Sections, questions and answer helpers for the TBR Africa Brand Fitting form.
// Changing the questions here updates the tape, review screen, plain-text copy
// and the Google Sheet columns (the collector adds a column per new label).

import type { ReactNode } from 'react'

export type SectionId = 'about' | 'identity' | 'voice' | 'market' | 'pr'
export type QuestionType = 'short' | 'long' | 'single' | 'multi' | 'three' | 'scale'

export interface Section {
  id:    SectionId
  n:     string
  name:  string
  short: string
}

export interface Question {
  id:           string
  s:            SectionId
  type:         QuestionType
  label:        string
  help?:        ReactNode
  placeholder?: string
  options?:     string[]
  exclusive?:   string
  optional?:    boolean
  ends?:        [string, string]
}

export interface MultiAnswer { sel: string[]; other: string }
export type Answer  = string | string[] | number | MultiAnswer
export type Answers = Record<string, Answer | undefined>

export const SECTIONS: Section[] = [
  { id: 'about',    n: '01', name: 'About you and TBR Africa',    short: 'About you'  },
  { id: 'identity', n: '02', name: 'Brand identity',              short: 'Identity'   },
  { id: 'voice',    n: '03', name: 'Messaging and tone of voice', short: 'Voice'      },
  { id: 'market',   n: '04', name: 'Customers and market',        short: 'Market'     },
  { id: 'pr',       n: '05', name: 'PR and the road ahead',       short: 'PR & ahead' },
]

export const QUESTIONS: Question[] = [
  { id: 'name_role', s: 'about', type: 'short', label: 'Your name and role', placeholder: 'Name, role' },
  { id: 'attendees', s: 'about', type: 'long', label: 'Who will attend the session, and who makes the final decisions on brand?', help: 'Names and roles are enough.' },
  { id: 'one_line', s: 'about', type: 'short', label: 'What does TBR Africa do, in one sentence — the way you’d explain it to a stranger at a party?', placeholder: 'We…' },
  { id: 'years', s: 'about', type: 'single', label: 'How long has TBR Africa been operating?', options: ['Less than 1 year', '1–3 years', '3–5 years', '5–10 years', 'More than 10 years'] },
  { id: 'where', s: 'about', type: 'multi', label: 'Where do you currently sell or serve customers?', help: 'Choose all that apply.', options: ['Lagos showroom', 'Other Nigerian cities', 'Online across Nigeria', 'Diaspora / international', 'Other'] },
  { id: 'products', s: 'about', type: 'long', label: 'List your main products or services.', help: 'Bespoke, ready-to-wear, accessories, styling — whatever you offer.' },

  { id: 'assets', s: 'identity', type: 'multi', label: 'Which of these does TBR Africa already have?', help: 'Choose all that apply. You can send the files after you finish.', options: ['Brand guidelines or brand book', 'Logo files', 'Mission statement', 'Vision statement', 'Core values', 'Brand promise or tagline', 'None of these'], exclusive: 'None of these' },
  { id: 'personality', s: 'identity', type: 'three', label: 'If TBR Africa were a person, how would you describe their personality in 3 words?' },
  { id: 'not', s: 'identity', type: 'long', label: 'What is TBR Africa absolutely NOT?', help: <>For example: <i>“We are not the cheapest option”</i>, <i>“We don’t do rush orders”</i>, <i>“We’re not for everyone”</i>.</> },

  { id: 'touchpoints', s: 'voice', type: 'multi', label: 'Where do customers come across TBR Africa?', help: 'Choose all that apply.', options: ['Instagram', 'TikTok', 'Facebook', 'WhatsApp', 'Website', 'Showroom', 'Fashion shows or events', 'Press', 'Referrals', 'Other'] },
  { id: 'handle', s: 'voice', type: 'short', label: 'What is your main Instagram handle or social media page?', placeholder: '@' },
  { id: 'tone', s: 'voice', type: 'long', label: 'How would you describe TBR’s tone of voice today, and where does it feel inconsistent?', help: <>For example: <i>“Instagram feels premium, but WhatsApp replies feel rushed.”</i></> },
  { id: 'clarity', s: 'voice', type: 'scale', label: 'How clear is it to a stranger, within 10 seconds of visiting your page, what you sell and what to do next?', ends: ['Not clear at all', 'Very clear'] },

  { id: 'ideal', s: 'market', type: 'long', label: 'Describe your ideal customer in a sentence or two.' },
  { id: 'actual', s: 'market', type: 'long', label: 'Who is actually buying from you right now — the same person, or someone different?' },
  { id: 'found', s: 'market', type: 'multi', label: 'How do most customers find you today?', help: 'Choose all that apply.', options: ['Instagram', 'Referrals / word of mouth', 'Walk-ins', 'Events', 'Paid ads', 'Google search', 'Other'] },
  { id: 'why', s: 'market', type: 'long', label: 'If a customer explained to a friend why they chose TBR over any other option, what would they say?' },
  { id: 'objection', s: 'market', type: 'long', label: 'What is the #1 question or objection customers raise before they buy?' },
  { id: 'competitors', s: 'market', type: 'long', label: 'Who are your 2–3 biggest competitors, and what do they do better than you?' },

  { id: 'media', s: 'pr', type: 'long', optional: true, label: 'What media coverage, awards or partnerships has TBR had, and which outlets or audiences matter most to you?' },
  { id: 'plans', s: 'pr', type: 'long', label: 'What launches, collections or events are planned for the next 12 months?' },
  { id: 'three_years', s: 'pr', type: 'long', label: 'In three years, what should the market say about TBR Africa?' },
  { id: 'frustration', s: 'pr', type: 'long', label: 'What is frustrating you most about the brand at the moment?' },
  { id: 'anything', s: 'pr', type: 'long', optional: true, label: 'Is there anything else we should know before the session?' },
]

export const TOTAL = QUESTIONS.length

export const sectionOf    = (id: SectionId) => SECTIONS.find(s => s.id === id)!
export const sectionCount = (id: SectionId) => QUESTIONS.filter(q => q.s === id).length

// ── Answer helpers ─────────────────────────────────────────────
export function isAnswered(q: Question, answers: Answers): boolean {
  const a = answers[q.id]
  if (a == null) return false
  switch (q.type) {
    case 'short':
    case 'long':   return typeof a === 'string' && a.trim().length > 0
    case 'three':  return Array.isArray(a) && a.filter(w => String(w || '').trim()).length === 3
    case 'single': return typeof a === 'string' && a.length > 0
    case 'scale':  return typeof a === 'number'
    case 'multi': {
      const m = a as MultiAnswer
      if (!m.sel || !m.sel.length) return false
      if (m.sel.includes('Other') && !String(m.other || '').trim()) return false
      return true
    }
  }
}

export function formatAnswer(q: Question, answers: Answers): string {
  if (!isAnswered(q, answers)) return ''
  const a = answers[q.id]
  switch (q.type) {
    case 'three': return (a as string[]).map(w => String(w).trim()).join(', ')
    case 'scale': return a + ' out of 5'
    case 'multi': {
      const m = a as MultiAnswer
      return m.sel.map(o => (o === 'Other' ? 'Other: ' + String(m.other).trim() : o)).join(', ')
    }
    default: return String(a).trim()
  }
}

/** Index of the first required question still unanswered, or TOTAL if none. */
export function firstOpen(answers: Answers): number {
  const i = QUESTIONS.findIndex(q => !q.optional && !isAnswered(q, answers))
  return i < 0 ? TOTAL : i
}

export const missingRequired = (answers: Answers) =>
  QUESTIONS.filter(q => !q.optional && !isAnswered(q, answers))

// ── Output ─────────────────────────────────────────────────────
export function plainText(answers: Answers): string {
  const when = new Date().toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })
  let t = 'TBR AFRICA — BRAND SESSION PREPARATION\n' + when + '\n'
  SECTIONS.forEach(s => {
    t += '\n' + s.n + ' · ' + s.name.toUpperCase() + '\n'
    QUESTIONS.forEach((q, i) => {
      if (q.s !== s.id) return
      t += '\n' + (i + 1) + '. ' + q.label + '\n' + (formatAnswer(q, answers) || '(not answered)') + '\n'
    })
  })
  return t
}

/** Shape expected by the Apps Script collector (doPost). */
export function payload(answers: Answers) {
  return {
    form:        'TBR Africa — Brand Session Preparation',
    submittedAt: new Date().toISOString(),
    respondent:  formatAnswer(QUESTIONS[0], answers),
    items: QUESTIONS.map((q, i) => ({
      n:       i + 1,
      id:      q.id,
      section: sectionOf(q.s).name,
      label:   q.label,
      answer:  formatAnswer(q, answers),
    })),
    text: plainText(answers),
  }
}
