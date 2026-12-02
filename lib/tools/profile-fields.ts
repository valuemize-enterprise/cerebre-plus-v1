/**
 * Pure helpers for the Business profile page.
 *
 * Kept out of the page so the rules that protect saved data can be tested
 * without a browser. No imports, no side effects.
 */

export type ProfileForm = Record<string, any>

// ── Brand voice ──────────────────────────────────────────────────────────
// These seven are the values the database column accepts (brand_voice_type in
// migration 001). Earlier screens offered four others (warm_friendly,
// playful_energetic, luxury_premium, community_local); each maps to the nearest
// of the seven so nothing is lost and a save can never be refused for it.
export const BRAND_VOICES = [
  { value: 'professional',       label: 'Professional',     sub: 'Authoritative, clear, credible' },
  { value: 'friendly',           label: 'Warm & Friendly',  sub: 'Approachable, caring, relatable' },
  { value: 'bold_direct',        label: 'Bold & Direct',    sub: 'Confident, no-nonsense, powerful' },
  { value: 'storytelling',       label: 'Storyteller',      sub: 'Personal, warm, paints a picture' },
  { value: 'educational',        label: 'Educational',      sub: 'Informative, expert, helpful' },
  { value: 'youthful_energetic', label: 'Playful',          sub: 'Fun, energetic, youthful' },
  { value: 'luxury',             label: 'Luxury',           sub: 'Exclusive, sophisticated, premium' },
] as const

const LEGACY_VOICE: Record<string, string> = {
  warm_friendly:     'friendly',
  playful_energetic: 'youthful_energetic',
  luxury_premium:    'luxury',
  community_local:   'friendly',
}

/** One of the seven accepted values, or '' when nothing usable is stored. */
export function cleanBrandVoice(raw: unknown): string {
  const v = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  if (!v) return ''
  if (BRAND_VOICES.some(b => b.value === v)) return v
  return LEGACY_VOICE[v] ?? ''
}

// ── Language ─────────────────────────────────────────────────────────────
// The AI prompts read this value as plain English ("written in {language}"),
// and the database default is "Nigerian English", so the saved value is the
// readable name, not a code.
export const LANGUAGES = [
  { value: 'Nigerian English', label: 'Nigerian English (recommended)' },
  { value: 'Formal English',   label: 'Formal English' },
  { value: 'Nigerian Pidgin',  label: 'Nigerian Pidgin (casual)' },
  { value: 'Yoruba',           label: 'Yoruba' },
  { value: 'Igbo',             label: 'Igbo' },
  { value: 'Hausa',            label: 'Hausa' },
] as const

const LEGACY_LANGUAGE: Array<[RegExp, string]> = [
  [/^en-?ng\b/i,     'Nigerian English'],
  [/^en-?formal\b/i, 'Formal English'],
  [/^pidgin\b/i,     'Nigerian Pidgin'],
  [/^yoruba\b/i,     'Yoruba'],
  [/^igbo\b/i,       'Igbo'],
  [/^hausa\b/i,      'Hausa'],
]

/**
 * Maps whatever is stored to one of the readable names above. Older saves hold
 * codes ("en-NG") and some hold a code with stray markup after it
 * (en-NG className='bg-black'), written by an earlier bug in the dropdown.
 * Anything unrecognised becomes the default rather than being passed on.
 */
export function cleanLanguage(raw: unknown): string {
  const v = typeof raw === 'string' ? raw.trim() : ''
  if (!v) return 'Nigerian English'
  const exact = LANGUAGES.find(l => l.value.toLowerCase() === v.toLowerCase())
  if (exact) return exact.value
  for (const [re, name] of LEGACY_LANGUAGE) if (re.test(v)) return name
  return 'Nigerian English'
}

// ── Years in business ────────────────────────────────────────────────────
// The column is an INTEGER with a 0 to 100 check. Sending an empty string (or
// anything out of range) makes the whole save fail, so blank means "not given".
export function normaliseYears(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null
  const n = typeof raw === 'number' ? raw : parseInt(String(raw).trim(), 10)
  if (!Number.isFinite(n)) return null
  return Math.min(100, Math.max(0, Math.trunc(n)))
}

// ── Brand colour ─────────────────────────────────────────────────────────
export const isHexColour = (v: unknown): v is string =>
  typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim())

// ── Which tab holds which field ──────────────────────────────────────────
export const SECTION_LABELS = ['Business', 'Selling', 'Brand', 'Online', 'Contact'] as const

export const SECTION_HINTS = [
  'The basics we use in everything we write for you.',
  'What you sell, what it costs, and what you want customers to do.',
  'How your business sounds and looks.',
  'Where customers can find you online.',
  'How customers reach you. Your WhatsApp matters most.',
] as const

const FIELD_SECTION: Record<string, number> = {
  business_name: 0, industry: 0, city: 0, years_in_business: 0, description: 0,
  unique_advantage: 0, social_proof: 0, target_customer: 0, logo_url: 0,
  price_range: 1, primary_cta: 1, marketing_challenges: 1,
  brand_voice: 2, brand_colour: 2, language_preference: 2,
  instagram: 3, facebook: 3, tiktok: 3, linkedin: 3,
  whatsapp: 4, phone: 4, email_contact: 4, address: 4, business_hours: 4,
}

/** The tab a field lives on (0 when unknown, so a bad link still opens the first tab). */
export function sectionForField(key: string | null | undefined): number {
  return key && key in FIELD_SECTION ? FIELD_SECTION[key] : 0
}

export const fieldDomId = (key: string) => `field-${key}`

// ── Completeness ─────────────────────────────────────────────────────────
export const SCORED_FIELDS: Array<{ key: string; weight: number; label: string }> = [
  { key: 'business_name',        weight: 10, label: 'Business name' },
  { key: 'industry',             weight: 10, label: 'Industry' },
  { key: 'city',                 weight: 8,  label: 'City' },
  { key: 'description',          weight: 12, label: 'What you do' },
  { key: 'unique_advantage',     weight: 12, label: 'Your advantage' },
  { key: 'target_customer',      weight: 10, label: 'Who you sell to' },
  { key: 'whatsapp',             weight: 10, label: 'WhatsApp number' },
  { key: 'social_proof',         weight: 8,  label: 'Customer proof' },
  { key: 'brand_voice',          weight: 5,  label: 'How you sound' },
  { key: 'price_range',          weight: 5,  label: 'Your prices' },
  { key: 'years_in_business',    weight: 5,  label: 'Years in business' },
  { key: 'marketing_challenges', weight: 5,  label: 'Your challenges' },
]

export function calcCompleteness(form: ProfileForm): { score: number; missing: Array<{ key: string; label: string }> } {
  let total = 0
  const missing: Array<{ key: string; label: string }> = []
  for (const field of SCORED_FIELDS) {
    const v = form[field.key]
    const filled = Array.isArray(v) ? v.length > 0 : typeof v === 'string' ? v.trim() !== '' : Boolean(v)
    if (filled) total += field.weight
    else missing.push({ key: field.key, label: field.label })
  }
  return { score: Math.min(100, total), missing: missing.slice(0, 4) }
}

// ── What gets sent to the database ───────────────────────────────────────
const TEXT_KEYS = [
  'business_name', 'industry', 'city', 'country', 'description', 'unique_advantage',
  'target_customer', 'price_range', 'social_proof', 'logo_url',
  'whatsapp', 'phone', 'email_contact', 'address', 'business_hours',
  'instagram', 'facebook', 'linkedin', 'tiktok', 'primary_cta',
] as const

/**
 * Builds the row to save from the form. Only known columns are sent, text is
 * trimmed, blank years becomes null (never ''), an invalid colour is left out
 * rather than saved, brand voice is one of the accepted values (or left out),
 * and the language is always a readable name.
 * `only` limits the result to some keys (used for the logo, which saves on its own).
 */
export function buildProfilePayload(form: ProfileForm, only?: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  const want = (k: string) => !only || only.includes(k)

  for (const k of TEXT_KEYS) {
    if (!want(k) || !(k in form)) continue
    const v = form[k]
    out[k] = typeof v === 'string' ? v.trim() : v ?? ''
  }
  if (want('years_in_business') && 'years_in_business' in form) out.years_in_business = normaliseYears(form.years_in_business)
  if (want('brand_voice') && 'brand_voice' in form) {
    const voice = cleanBrandVoice(form.brand_voice)
    if (voice) out.brand_voice = voice          // never send '' to the enum column
  }
  if (want('brand_colour') && isHexColour(form.brand_colour)) out.brand_colour = form.brand_colour.trim()
  if (want('language_preference') && 'language_preference' in form) out.language_preference = cleanLanguage(form.language_preference)
  if (want('marketing_challenges') && Array.isArray(form.marketing_challenges)) out.marketing_challenges = form.marketing_challenges
  return out
}
