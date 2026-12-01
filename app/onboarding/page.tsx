'use client'
// /app/(auth)/onboarding/page.tsx
// Redesigned onboarding — collects 100% of business profile data.
// 3 steps + done screen. Suggestions on every field. Mobile-first.
// Data saved to all profile columns so the profile page is pre-filled.

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@/lib/supabase/client'
import { RefreshCw, Check, Sparkles, ChevronRight, ChevronDown } from 'lucide-react'
import { SuggestionStrip, CitySuggestions } from '@/components/tools/SuggestionStrip'
import { AISuggestionStrip, AI_ELIGIBLE_SEMANTICS } from '@/components/tools/AISuggestionStrip'
import { getFieldSuggestions, detectFieldSemantic } from '@/lib/tools/form-suggestions'
import { QUICK_GOALS } from '@/lib/tools/quick-start'
import { getTool } from '@/lib/tools/registry'

// ── Tokens ─────────────────────────────────────────────────────
const N   = '#0B1F3A'
const N2  = '#0D2040'
const GOLD= '#E09818'
const GL  = '#F5B830'
const TEAL= '#12D4B4'
const W   = '#EBF2FC'
const DIM = 'rgba(205,217,236,0.65)'
const MUTED='rgba(205,217,236,0.38)'
const B   = 'rgba(255,255,255,0.08)'
const FAINT='rgba(255,255,255,0.04)'

// ── Static data ─────────────────────────────────────────────────
import { IndustrySelector } from '@/components/ui/IndustrySelector'
import { INDUSTRY_LABEL_MAP } from '@/lib/tools/industries'

const BRAND_VOICES = [
  { value:'professional',      label:'Professional', sub:'Authoritative, clear, credible' },
  { value:'warm_friendly',     label:'Warm & Friendly', sub:'Approachable, caring, relatable' },
  { value:'bold_direct',       label:'Bold & Direct', sub:'Confident, no-nonsense, powerful' },
  { value:'educational',       label:'Educational', sub:'Informative, expert, helpful' },
  { value:'playful_energetic', label:'Playful', sub:'Fun, energetic, youthful' },
  { value:'luxury_premium',    label:'Luxury', sub:'Exclusive, sophisticated, premium' },
  { value:'community_local',   label:'Community', sub:'Local, grounded, people-first' },
]

const CHALLENGES = [
  'Not generating enough leads',
  'Converting enquiries to sales',
  'Standing out from competitors',
  'Social media content not working',
  'Low ad ROI / wasted spend',
  'Building brand trust',
  'Creating consistent content',
  'WhatsApp marketing effectiveness',
  'Customer retention & repeat business',
  'No clear marketing strategy',
]

// ── Text input component ────────────────────────────────────────
function Field({
  label, value, onChange, placeholder, required, hint, type = 'text',
}: {
  label:string; value:string; onChange:(v:string)=>void
  placeholder?:string; required?:boolean; hint?:string; type?:string
}) {
  const [focused, setFocused] = useState(false)
  const inputStyle: React.CSSProperties = {
    width:'100%', padding:'13px 14px', fontSize:14, fontFamily:'inherit',
    background: focused ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.06)',
    border:`1.5px solid ${focused ? TEAL+'55' : B}`,
    borderRadius:11, color:W, outline:'none', transition:'all .18s',
    boxSizing:'border-box',
  }
  return (
    <div style={{ marginBottom:6 }}>
      <label style={{ display:'block', fontSize:11.5, fontWeight:700, color:MUTED, letterSpacing:'0.8px', textTransform:'uppercase', marginBottom:8 }}>
        {label}{required && <span style={{ color:GOLD, marginLeft:3 }}>*</span>}
      </label>
      <input
        type={type} value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={inputStyle}
      />
      {hint && <p style={{ fontSize:11.5, color:MUTED, marginTop:5, fontStyle:'italic' }}>{hint}</p>}
    </div>
  )
}

function TextArea({
  label, value, onChange, placeholder, required, rows = 3,
}: {
  label:string; value:string; onChange:(v:string)=>void
  placeholder?:string; required?:boolean; rows?:number
}) {
  const [focused, setFocused] = useState(false)
  return (
    <div style={{ marginBottom:6 }}>
      <label style={{ display:'block', fontSize:11.5, fontWeight:700, color:MUTED, letterSpacing:'0.8px', textTransform:'uppercase', marginBottom:8 }}>
        {label}{required && <span style={{ color:GOLD, marginLeft:3 }}>*</span>}
      </label>
      <textarea
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          width:'100%', padding:'13px 14px', fontSize:14, fontFamily:'inherit',
          background: focused ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.06)',
          border:`1.5px solid ${focused ? TEAL+'55' : B}`,
          borderRadius:11, color:W, outline:'none', resize:'vertical',
          lineHeight:1.65, transition:'all .18s', boxSizing:'border-box',
        }}
      />
    </div>
  )
}

// ── Step header pill ────────────────────────────────────────────
function StepHeader({ step, total, label, icon }: { step:number; total:number; label:string; icon:string }) {
  return (
    <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:22 }}>
      <span style={{ fontSize:22 }}>{icon}</span>
      <div>
        <p style={{ fontSize:10.5, fontWeight:700, color:TEAL, textTransform:'uppercase', letterSpacing:'1px', margin:0 }}>
          Step {step} of {total}
        </p>
        <h2 style={{ fontFamily:"'Georgia',serif", fontSize:18, fontWeight:900, color:W, margin:0 }}>{label}</h2>
      </div>
    </div>
  )
}

// ── Progress dots ───────────────────────────────────────────────
function ProgressDots({ current, total }: { current:number; total:number }) {
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:8, marginBottom:28 }}>
      {Array.from({ length:total }).map((_,i) => (
        <div key={i} style={{
          width: i===current ? 24 : 8, height:8, borderRadius:4,
          background: i < current ? TEAL : i===current ? GOLD : 'rgba(255,255,255,0.15)',
          transition:'all .3s',
        }}/>
      ))}
    </div>
  )
}

// ── Main component ──────────────────────────────────────────────
interface FormData {
  business_name:        string
  industry:             string
  city:                 string
  years_in_business:    string
  whatsapp:             string
  description:          string
  target_customer:      string
  unique_advantage:     string
  social_proof:         string
  price_range:          string
  call_to_action:       string
  brand_voice:          string
  marketing_challenges: string[]
}

const EMPTY: FormData = {
  business_name:'', industry:'', city:'', years_in_business:'', whatsapp:'',
  description:'', target_customer:'', unique_advantage:'', social_proof:'',
  price_range:'', call_to_action:'', brand_voice:'warm_friendly', marketing_challenges:[],
}

export default function OnboardingPage() {
  const router  = useRouter()
  const supabase = createBrowserClient()

  const [step,    setStep]    = useState(0)   // 0,1,2 = 3 form steps; 3 = done
  const [form,    setForm]    = useState<FormData>(EMPTY)
  const formState = form
  const [saving,  setSaving]  = useState(false)
  const [error,   setError]   = useState('')
  const cardRef = useRef<HTMLDivElement>(null)

  const [partnerNote, setPartnerNote] = useState('')
  const [moreStory, setMoreStory] = useState(false)
  const [result, setResult] = useState<{ skipped: boolean; rewarded: boolean; coins: number }>({ skipped: false, rewarded: false, coins: 0 })

  // Pre-fill business name from signup session storage
  useEffect(() => {
    const biz = sessionStorage.getItem('signup_bizname')
    if (biz) setForm(p => ({ ...p, business_name: biz }))
  }, [])

  // Safety net: if the person arrived through a partner link, make sure they are attached
  // (the normal path does this when the email code is verified; this covers other sign-in routes).
  useEffect(() => {
    let slug = '', code = ''
    try { slug = sessionStorage.getItem('signup_partner') || ''; code = sessionStorage.getItem('signup_invite') || '' } catch { return }
    if (!slug) return
    fetch('/api/partners/claim', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug, code }),
    })
      .then(r => r.json())
      .then(d => {
        if (d?.ok && d.partner_name) {
          setPartnerNote(d.bonus > 0 ? `🎁 ${d.partner_name} added ${d.bonus} bonus coins to your account.` : `You joined through ${d.partner_name}.`)
        }
        if (d?.ok || d?.reason === 'not_found' || d?.reason === 'closed') {
          try { sessionStorage.removeItem('signup_partner'); sessionStorage.removeItem('signup_invite') } catch {}
        }
      })
      .catch(() => {})
  }, [])

  const set = useCallback((k: keyof FormData, v: any) =>
    setForm(p => ({ ...p, [k]: v })), [])

  // Scroll card to top on step change (mobile UX)
  useEffect(() => {
    cardRef.current?.scrollIntoView({ behavior:'smooth', block:'start' })
  }, [step])

  // Profile context for suggestion engine
  const profileCtx = {
    businessName:  form.business_name,
    industry:      form.industry,
    city:          form.city,
    targetCustomer:form.target_customer,
    description:   form.description,
    uniqueAdvantage:form.unique_advantage,
  }

  // Smart suggestion helper — returns 3 chips relevant to the field
  const sug = (fieldId: string, fieldLabel: string) =>
    getFieldSuggestions(fieldId, fieldLabel, profileCtx)

  // ── Validation per step ──────────────────────────────────────
  const stepValid = () => {
    if (step === 0) return form.business_name.trim() && form.industry && form.city.trim()
    if (step === 1) return form.description.trim() && form.target_customer.trim()
    if (step === 2) return form.brand_voice && form.marketing_challenges.length > 0
    return true
  }

  // ── Toggle marketing challenge ───────────────────────────────
  const toggleChallenge = (c: string) =>
    set('marketing_challenges', form.marketing_challenges.includes(c)
      ? form.marketing_challenges.filter(x => x !== c)
      : [...form.marketing_challenges, c])

  // ── Save all data to Supabase profiles table ─────────────────
   const saveAndFinish = async (skipped = false) => {
    setSaving(true); setError('')
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Please sign in again to continue.')
      // Skipped the last steps? Use a friendly default voice so the AI still sounds right.
      const form = { ...formState, brand_voice: formState.brand_voice || 'warm_friendly' }

      const { error: e } = await supabase.from('profiles').update({
        business_name: form.business_name.trim(),
        industry: form.industry,
        city: form.city.trim(),
        years_in_business: form.years_in_business ? parseInt(form.years_in_business) : null,
        whatsapp: form.whatsapp.trim(),
        description: form.description.trim(),
        target_customer: form.target_customer.trim(),
        unique_advantage: form.unique_advantage.trim(),
        social_proof: form.social_proof.trim(),
        price_range: form.price_range.trim(),
        primary_cta: form.call_to_action.trim(),
        brand_voice: form.brand_voice,
        marketing_challenges: form.marketing_challenges,
        primary_goal: null,    // captured via challenges
        primary_challenge: form.marketing_challenges[0] || null,
        target_customers: form.target_customer.trim(),
        onboarding_complete: true,
        updated_at: new Date().toISOString(),
      }).eq('id', user.id)

      if (e) throw new Error(e.message)
      const res = await fetch('/api/onboarding/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, skipped, referral_code: (() => { try { return sessionStorage.getItem('signup_ref') || undefined } catch { return undefined } })() }),
      })
      const payload = await res.json().catch(() => ({} as any))
      if (!res.ok) throw new Error(payload?.error || 'Save failed')
      setResult({ skipped, rewarded: payload?.rewarded === true, coins: Number(payload?.coins) || 0 })
      setSaving(false)
      setStep(3)
    } catch (err: any) {

      setError(err.message || 'Save failed. Please try again.')
      setSaving(false)
    }
  }

  const next = () => {
    if (step === 2) saveAndFinish(false)
    else setStep(s => s + 1)
  }
  const back = () => setStep(s => s - 1)

  // ─────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────
  return (
    <div style={{
      minHeight:'100dvh', background:'#080F1F',
      display:'flex', flexDirection:'column', alignItems:'center',
      padding:'24px 16px 48px',
    }}>
      <style>{`
        @keyframes spin { to { transform:rotate(360deg) } }
        @keyframes fadeUp { from { opacity:0;transform:translateY(12px) } to { opacity:1;transform:translateY(0) } }
        @keyframes checkPop { 0%{transform:scale(0)} 60%{transform:scale(1.2)} 100%{transform:scale(1)} }
        @media(max-width:480px){ .onb-inner{ padding:20px 16px !important } }
      `}</style>

      {/* Logo */}
      <div style={{ textAlign:'center', marginBottom:28 }}>
        <span style={{ fontFamily:"'Georgia',serif", fontSize:22, fontWeight:900, color:W, letterSpacing:2 }}>CEREBRE</span>
        <span style={{ fontFamily:"'Georgia',serif", fontSize:22, fontWeight:900, color:GL, letterSpacing:2 }}> PLUS</span>
      </div>

      {partnerNote && step < 3 && (
        <div role="status" style={{ width:'100%', maxWidth:520, marginBottom:16, padding:'12px 16px', borderRadius:12, background:`${TEAL}14`, border:`1px solid ${TEAL}40`, color:W, fontSize:14, textAlign:'center' }}>
          {partnerNote}
        </div>
      )}

      {/* Progress dots (only on form steps) */}
      {step < 3 && <ProgressDots current={step} total={3}/>}

      {/* Main card */}
      <div
        ref={cardRef}
        className="onb-inner"
        style={{
          width:'100%', maxWidth:520, background:N,
          border:`1px solid ${B}`, borderRadius:20,
          padding:'28px 26px',
          animation:'fadeUp .4s ease',
        }}
      >

        {/* ── DONE SCREEN: pick the first thing to make, one tap ─────── */}
        {step === 3 && (
          <div style={{ textAlign:'center' }}>
            <div style={{
              width:56, height:56, borderRadius:'50%',
              background:'rgba(34,197,94,0.15)', border:'2px solid rgba(34,197,94,0.4)',
              display:'flex', alignItems:'center', justifyContent:'center',
              margin:'0 auto 14px',
              animation:'checkPop .5s cubic-bezier(.17,.67,.83,.67)',
            }}>
              <Check size={26} style={{ color:'#22C55E' }}/>
            </div>
            <h2 style={{ fontFamily:"'Georgia',serif", fontSize:22, fontWeight:900, color:W, margin:'0 0 8px' }}>
              You're all set{form.business_name ? `, ${form.business_name}` : ''}!
            </h2>
            {result.rewarded && result.coins > 0 ? (
              <p style={{ fontSize:14, color:TEAL, fontWeight:700, margin:'0 0 6px' }}>🎁 {result.coins} bonus coins are in your account</p>
            ) : result.skipped ? (
              <p style={{ fontSize:13.5, color:MUTED, lineHeight:1.6, margin:'0 0 6px' }}>You can finish your profile any time. The more we know, the less you type.</p>
            ) : null}
            <p style={{ fontSize:15, color:W, fontWeight:700, margin:'14px 0 12px' }}>What do you want to make first?</p>

            <div style={{ display:'grid', gap:8, textAlign:'left' }}>
              {QUICK_GOALS.map(g => {
                const cost = getTool(g.toolId)?.coinCost
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => router.push(`/tools/${g.toolId}`)}
                    style={{
                      display:'flex', alignItems:'center', gap:12, minHeight:60, width:'100%',
                      padding:'10px 14px', borderRadius:14, fontFamily:'inherit', cursor:'pointer',
                      background:FAINT, border:`1.5px solid ${B}`, color:W, textAlign:'left',
                    }}
                  >
                    <span style={{ fontSize:24, flexShrink:0 }}>{g.icon}</span>
                    <span style={{ flex:1, minWidth:0 }}>
                      <span style={{ display:'block', fontSize:15, fontWeight:800, lineHeight:1.25 }}>{g.title}</span>
                      <span style={{ display:'block', fontSize:12.5, color:MUTED, marginTop:2, lineHeight:1.4 }}>
                        {g.sub}{cost !== undefined && <span style={{ color:GL, fontWeight:700 }}> · {cost} coins</span>}
                      </span>
                    </span>
                    <ChevronRight size={18} style={{ color:MUTED, flexShrink:0 }}/>
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              onClick={() => router.push('/dashboard')}
              style={{ background:'none', border:'none', cursor:'pointer', fontSize:14, color:MUTED, fontFamily:'inherit', padding:'14px 10px 4px', minHeight:44 }}
            >
              Take me to my dashboard instead
            </button>
          </div>
        )}

        {/* ── STEP 0: Your Business ───────────────────────────── */}
        {step === 0 && (
          <>
            <StepHeader step={1} total={3} icon="🏢" label="Your Business"/>

            <Field
              label="Business name" required
              value={form.business_name}
              onChange={v => set('business_name', v)}
              placeholder="e.g. Amara's Fashion House"
            />
            <SuggestionStrip
              suggestions={sug('businessNameHints', 'Business name examples')}
              label={form.industry ? `Names for ${INDUSTRY_LABEL_MAP[form.industry] || form.industry} businesses` : 'Example business names'}
              onSelect={v => set('business_name', v)}
              visible={form.business_name.length < 4 && !!form.industry}
            />

            <div style={{ height:14 }}/>

            <div style={{ marginBottom:6 }}>
              <label style={{ display:'block', fontSize:11.5, fontWeight:700, color:MUTED, letterSpacing:'0.8px', textTransform:'uppercase', marginBottom:8 }}>
                Industry <span style={{ color:GOLD }}>*</span>
              </label>
              <IndustrySelector
                value={form.industry}
                onChange={v => set('industry', v)}
              />
            </div>

            <div style={{ height:14 }}/>

            <Field
              label="City / Location" required
              value={form.city}
              onChange={v => set('city', v)}
              placeholder="e.g. Lagos"
            />
            <CitySuggestions
              currentValue={form.city}
              onSelect={v => set('city', v)}
              visible={form.city.length < 3}
            />

            <div style={{ height:14 }}/>

            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(160px, 1fr))', gap:12 }}>
              <Field
                label="Years in business"
                value={form.years_in_business}
                onChange={v => set('years_in_business', v)}
                placeholder="e.g. 3"
                type="number"
                hint="Optional"
              />
              <Field
                label="WhatsApp number"
                value={form.whatsapp}
                onChange={v => set('whatsapp', v)}
                placeholder="e.g. 08091234567"
                hint="Optional, but it goes into your messages so customers can reach you"
              />
            </div>
          </>
        )}

        {/* ── STEP 1: Your Brand Story ─────────────────────────── */}
        {step === 1 && (
          <>
            <StepHeader step={2} total={3} icon="✍" label={`Tell us about ${form.business_name || 'your business'}`}/>

            <p style={{ fontSize:13, color:MUTED, marginBottom:20, lineHeight:1.6, fontStyle:'italic' }}>
              The more we know, the better your posts and messages sound. Tap a suggestion to fill a box in one tap.
            </p>

            {/* Description */}
            <TextArea
              label="What does your business do?" required rows={3}
              value={form.description}
              onChange={v => set('description', v)}
              placeholder="Describe what you do, who you serve, and what makes your service stand out. 2–3 sentences is perfect."
            />
            {/* AI-powered: uses business name + industry already filled in step 1 */}
            <AISuggestionStrip
              fieldId="description"
              fieldLabel="What does your business do?"
              fieldSemantic="product_service"
              toolId="onboarding"
              toolName="Cerebre Plus Onboarding"
              existingInputs={{
                business_name: form.business_name,
                industry:      form.industry,
                city:          form.city,
              }}
              onSelect={v => set('description', v)}
              visible={form.description.length < 30}
            />

            <div style={{ height:16 }}/>

            {/* Target customer */}
            <TextArea
              label="Who are your customers?" required rows={2}
              value={form.target_customer}
              onChange={v => set('target_customer', v)}
              placeholder="Describe your ideal customer — age, location, what they need, what they value."
            />
            <SuggestionStrip
              suggestions={sug('target_customer', 'Who are your customers?')}
              label="Customer profiles for your industry"
              onSelect={v => set('target_customer', v)}
              visible={form.target_customer.length < 25}
            />

            <div style={{ height:16 }}/>

            {/* Unique advantage */}
            <TextArea
              label="What makes you different?" rows={2}
              value={form.unique_advantage}
              onChange={v => set('unique_advantage', v)}
              placeholder="Your competitive edge — what can you do that others can't? Speed, price, quality, expertise?"
            />
            <AISuggestionStrip
              fieldId="unique_advantage"
              fieldLabel="What makes you different?"
              fieldSemantic="usp_differentiator"
              toolId="onboarding"
              toolName="Cerebre Plus Onboarding"
              existingInputs={{
                business_name: form.business_name,
                industry:      form.industry,
                city:          form.city,
                description:   form.description,
                target_customer: form.target_customer,
              }}
              onSelect={v => set('unique_advantage', v)}
              visible={form.unique_advantage.length < 25}
            />

            <div style={{ height:16 }}/>

            {/* The rest is optional, so it waits behind one tap */}
            <div style={{ height:16 }}/>
            <button
              type="button"
              onClick={() => setMoreStory(v => !v)}
              aria-expanded={moreStory}
              style={{
                display:'flex', alignItems:'center', gap:8, width:'100%', minHeight:48, padding:'10px 14px',
                borderRadius:12, fontFamily:'inherit', fontSize:13.5, cursor:'pointer',
                background:'transparent', border:`1.5px dashed ${B}`, color:DIM, textAlign:'left',
              }}
            >
              <Sparkles size={14} style={{ color:GOLD, flexShrink:0 }}/>
              <span style={{ flex:1 }}>Add proof, prices and how people reach you</span>
              <span style={{ color:GOLD, fontSize:12, flexShrink:0 }}>optional</span>
              <ChevronDown size={16} style={{ flexShrink:0, transform: moreStory ? 'rotate(180deg)' : 'none', transition:'transform .2s' }}/>
            </button>

            {moreStory && (
              <div style={{ marginTop:16 }}>
            <Field
              label="Your key achievement or social proof"
              value={form.social_proof}
              onChange={v => set('social_proof', v)}
              placeholder="e.g. '500+ clients served since 2021' or '4.9/5 rating from 300 reviews'"
              hint="Optional — used in copy and ad tools for maximum credibility"
            />
            <AISuggestionStrip
              fieldId="social_proof"
              fieldLabel="Your key achievement or social proof"
              fieldSemantic="social_proof"
              toolId="onboarding"
              toolName="Cerebre Plus Onboarding"
              existingInputs={{
                business_name:   form.business_name,
                industry:        form.industry,
                description:     form.description,
                unique_advantage: form.unique_advantage,
              }}
              onSelect={v => set('social_proof', v)}
              visible={form.social_proof.length < 15}
            />

            <div style={{ height:16 }}/>

            {/* Price range */}
            <Field
              label="Your typical price range"
              value={form.price_range}
              onChange={v => set('price_range', v)}
              placeholder="e.g. 'Services from ₦15,000 · Premium from ₦80,000'"
              hint="Optional — prevents ad tools from attracting the wrong audience"
            />
            <SuggestionStrip
              suggestions={sug('price_range', 'Your typical price range')}
              label="Pricing examples for your industry"
              onSelect={v => set('price_range', v)}
              visible={form.price_range.length < 10}
            />

            <div style={{ height:16 }}/>

            {/* Call to action */}
            <Field
              label="How do customers take action?"
              value={form.call_to_action}
              onChange={v => set('call_to_action', v)}
              placeholder="e.g. 'Send us a WhatsApp message' or 'Book a free consultation'"
              hint="Optional — used as the CTA in every ad, post, and email"
            />
            <SuggestionStrip
              suggestions={sug('call_to_action', 'How do customers take action?')}
              label="CTAs that work for your industry"
              onSelect={v => set('call_to_action', v)}
              visible={form.call_to_action.length < 10}
            />
              </div>
            )}
          </>
        )}

        {/* ── STEP 2: Voice & Challenges ───────────────────────── */}
        {step === 2 && (
          <>
            <StepHeader step={3} total={3} icon="🎯" label="Your voice and goals"/>

            {/* Brand voice */}
            <label style={{ display:'block', fontSize:11.5, fontWeight:700, color:MUTED, letterSpacing:'0.8px', textTransform:'uppercase', marginBottom:12 }}>
              How does your brand speak? <span style={{ color:GOLD }}>*</span>
            </label>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:22 }}>
              {BRAND_VOICES.map(v => {
                const selected = form.brand_voice === v.value
                return (
                  <button
                    key={v.value}
                    type="button"
                    onClick={() => set('brand_voice', v.value)}
                    style={{
                      padding:'12px 14px', borderRadius:12, fontFamily:'inherit',
                      textAlign:'left', cursor:'pointer', transition:'all .15s',
                      background: selected ? `${TEAL}15` : FAINT,
                      border:`1.5px solid ${selected ? TEAL+'50' : B}`,
                    }}
                  >
                    <p style={{ fontSize:13, fontWeight:700, color:selected?TEAL:DIM, margin:'0 0 3px' }}>
                      {selected && '✓ '}{v.label}
                    </p>
                    <p style={{ fontSize:11, color:MUTED, margin:0 }}>{v.sub}</p>
                  </button>
                )
              })}
            </div>

            {/* Marketing challenges */}
            <label style={{ display:'block', fontSize:11.5, fontWeight:700, color:MUTED, letterSpacing:'0.8px', textTransform:'uppercase', marginBottom:6 }}>
              Biggest marketing challenges <span style={{ color:GOLD }}>*</span>
            </label>
            <p style={{ fontSize:12, color:MUTED, marginBottom:12, fontStyle:'italic' }}>
              Select all that apply — these help us prioritise the right tools for you.
            </p>
            <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
              {CHALLENGES.map(c => {
                const sel = form.marketing_challenges.includes(c)
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggleChallenge(c)}
                    style={{
                      padding:'11px 16px', borderRadius:22, fontFamily:'inherit',
                      fontSize:13.5, minHeight:44, fontWeight:sel?700:500, cursor:'pointer', transition:'all .15s',
                      background: sel ? `${GOLD}18` : FAINT,
                      border:`1.5px solid ${sel ? GOLD+'50' : B}`,
                      color: sel ? GL : MUTED,
                    }}
                  >
                    {sel && '✓ '}{c}
                  </button>
                )
              })}
            </div>
            {form.marketing_challenges.length > 0 && (
              <p style={{ fontSize:11.5, color:TEAL, marginTop:10 }}>
                ✦ {form.marketing_challenges.length} challenge{form.marketing_challenges.length!==1?'s':''} selected
              </p>
            )}
          </>
        )}

        {/* ── Error ───────────────────────────────────────────── */}
        {error && step < 3 && (
          <div style={{ padding:'10px 14px', background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.25)', borderRadius:10, marginTop:14, fontSize:13, color:'#FCA5A5' }}>
            {error}
          </div>
        )}

        {/* ── Navigation ──────────────────────────────────────── */}
        {step < 3 && (
          <div style={{ marginTop:24, display:'flex', flexDirection:'column', gap:10 }}>
            <button
              onClick={next}
              disabled={!stepValid() || saving}
              style={{
                width:'100%', padding:'14px', borderRadius:12, fontFamily:'inherit',
                fontWeight:800, fontSize:15, cursor:!stepValid()||saving?'not-allowed':'pointer',
                background: !stepValid()||saving ? FAINT : `linear-gradient(135deg,${GOLD},${GL})`,
                border:`1px solid ${!stepValid()||saving ? B : GOLD+'50'}`,
                color: !stepValid()||saving ? MUTED : '#071528',
                display:'flex', alignItems:'center', justifyContent:'center', gap:8,
                transition:'all .2s',
              }}
            >
              {saving
                ? <><RefreshCw size={14} style={{ animation:'spin 1s linear infinite' }}/>Saving…</>
                : step === 2
                  ? <><Check size={14}/>Done, take me in →</>
                  : <>Continue <ChevronRight size={14}/></>
              }
            </button>

            {step > 0 && (
              <button
                onClick={back}
                disabled={saving}
                style={{ background:'none', border:'none', cursor:'pointer', fontSize:14, color:MUTED, fontFamily:'inherit', padding:'10px', minHeight:44 }}
              >
                ← Back
              </button>
            )}

            {step > 0 && (
              <button
                onClick={() => saveAndFinish(true)}
                disabled={saving}
                style={{ background:'none', border:'none', cursor:'pointer', fontSize:14, color:TEAL, fontFamily:'inherit', padding:'10px', minHeight:44, fontWeight:700 }}
              >
                Skip for now, I'll finish this later
              </button>
            )}

            {step === 0 && (
              <p style={{ textAlign:'center', fontSize:13, color:TEAL, margin:0, lineHeight:1.5 }}>
                🎁 Finish all 3 steps and get 70 bonus coins<br/>
                <span style={{ color:MUTED, fontSize:12 }}>About 2 minutes · You can change anything later</span>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
