'use client'
// ═══════════════════════════════════════════════════════════════
// /app/(dashboard)/profile/page.tsx
// Business profile: the brain of every Cerebre Plus result.
// The more complete it is, the more the results sound like the business.
//
// How saving works (this matters for customers' data):
//   • Text boxes save when you leave them. Choices (industry, voice, city,
//     challenges, suggestions) save a moment after you tap.
//   • Everything is read from one always-current copy of the form, so a save
//     can never send an older version of what you just typed.
//   • What gets sent is built by buildProfilePayload (lib/tools/profile-fields):
//     blank years become null, brand voice is one of the accepted values, and
//     only real columns are sent.
//   • Nothing is written when nothing changed.
//
// Links like /profile?focus=whatsapp open the right tab and put the cursor
// in that field (the dashboard's "complete your profile" list uses them).
// ═══════════════════════════════════════════════════════════════

import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  CheckCircle2, Circle, Upload, Save, Sparkles, ChevronRight, ChevronLeft,
  Building2, Target, Palette, Globe, Phone, Loader2,
} from 'lucide-react'
import { createBrowserClient }  from '@/lib/supabase/client'
import { useUser }              from '@/lib/hooks/useUser'
import { useToast }             from '@/components/ui/ModalToastSelect'
import { SuggestionStrip }                         from '@/components/tools/SuggestionStrip'
import { AISuggestionStrip }                       from '@/components/tools/AISuggestionStrip'
import {
  getFieldSuggestions,
  type ProfileContext,
} from '@/lib/tools/form-suggestions'
import { IndustrySelector } from '@/components/ui/IndustrySelector'
import {
  BRAND_VOICES, LANGUAGES, SECTION_LABELS, SECTION_HINTS,
  cleanBrandVoice, cleanLanguage, isHexColour, sectionForField, fieldDomId,
  calcCompleteness, buildProfilePayload, type ProfileForm,
} from '@/lib/tools/profile-fields'

const GOLD = '#E09818'

const NIGERIAN_CITIES = [
  'Lagos', 'Abuja', 'Port Harcourt', 'Kano', 'Ibadan', 'Enugu',
  'Benin City', 'Kaduna', 'Warri', 'Aba', 'Onitsha', 'Ilorin',
  'Abeokuta', 'Calabar', 'Jos', 'Maiduguri', 'Zaria', 'Uyo',
  'Owerri', 'Asaba', 'Akure', 'Sokoto', 'Other',
]

// These exact strings are what get saved, so they are not reworded.
const CHALLENGE_OPTIONS = [
  'Not generating enough leads',
  'Converting enquiries to sales',
  'Standing out from competitors',
  'Social media not working',
  'Low ad ROI / wasted spend',
  'Google visibility / SEO',
  'Customer retention & repeat business',
  'Building brand trust and credibility',
  'Creating consistent content',
  'WhatsApp marketing effectiveness',
]

const INPUT_BASE =
  'w-full rounded-xl border border-white/15 bg-white/5 px-4 text-base text-white placeholder:text-white/50 focus:border-[#E09818]/60 focus:outline-none focus:ring-2 focus:ring-[#E09818]/25 transition-colors'

// ─────────────────────────────────────────────────────────────
// FIELD COMPONENTS
// ─────────────────────────────────────────────────────────────

function FieldInput({
  id, label, value, onChange, onBlur,
  placeholder, type = 'text', maxLength, helpText, required,
  inputMode, autoCapitalize, min, max,
}: {
  id:              string
  label:           string
  value:           string
  onChange:        (v: string) => void
  onBlur?:         () => void
  placeholder?:    string
  type?:           string
  maxLength?:      number
  helpText?:       string
  required?:       boolean
  inputMode?:      React.HTMLAttributes<HTMLInputElement>['inputMode']
  autoCapitalize?: string
  min?:            number
  max?:            number
}) {
  const hintId = `${id}-hint`
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-white/85">
        {label}
        {required && <span className="ml-1 text-xs text-[#E09818]" aria-hidden="true">*</span>}
      </label>
      {helpText && <p id={hintId} className="text-sm text-white/60">{helpText}</p>}
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        placeholder={placeholder}
        maxLength={maxLength}
        inputMode={inputMode}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCapitalize === 'none' ? 'off' : undefined}
        spellCheck={autoCapitalize === 'none' ? false : undefined}
        min={min}
        max={max}
        aria-describedby={helpText ? hintId : undefined}
        className={`${INPUT_BASE} min-h-[48px] py-3`}
      />
      {maxLength && value.length > maxLength * 0.8 && (
        <p className="text-right text-xs text-white/60">{value.length}/{maxLength}</p>
      )}
    </div>
  )
}

function FieldTextarea({
  id, label, value, onChange, onBlur, placeholder, rows = 3, maxLength, helpText, required,
}: {
  id:           string
  label:        string
  value:        string
  onChange:     (v: string) => void
  onBlur?:      () => void
  placeholder?: string
  rows?:        number
  maxLength?:   number
  helpText?:    string
  required?:    boolean
}) {
  const hintId = `${id}-hint`
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-white/85">
        {label}
        {required && <span className="ml-1 text-xs text-[#E09818]" aria-hidden="true">*</span>}
      </label>
      {helpText && <p id={hintId} className="text-sm text-white/60">{helpText}</p>}
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        aria-describedby={helpText ? hintId : undefined}
        className={`${INPUT_BASE} resize-none py-3`}
      />
      {maxLength && <p className="text-right text-xs text-white/60">{value.length}/{maxLength}</p>}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// MAIN PAGE
// ─────────────────────────────────────────────────────────────

type SaveState = 'idle' | 'saving' | 'saved'

export default function ProfilePage() {
  const router      = useRouter()
  const params      = useSearchParams()
  const focusField  = params.get('focus')
  const { profile: initialProfile, loading: profileLoading } = useUser()
  const { toast }   = useToast()
  const supabase    = useMemo(() => createBrowserClient(), [])

  const [form, setForm]                   = useState<ProfileForm>({})
  const [saveState, setSaveState]         = useState<SaveState>('idle')
  const [logoUploading, setLogoUploading] = useState(false)
  const [activeSection, setActiveSection] = useState(() => sectionForField(focusField))

  const fileRef      = useRef<HTMLInputElement>(null)
  const formRef      = useRef<ProfileForm>({})          // always-current copy; saves read from here
  const initialised  = useRef(false)
  const lastSaved    = useRef('')                       // what the database already has
  const flashTimer   = useRef<ReturnType<typeof setTimeout> | null>(null)
  const soonTimer    = useRef<ReturnType<typeof setTimeout> | null>(null)
  const claimTried   = useRef(false)
  const focusDone    = useRef(false)
  const inflight     = useRef<{ key: string; promise: Promise<boolean> } | null>(null)   // a save already on its way

  const profileId = (initialProfile as any)?.id as string | undefined

  // Fill the form once, when the profile arrives.
  useEffect(() => {
    if (!initialProfile || initialised.current) return
    initialised.current = true
    const p: any = initialProfile
    const f: ProfileForm = {
      business_name:     p.business_name || '',
      industry:          p.industry      || '',
      city:              p.city          || '',
      country:           p.country       || 'Nigeria',
      years_in_business: p.years_in_business?.toString() || '',
      description:       p.description   || '',
      unique_advantage:  p.unique_advantage  || '',
      target_customer:   p.target_customer   || '',
      brand_voice:       cleanBrandVoice(p.brand_voice),
      language_preference: cleanLanguage(p.language_preference),
      price_range:       p.price_range    || '',
      social_proof:      p.social_proof   || '',
      logo_url:          p.logo_url       || '',
      brand_colour:      p.brand_colour   || '#E09818',
      whatsapp:          p.whatsapp       || '',
      phone:             p.phone          || '',
      email_contact:     p.email_contact  || '',
      address:           p.address        || '',
      business_hours:    p.business_hours || '',
      instagram:         p.instagram      || '',
      facebook:          p.facebook       || '',
      linkedin:          p.linkedin       || '',
      tiktok:            p.tiktok         || '',
      marketing_challenges: (p.marketing_challenges as string[]) || [],
      primary_cta:       p.primary_cta    || '',
    }
    formRef.current = f
    lastSaved.current = JSON.stringify(buildProfilePayload(f))
    setForm(f)
  }, [initialProfile])

  const setField = useCallback((key: string, value: any) => {
    formRef.current = { ...formRef.current, [key]: value }
    setForm(formRef.current)
  }, [])

  // Suggestion engine context: updates as the form is filled in.
  const profileCtx = useMemo((): ProfileContext => ({
    businessName:     form.business_name as string,
    industry:         form.industry      as string,
    city:             form.city          as string,
    targetCustomer:   form.target_customer as string,
    description:      form.description   as string,
    uniqueAdvantage:  form.unique_advantage as string,
  }), [form.business_name, form.industry, form.city, form.target_customer, form.description, form.unique_advantage])

  // Saves what is in the form now. `only` limits it to some fields; `force` saves even if nothing changed.
  const persist = useCallback(async (opts: { only?: string[]; force?: boolean } = {}): Promise<boolean> => {
    if (!profileId) return false
    const current = formRef.current
    const payload = buildProfilePayload(current, opts.only)
    const key = JSON.stringify(buildProfilePayload(current))

    const flashSaved = () => {
      setSaveState('saved')
      if (flashTimer.current) clearTimeout(flashTimer.current)
      flashTimer.current = setTimeout(() => setSaveState('idle'), 2200)
    }

    if (!opts.only && key === lastSaved.current) {
      if (opts.force) flashSaved()
      return true
    }

    // The same data is already being saved (for example a field's blur, then a tap on Done): wait for that one.
    if (!opts.only && inflight.current?.key === key) return inflight.current.promise

    const run = (async (): Promise<boolean> => {
      setSaveState('saving')
      const { score } = calcCompleteness(current)
      const { error } = await supabase
        .from('profiles')
        .update({ ...payload, profile_completeness_score: score })
        .eq('id', profileId)

      if (error) {
        console.error('[profile] save failed:', error.message)
        setSaveState('idle')
        toast({ type: 'error', title: "We couldn't save that", description: 'Check your connection, then tap Save to try again.' })
        return false
      }

      if (!opts.only) lastSaved.current = key
      flashSaved()

      // Skipped onboarding earlier? Filling in the basics here earns the same setup bonus.
      // The server pays it once per account, so asking again is harmless.
      if (!claimTried.current && current.business_name?.trim() && current.industry) {
        claimTried.current = true
        fetch('/api/onboarding/claim', { method: 'POST' })
          .then(r => (r.ok ? r.json() : null))
          .then(d => {
            if (d?.rewarded) toast({ type: 'success', title: `+${d.coins} bonus coins`, description: 'Thanks for setting up your business. The coins are in your balance now.' })
          })
          .catch(() => {})
      }
      return true
    })()

    if (!opts.only) {
      inflight.current = { key, promise: run }
      run.finally(() => { if (inflight.current?.promise === run) inflight.current = null })
    }
    return run
  }, [profileId, supabase, toast])

  const persistRef = useRef(persist)
  persistRef.current = persist

  // A tap on a choice saves a moment later (so quick changes go out together).
  const saveSoon = useCallback(() => {
    if (soonTimer.current) clearTimeout(soonTimer.current)
    soonTimer.current = setTimeout(() => { soonTimer.current = null; persistRef.current() }, 600)
  }, [])

  const pick = useCallback((key: string, value: any) => {
    setField(key, value)
    saveSoon()
  }, [setField, saveSoon])

  // Leaving the page with a save waiting: send it now.
  useEffect(() => () => {
    if (flashTimer.current) clearTimeout(flashTimer.current)
    if (soonTimer.current) { clearTimeout(soonTimer.current); persistRef.current() }
  }, [])

  // Put the cursor in a field (and bring it into view).
  const focusFieldEl = useCallback((key: string) => {
    const el = document.getElementById(fieldDomId(key))
    if (!el) return false
    el.scrollIntoView({ block: 'center', behavior: 'smooth' })
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
      el.focus({ preventScroll: true })
    }
    return true
  }, [])

  // Arrived from a link like /profile?focus=whatsapp.
  useEffect(() => {
    if (!focusField || focusDone.current || profileLoading || !initialised.current) return
    const t = setTimeout(() => { if (focusFieldEl(focusField)) focusDone.current = true }, 150)
    return () => clearTimeout(t)
  }, [focusField, profileLoading, form, focusFieldEl])

  const goSection = useCallback((i: number) => {
    setActiveSection(i)
    requestAnimationFrame(() => document.getElementById('profile-tabs')?.scrollIntoView({ block: 'start', behavior: 'smooth' }))
  }, [])

  const jumpToField = useCallback((key: string) => {
    setActiveSection(sectionForField(key))
    setTimeout(() => focusFieldEl(key), 200)
  }, [focusFieldEl])

  // Logo upload
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) {
      toast({ type: 'warning', title: 'That file is too big', description: 'Please choose a logo under 2MB.' })
      input.value = ''
      return
    }
    setLogoUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch('/api/profile/upload-logo', { method: 'POST', body: formData })
      if (!res.ok) throw new Error('upload failed')
      const { url } = await res.json()
      setField('logo_url', url)
      await persist({ only: ['logo_url'] })
      toast({ type: 'success', title: 'Logo saved', description: 'It will show on the designs you make.' })
    } catch {
      toast({ type: 'error', title: "We couldn't upload that logo", description: 'Try a PNG or JPG under 2MB.' })
    }
    setLogoUploading(false)
    input.value = ''
  }

  const { score, missing } = calcCompleteness(form)

  const SECTION_ICONS = [
    <Building2 key="b" className="h-5 w-5" />,
    <Target    key="m" className="h-5 w-5" />,
    <Palette   key="p" className="h-5 w-5" />,
    <Globe     key="o" className="h-5 w-5" />,
    <Phone     key="c" className="h-5 w-5" />,
  ]

  const qualityLabel =
    score < 40 ? { text: 'Basic',   colour: '#EF4444' } :
    score < 70 ? { text: 'Good',    colour: '#F59E0B' } :
    score < 90 ? { text: 'Great',   colour: '#10B881' } :
                 { text: 'Expert',  colour: '#E09818' }

  const challenges = (form.marketing_challenges as string[]) || []
  const colourText = (form.brand_colour as string) || ''
  const showSkeleton = profileLoading && !initialProfile

  return (
    <div className="mx-auto max-w-2xl space-y-5">

      {/* ── Header ─────────────────────────────── */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-black text-white">Business profile</h1>
          <p className="mt-1 text-sm text-white/65">
            Tell us once. We use it in everything we write for you.
          </p>
        </div>
        <button
          type="button"
          onClick={() => persist({ force: true })}
          disabled={saveState === 'saving' || showSkeleton}
          className={`flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-4 text-sm font-bold transition-colors ${
            saveState === 'saved'
              ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
              : 'bg-[#E09818] text-[#0B1F3A] hover:opacity-90'
          } disabled:opacity-60`}
        >
          {saveState === 'saved'
            ? <><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Saved</>
            : saveState === 'saving'
              ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Saving…</>
              : <><Save className="h-4 w-4" aria-hidden="true" /> Save</>}
        </button>
      </div>

      {showSkeleton ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading your profile">
          <div className="h-32 animate-pulse rounded-2xl bg-white/5" />
          <div className="h-16 animate-pulse rounded-xl bg-white/5" />
          <div className="h-12 animate-pulse rounded-xl bg-white/5" />
          <div className="h-12 animate-pulse rounded-xl bg-white/5" />
          <div className="h-28 animate-pulse rounded-xl bg-white/5" />
        </div>
      ) : (<>

      {/* ── How complete it is ─────────────────── */}
      <div className="rounded-2xl border border-white/10 bg-white/5 p-4 sm:p-5">
        <div className="flex items-center gap-4 sm:gap-5">
          <div className="relative h-20 w-20 shrink-0">
            <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
              <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="6" />
              <circle
                cx="40" cy="40" r="34"
                fill="none"
                stroke={qualityLabel.colour}
                strokeWidth="6"
                strokeDasharray={`${2 * Math.PI * 34}`}
                strokeDashoffset={`${2 * Math.PI * 34 * (1 - score / 100)}`}
                strokeLinecap="round"
                className="transition-all duration-700"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-lg font-black text-white">{score}%</span>
              <span className="text-[11px] font-semibold" style={{ color: qualityLabel.colour }}>
                {qualityLabel.text}
              </span>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white">
              {score >= 90 ? 'Your profile is complete' : 'Your profile is ' + score + '% complete'}
            </p>
            <p className="mt-1 text-sm text-white/65">
              {score >= 90
                ? 'Everything we write is made for your business.'
                : 'Add these next. Your results will sound more like you.'}
            </p>
          </div>
        </div>
        {missing.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {missing.slice(0, 3).map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => jumpToField(m.key)}
                className="min-h-[40px] rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 text-sm font-medium text-amber-300 transition-colors hover:bg-amber-500/20"
              >
                + {m.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── Section tabs ───────────────────────── */}
      <div id="profile-tabs" className="scroll-mt-2 flex gap-1 rounded-2xl border border-white/10 bg-white/5 p-1" role="group" aria-label="Profile sections">
        {SECTION_LABELS.map((label, i) => (
          <button
            key={label}
            type="button"
            onClick={() => goSection(i)}
            aria-current={activeSection === i ? 'true' : undefined}
            className={`flex min-h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 text-[11px] font-semibold transition-colors sm:text-xs ${
              activeSection === i
                ? 'bg-[#E09818] text-[#0B1F3A]'
                : 'text-white/65 hover:bg-white/5 hover:text-white'
            }`}
          >
            {SECTION_ICONS[i]}
            <span className="max-w-full truncate">{label}</span>
          </button>
        ))}
      </div>
      <p className="-mt-2 text-sm text-white/65">{SECTION_HINTS[activeSection]}</p>

      {/* ── SECTION 0: Business ────────────────── */}
      {activeSection === 0 && (
        <motion.div key="business" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
          <FieldInput
            id={fieldDomId('business_name')}
            label="Business name" required
            value={form.business_name as string || ''}
            onChange={(v) => setField('business_name', v)}
            onBlur={() => persist()}
            placeholder="e.g. Luxe Interiors Lagos"
          />

          <div id={fieldDomId('industry')} className="space-y-1.5">
            <label className="block text-sm font-medium text-white/85">
              What kind of business is it? <span className="ml-1 text-xs text-[#E09818]" aria-hidden="true">*</span>
            </label>
            <IndustrySelector
              value={form.industry as string || ''}
              onChange={(v) => pick('industry', v)}
            />
          </div>

          <div className="grid grid-cols-2 items-end gap-4">
            <div className="space-y-1.5">
              <label htmlFor={fieldDomId('city')} className="block text-sm font-medium text-white/85">
                City <span className="ml-1 text-xs text-[#E09818]" aria-hidden="true">*</span>
              </label>
              <select
                id={fieldDomId('city')}
                value={form.city as string || ''}
                onChange={(e) => pick('city', e.target.value)}
                className={`${INPUT_BASE} min-h-[48px] bg-[#0B1F3A] py-3`}
              >
                <option className="bg-black" value="">Select city</option>
                {NIGERIAN_CITIES.map((c) => <option key={c} className="bg-black" value={c}>{c}</option>)}
              </select>
            </div>
            <FieldInput
              id={fieldDomId('years_in_business')}
              label="Years in business"
              value={form.years_in_business as string || ''}
              onChange={(v) => setField('years_in_business', v.replace(/[^\d]/g, '').slice(0, 3))}
              onBlur={() => persist()}
              type="text"
              inputMode="numeric"
              placeholder="e.g. 3"
            />
          </div>

          <FieldTextarea
            id={fieldDomId('description')}
            label="What does your business do?" required
            value={form.description as string || ''}
            onChange={(v) => setField('description', v)}
            onBlur={() => persist()}
            placeholder="What do you sell? Who do you serve? Write 2 or 3 sentences."
            rows={4}
            maxLength={500}
            helpText="The most important box. We read it before writing anything for you."
          />
          <AISuggestionStrip
            fieldId="description"
            fieldLabel="What does your business do?"
            fieldSemantic="product_service"
            toolId="profile"
            toolName="Business Profile"
            existingInputs={{
              industry:  form.industry  as string || '',
              city:      form.city      as string || '',
            }}
            onSelect={(v) => pick('description', v)}
            visible={(form.description as string || '').length < 30}
          />

          <FieldTextarea
            id={fieldDomId('unique_advantage')}
            label="What makes you different?"
            value={form.unique_advantage as string || ''}
            onChange={(v) => setField('unique_advantage', v)}
            onBlur={() => persist()}
            placeholder="What can you do that others can't? e.g. 'Same-day delivery in Lagos, 400+ happy clients'"
            rows={3}
            maxLength={300}
          />
          <AISuggestionStrip
            fieldId="unique_advantage"
            fieldLabel="What makes you different?"
            fieldSemantic="usp_differentiator"
            toolId="profile"
            toolName="Business Profile"
            existingInputs={{
              description: form.description as string || '',
              industry:    form.industry    as string || '',
              city:        form.city        as string || '',
            }}
            onSelect={(v) => pick('unique_advantage', v)}
            visible={(form.unique_advantage as string || '').length < 25}
          />

          <FieldTextarea
            id={fieldDomId('social_proof')}
            label="Proof that customers trust you"
            value={form.social_proof as string || ''}
            onChange={(v) => setField('social_proof', v)}
            onBlur={() => persist()}
            placeholder="e.g. 'Over 400 homes transformed in Lagos since 2019'"
            rows={2}
            maxLength={200}
            helpText="Numbers or results we can mention. Be specific."
          />
          <AISuggestionStrip
            fieldId="social_proof"
            fieldLabel="Your key achievement or social proof"
            fieldSemantic="social_proof"
            toolId="profile"
            toolName="Business Profile"
            existingInputs={{
              description:     form.description     as string || '',
              industry:        form.industry        as string || '',
              unique_advantage:form.unique_advantage as string || '',
            }}
            onSelect={(v) => pick('social_proof', v)}
            visible={(form.social_proof as string || '').length < 15}
          />

          <FieldTextarea
            id={fieldDomId('target_customer')}
            label="Who do you sell to?"
            value={form.target_customer as string || ''}
            onChange={(v) => setField('target_customer', v)}
            onBlur={() => persist()}
            placeholder="e.g. 'Lagos homeowners aged 30 to 50 who want luxury interiors but are too busy to manage it'"
            rows={2}
            maxLength={300}
          />
          <SuggestionStrip
            suggestions={getFieldSuggestions('target_customer', 'Who are your customers?', profileCtx)}
            label="Customer examples for your industry"
            onSelect={(v) => pick('target_customer', v)}
            visible={(form.target_customer as string || '').length < 25}
          />

          {/* Logo */}
          <div id={fieldDomId('logo_url')} className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label={form.logo_url ? 'Change logo' : 'Upload logo'}
              className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-white/5 transition-colors hover:bg-white/10"
            >
              {form.logo_url
                ? <img src={form.logo_url as string} alt="Your logo" className="h-full w-full object-contain p-1" />
                : logoUploading
                  ? <Loader2 className="h-5 w-5 animate-spin text-white/60" aria-hidden="true" />
                  : <Upload className="h-6 w-6 text-white/60" aria-hidden="true" />}
            </button>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">Your logo</p>
              <p className="mt-0.5 text-sm text-white/60">PNG, JPG or SVG, up to 2MB</p>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={logoUploading}
                className="mt-2 min-h-[44px] rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-semibold text-white/80 transition-colors hover:bg-white/10 disabled:opacity-60"
              >
                {logoUploading ? 'Uploading…' : form.logo_url ? 'Change logo' : 'Upload logo'}
              </button>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
            </div>
          </div>
        </motion.div>
      )}

      {/* ── SECTION 1: Marketing ───────────────── */}
      {activeSection === 1 && (
        <motion.div key="marketing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
          <div id={fieldDomId('marketing_challenges')}>
            <p className="mb-2 text-sm font-medium text-white/85">
              What is hardest about marketing right now? <span className="text-white/60">Pick any that fit.</span>
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {CHALLENGE_OPTIONS.map((c) => {
                const isOn = challenges.includes(c)
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={isOn}
                    onClick={() => pick('marketing_challenges', isOn ? challenges.filter((x) => x !== c) : [...challenges, c])}
                    className={`flex min-h-[52px] items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
                      isOn
                        ? 'border-[#E09818]/60 bg-[#E09818]/10 text-white'
                        : 'border-white/15 text-white/75 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {isOn
                      ? <CheckCircle2 className="h-5 w-5 shrink-0 text-[#E09818]" aria-hidden="true" />
                      : <Circle className="h-5 w-5 shrink-0 text-white/50" aria-hidden="true" />}
                    <span className="min-w-0">{c}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <FieldInput
            id={fieldDomId('price_range')}
            label="Your usual prices"
            value={form.price_range as string || ''}
            onChange={(v) => setField('price_range', v)}
            onBlur={() => persist()}
            placeholder="e.g. '₦50,000 to ₦500,000 per project' or 'From ₦15,000 a month'"
            helpText="So the prices in your ads and messages feel right."
          />
          <SuggestionStrip
            suggestions={getFieldSuggestions('price_range', 'Your typical price range', profileCtx)}
            label="Price examples for your industry"
            onSelect={(v) => pick('price_range', v)}
            visible={(form.price_range as string || '').length < 10}
          />

          <FieldTextarea
            id={fieldDomId('primary_cta')}
            label="What should customers do next?"
            value={form.primary_cta as string || ''}
            onChange={(v) => setField('primary_cta', v)}
            onBlur={() => persist()}
            placeholder="e.g. 'Book a free 30-minute design consultation' or 'Order on WhatsApp for same-day delivery'"
            rows={2}
            maxLength={200}
            helpText="This goes at the end of most of what we write."
          />
          <SuggestionStrip
            suggestions={getFieldSuggestions('call_to_action', 'How do customers take action?', profileCtx)}
            label="Examples for your industry"
            onSelect={(v) => pick('primary_cta', v)}
            visible={(form.primary_cta as string || '').length < 10}
          />
        </motion.div>
      )}

      {/* ── SECTION 2: Brand ───────────────────── */}
      {activeSection === 2 && (
        <motion.div key="brand" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
          <div id={fieldDomId('brand_voice')} className="space-y-2">
            <p className="text-sm font-medium text-white/85">How should your business sound?</p>
            <div className="grid grid-cols-1 gap-2">
              {BRAND_VOICES.map((bv) => {
                const on = form.brand_voice === bv.value
                return (
                  <button
                    key={bv.value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => pick('brand_voice', bv.value)}
                    className={`flex min-h-[56px] items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                      on
                        ? 'border-[#E09818]/60 bg-[#E09818]/10 text-white'
                        : 'border-white/15 text-white/75 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{bv.label}</span>
                      <span className="block text-sm text-white/60">{bv.sub}</span>
                    </span>
                    {on && <CheckCircle2 className="h-5 w-5 shrink-0 text-[#E09818]" aria-hidden="true" />}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={fieldDomId('brand_colour')} className="block text-sm font-medium text-white/85">Your main colour</label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                aria-label="Pick your main colour"
                value={isHexColour(colourText) ? colourText : '#E09818'}
                onChange={(e) => setField('brand_colour', e.target.value.toUpperCase())}
                onBlur={() => persist()}
                className="h-12 w-12 shrink-0 cursor-pointer rounded-xl border border-white/15 bg-transparent p-1"
              />
              <input
                id={fieldDomId('brand_colour')}
                type="text"
                value={colourText}
                onChange={(e) => setField('brand_colour', e.target.value)}
                onBlur={() => persist()}
                placeholder="#E09818"
                maxLength={7}
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                className={`${INPUT_BASE} min-h-[48px] min-w-0 flex-1 py-3`}
              />
            </div>
            {colourText && !isHexColour(colourText) && (
              <p className="text-sm text-amber-300">Use a colour code like #E09818, or tap the colour box.</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor={fieldDomId('language_preference')} className="block text-sm font-medium text-white/85">Language we write in</label>
            <select
              id={fieldDomId('language_preference')}
              value={cleanLanguage(form.language_preference)}
              onChange={(e) => pick('language_preference', e.target.value)}
              className={`${INPUT_BASE} min-h-[48px] bg-[#0B1F3A] py-3`}
            >
              {LANGUAGES.map((l) => <option key={l.value} className="bg-black" value={l.value}>{l.label}</option>)}
            </select>
          </div>
        </motion.div>
      )}

      {/* ── SECTION 3: Online ──────────────────── */}
      {activeSection === 3 && (
        <motion.div key="online" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
          {[
            { key: 'instagram', label: 'Instagram handle',  placeholder: '@yourbusiness',                      mode: 'text' as const },
            { key: 'facebook',  label: 'Facebook page',     placeholder: 'facebook.com/yourbusiness',          mode: 'url'  as const },
            { key: 'tiktok',    label: 'TikTok handle',     placeholder: '@yourtiktok',                        mode: 'text' as const },
            { key: 'linkedin',  label: 'LinkedIn page',     placeholder: 'linkedin.com/company/yourbusiness',  mode: 'url'  as const },
          ].map((f) => (
            <FieldInput
              key={f.key}
              id={fieldDomId(f.key)}
              label={f.label}
              value={form[f.key] as string || ''}
              onChange={(v) => setField(f.key, v)}
              onBlur={() => persist()}
              placeholder={f.placeholder}
              inputMode={f.mode}
              autoCapitalize="none"
            />
          ))}

          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="text-sm text-white/70">
              These show up in the bios and brand pages we write for you. Your WhatsApp number matters more.
            </p>
            <button
              type="button"
              onClick={() => jumpToField('whatsapp')}
              className="mt-2 inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-[#E09818]"
            >
              Add your WhatsApp number <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </motion.div>
      )}

      {/* ── SECTION 4: Contact ─────────────────── */}
      {activeSection === 4 && (
        <motion.div key="contact" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
          <FieldInput
            id={fieldDomId('whatsapp')}
            label="WhatsApp number" required
            value={form.whatsapp as string || ''}
            onChange={(v) => setField('whatsapp', v)}
            onBlur={() => persist()}
            type="tel"
            inputMode="tel"
            placeholder="e.g. 08091234567"
            helpText="Customers use this to message you. We add it to your results."
          />
          <FieldInput
            id={fieldDomId('phone')}
            label="Phone number"
            value={form.phone as string || ''}
            onChange={(v) => setField('phone', v)}
            onBlur={() => persist()}
            type="tel"
            inputMode="tel"
            placeholder="e.g. 08091234567"
          />
          <FieldInput
            id={fieldDomId('email_contact')}
            label="Business email"
            value={form.email_contact as string || ''}
            onChange={(v) => setField('email_contact', v)}
            onBlur={() => persist()}
            type="email"
            inputMode="email"
            autoCapitalize="none"
            placeholder="e.g. hello@yourbusiness.com"
          />
          <FieldInput
            id={fieldDomId('address')}
            label="Business address"
            value={form.address as string || ''}
            onChange={(v) => setField('address', v)}
            onBlur={() => persist()}
            placeholder="e.g. 12 Adeola Hopewell Street, Victoria Island, Lagos"
          />
          <FieldInput
            id={fieldDomId('business_hours')}
            label="Business hours"
            value={form.business_hours as string || ''}
            onChange={(v) => setField('business_hours', v)}
            onBlur={() => persist()}
            placeholder="e.g. Monday to Saturday, 8am to 6pm"
          />
        </motion.div>
      )}

      {/* ── Section navigation ─────────────────── */}
      <div className="flex items-center justify-between gap-3 pt-2">
        {activeSection > 0 ? (
          <button
            type="button"
            onClick={() => { persist(); goSection(activeSection - 1) }}
            className="flex min-h-[48px] items-center gap-1.5 rounded-xl border border-white/15 px-4 text-sm font-semibold text-white/75 transition-colors hover:bg-white/5 hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Back
          </button>
        ) : <span />}
        {activeSection < SECTION_LABELS.length - 1 ? (
          <button
            type="button"
            onClick={() => { persist(); goSection(activeSection + 1) }}
            className="flex min-h-[48px] items-center gap-1.5 rounded-xl bg-[#E09818] px-5 text-sm font-bold text-[#0B1F3A] transition-opacity hover:opacity-90"
          >
            Next: {SECTION_LABELS[activeSection + 1]} <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={async () => { if (await persist()) router.push('/dashboard') }}
            className="flex min-h-[48px] items-center gap-1.5 rounded-xl bg-[#E09818] px-5 text-sm font-bold text-[#0B1F3A] transition-opacity hover:opacity-90"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" /> Done, start creating
          </button>
        )}
      </div>

      </>)}

      {/* Quiet confirmation, visible wherever you are on the page */}
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-none fixed left-1/2 z-40 -translate-x-1/2 rounded-full border px-4 py-2 text-sm font-semibold shadow-lg transition-opacity duration-200 bottom-[calc(76px+env(safe-area-inset-bottom))] md:bottom-6 ${
          saveState === 'idle' ? 'opacity-0' : 'opacity-100'
        } ${saveState === 'saved' ? 'border-emerald-500/40 bg-[#0D2B2A] text-emerald-300' : 'border-white/15 bg-[#0D2040] text-white/80'}`}
      >
        {saveState === 'saved' ? 'Saved ✓' : saveState === 'saving' ? 'Saving…' : ''}
      </div>
    </div>
  )
}
