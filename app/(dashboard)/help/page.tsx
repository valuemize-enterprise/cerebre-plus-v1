'use client'
// /app/(dashboard)/help/page.tsx

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { SUPPORT_WA, SUPPORT_EMAIL, supportHref } from '@/lib/support'
import { REFERRAL_REWARD_COINS } from '@/lib/referral-constants'
import {
  MessageCircle, ChevronDown, BookOpen, Zap, Coins,
  Sparkles, Play, Copy, Check, Search,
  HelpCircle, Users, Shield, ArrowRight, Star,
} from 'lucide-react'

const NAVY = '#0B1F3A'
// const GOLD = '#E09818'

const QUICK_START_STEPS = [
  {
    number: '01', icon: '👤', colour: '#E09818',
    title: 'Tell us about your business',
    desc: 'Add your business name, city, WhatsApp number and what makes you different. It takes about two minutes, and it is what lets every caption and message sound like you. Finishing it also earns you bonus coins.',
    action: 'Open my profile', href: '/profile',
  },
  {
    number: '02', icon: '🔮', colour: '#8B5CF6',
    title: 'Pick a tool and run it',
    desc: 'Choose what you need: a caption, a WhatsApp message, a promo, a full plan. Answer a few quick questions and tap Generate. You will see the coin cost before you run anything.',
    action: 'Browse tools', href: '/tools',
  },
  {
    number: '03', icon: '📋', colour: '#10B881',
    title: 'Copy it and post it',
    desc: 'Your result shows up in seconds. Copy it to Instagram or your ads manager, or send it straight to WhatsApp. Everything you make is saved in History, so you can come back to it.',
    action: 'See my history', href: '/history',
  },
  {
    number: '04', icon: '💡', colour: '#3B82F6',
    title: 'Check your daily ideas',
    desc: 'Every morning you get fresh content ideas for your business and the day. Each one tells you which tool to use, so you never start from a blank page.',
    action: "See today's ideas", href: '/ideas',
  },
]

const FAQS = [
  {
    category: 'Getting Started', icon: <Play className="h-3.5 w-3.5" />,
    questions: [
      {
        q: 'How do I get better results from the tools?',
        a: 'Fill in your business profile properly. Add your business description, what makes you different, who your customers are and your WhatsApp number. With that, the results use your city, your niche and your real contact details instead of generic placeholders. Adding a little detail in each tool form helps too.',
      },
      {
        q: 'What is a coin, and what do I get for free?',
        a: 'Coins are what you spend to run a tool. You start with 70 free coins when you sign up, get 70 more when you finish setting up your business, and 20 more when you add Cerebre Plus to your phone or desktop. Most tools cost between 15 and 30 coins, and the cost is shown on each tool before you run it.',
      },
      {
        q: 'Do my coins expire?',
        a: 'No. Coins never expire and there is no monthly fee. Use them this week or next month, they will still be there.',
      },
      {
        q: 'What if I am not happy with a result?',
        a: 'If a generation fails or times out, no coins are taken. If it finishes but is not quite right, run it again with more detail in the form. A little extra context almost always gives a much better result.',
      },
    ],
  },
  {
    category: 'Tools & Results', icon: <Zap className="h-3.5 w-3.5" />,
    questions: [
      {
        q: 'My result says "example business" instead of my business name.',
        a: 'Your business profile is not filled in yet. Open Profile, add your business name, city and WhatsApp number, and save. Then run the tool again and it will use your real details.',
      },
      {
        q: 'Can I get results in Pidgin or Yoruba?',
        a: 'Yes. Open Profile and change your language preference, and your results will follow it. You can also say the language you want in the tool form for a one-off change.',
      },
      {
        q: 'What does the Repurpose button do?',
        a: 'It turns something you already made into a new format. For example, an Instagram caption becomes a LinkedIn post, or a WhatsApp broadcast becomes an email. It costs 8 coins, and you will find it on your results in History.',
      },
      {
        q: 'How do I share a result with someone?',
        a: 'Tap Share on any result to get a link that anyone can open without an account. The link works for 30 days. You can also send a result straight to WhatsApp.',
      },
    ],
  },
  {
    category: 'Buying Coins', icon: <Coins className="h-3.5 w-3.5" />,
    questions: [
      {
        q: 'How do I buy more coins?',
        a: 'Open Billing and choose a pack, or type in exactly how many coins you want. Coins cost ₦500 each, and bigger packs cost less per coin: 50 coins for ₦20,000, 100 for ₦35,000, 200 for ₦65,000 and 500 for ₦150,000. You pay securely with Paystack (card, bank transfer or USSD), and the coins are added as soon as the payment clears.',
      },
      {
        q: 'Is there a monthly subscription?',
        a: 'No. You only pay when you decide to buy coins. Nothing renews and nothing is charged automatically.',
      },
      {
        q: 'I paid but my coins have not arrived.',
        a: 'Most payments clear in under a minute, even if you closed the page. If you still see a "confirming your payment" message on the Billing page, tap Check again. If your coins are not there after 10 minutes, message us with your payment reference or a screenshot of your receipt and we will sort it out the same day.',
      },
      {
        q: 'Can I get a refund?',
        a: 'Yes. If a top-up did not work out for you, message us within 30 days and we will refund the coins you have not used. There are no forms to fill in.',
      },
    ],
  },
  {
    category: 'Your Account', icon: <Users className="h-3.5 w-3.5" />,
    questions: [
      {
        q: 'How do I change my email address?',
        a: 'Email changes go through support. Message us your current and new email and we will update it and send a verification to the new address. We usually sort this out within a day.',
      },
      {
        q: 'I forgot my password.',
        a: 'On the login page, tap "Forgot password" and enter your email. We will send a reset link that works for one hour. If you do not see it, check your spam folder.',
      },
      {
        q: 'How do I earn coins from referrals?',
        a: `Open Referral and copy your link. When a friend signs up with it and finishes setting up their business, you get ${REFERRAL_REWARD_COINS} coins, and they start with their own free coins too.`,
      },
    ],
  },
]

const CEREBRE_LAWS = [
  { number: 1,  name: 'The Awoof Law',               emoji: '💰', summary: 'Put the comparison next to your price: what an agency would charge for the same work, and what you charge. The comparison does the selling.' },
  { number: 2,  name: 'The List Law',                emoji: '📋', summary: 'Build the relationship before the sale. Collect WhatsApp numbers first. The list is the business.' },
  { number: 3,  name: 'The Trust Law',               emoji: '🛡️', summary: '"Served 40 clients in Lagos" works better than "many clients". Real, specific numbers calm people\'s fear of being the one who got it wrong.' },
  { number: 4,  name: 'The Fear Law',                emoji: '⚠️', summary: 'Show what it costs to do nothing. People move faster to avoid a loss than to chase a gain.' },
  { number: 5,  name: 'The Giant Promise Law',       emoji: '🚀', summary: 'Be bold and specific, and only promise what you can deliver. "A 90-day plan in one sitting" beats "we offer strategy services".' },
  { number: 6,  name: 'The Story Law',               emoji: '📖', summary: 'Lead with a Nigerian business owner story. The offer only appears after emotional investment.' },
  { number: 7,  name: 'The Sales Letter Formula',   emoji: '📝', summary: 'Hook → Story → Trust → Offer → Urgency → Close → P.S. In that exact order. Every time.' },
  { number: 8,  name: 'The Customer Behaviour Law', emoji: '⚡', summary: 'Use "I" not "we". Put the WhatsApp number IN the message. One tap, zero thinking required.' },
  { number: 9,  name: 'The Community Validation Law',emoji: '👥', summary: '"Used by shops in Lagos, Abuja and Port Harcourt" beats "used by many shops". Name the real places your customers are in.' },
  { number: 10, name: 'The Urgency Law',             emoji: '⏰', summary: 'Real deadline or real limit. "Offer closes this Friday midnight." No fake countdowns.' },
]

function FAQItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border-b border-white/5 last:border-0">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-start justify-between gap-4 py-4 text-left"
      >
        <span className="text-sm font-medium text-white leading-snug">{q}</span>
        <motion.div animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }} className="shrink-0 mt-0.5">
          <ChevronDown className="h-4 w-4 text-white/50" />
        </motion.div>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <p className="pb-4 text-sm text-white/55 leading-relaxed">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function HelpPage() {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<'start' | 'faq' | 'laws' | 'contact'>('start')
  const [search,    setSearch]    = useState('')
  const [copied,    setCopied]    = useState(false)

  const copyWA = async () => {
    try { await navigator.clipboard?.writeText(`+${SUPPORT_WA}`) } catch {}
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const filteredFAQs = FAQS.map((cat) => ({
    ...cat,
    questions: cat.questions.filter(
      (item) =>
        !search ||
        item.q.toLowerCase().includes(search.toLowerCase()) ||
        item.a.toLowerCase().includes(search.toLowerCase()),
    ),
  })).filter((cat) => cat.questions.length > 0)

  const tabs = [
    { id: 'start',   label: 'Quick Start', icon: <Play className="h-3.5 w-3.5" /> },
    { id: 'faq',     label: 'FAQs',        icon: <HelpCircle className="h-3.5 w-3.5" /> },
    { id: 'laws',    label: 'The 10 Laws', icon: <BookOpen className="h-3.5 w-3.5" /> },
    { id: 'contact', label: 'Contact Us',  icon: <MessageCircle className="h-3.5 w-3.5" /> },
  ] as const

  return (
    <div className="min-h-screen pb-24 md:pb-10" style={{ background: NAVY }}>
      <div className="mx-auto max-w-2xl px-4 py-6 space-y-5">

        {/* Header */}
        <div>
          <div className="flex items-center gap-2 mb-1">
            <HelpCircle className="h-5 w-5 text-[#E09818]" />
            <h1 className="text-2xl font-black text-white">Help & Support</h1>
          </div>
          <p className="text-sm text-white/40">Everything you need to get the most out of Cerebre Plus.</p>
        </div>

        {/* Tab bar */}
        <div className="flex gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition-all ${
                activeTab === tab.id ? 'bg-[#E09818] text-[#0B1F3A]' : 'text-white/40 hover:text-white/70'
              }`}
            >
              {tab.icon}
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>

        {/* ── Quick Start ──────────────────────────── */}
        {activeTab === 'start' && (
          <motion.div key="start" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <div className="rounded-2xl border border-[#E09818]/20 bg-[#E09818]/5 p-5">
              <div className="flex items-center gap-2 mb-1">
                <Sparkles className="h-4 w-4 text-[#E09818]" />
                <p className="text-sm font-bold text-white">New here? Start with these four steps</p>
              </div>
              <p className="text-sm text-white/55">
                Four short steps, and you will have your first piece of marketing ready to post in about ten minutes.
              </p>
            </div>

            <div className="space-y-3">
              {QUICK_START_STEPS.map((step, i) => (
                <motion.div
                  key={step.number}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.08 }}
                  className="rounded-2xl border border-white/10 bg-white/5 p-5"
                >
                  <div className="flex items-start gap-4">
                    <div className="relative shrink-0">
                      <div
                        className="flex h-12 w-12 items-center justify-center rounded-xl text-2xl"
                        style={{ background: `${step.colour}15`, border: `1px solid ${step.colour}30` }}
                      >
                        {step.icon}
                      </div>
                      <div
                        className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black text-[#0B1F3A]"
                        style={{ background: step.colour }}
                      >
                        {i + 1}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-white mb-1">{step.title}</p>
                      <p className="text-xs text-white/50 leading-relaxed">{step.desc}</p>
                      <button
                        onClick={() => router.push(step.href)}
                        className="mt-3 flex items-center gap-1.5 text-xs font-bold hover:opacity-80 transition-opacity"
                        style={{ color: step.colour }}
                      >
                        {step.action} <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-5 text-center">
              <p className="text-sm font-bold text-white">Ready to try one?</p>
              <p className="mt-1 text-xs text-white/50">Pick any tool. You will see the coin cost before you run it.</p>
              <button
                onClick={() => router.push('/tools')}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#E09818] px-4 py-2 text-xs font-bold text-[#0B1F3A] hover:opacity-90"
              >
                Browse tools <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </motion.div>
        )}

        {/* ── FAQs ────────────────────────────────── */}
        {activeTab === 'faq' && (
          <motion.div key="faq" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/50 pointer-events-none" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search questions…"
                className="w-full rounded-xl border border-white/10 bg-white/5 py-3 pl-10 pr-4 text-sm text-white placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-[#E09818]/40"
              />
            </div>

            {filteredFAQs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/10 py-12 text-center">
                <p className="text-sm text-white/40">No results for "{search}"</p>
                <button onClick={() => setSearch('')} className="mt-2 text-xs text-[#E09818]">Clear search</button>
              </div>
            ) : (
              filteredFAQs.map((cat) => (
                <div key={cat.category} className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
                  <div className="flex items-center gap-2 border-b border-white/5 px-5 py-3">
                    <span className="text-white/50">{cat.icon}</span>
                    <span className="text-xs font-bold text-white/50 uppercase tracking-wider">{cat.category}</span>
                  </div>
                  <div className="px-5">
                    {cat.questions.map((item) => (
                      <FAQItem key={item.q} q={item.q} a={item.a} />
                    ))}
                  </div>
                </div>
              ))
            )}

            <div className="rounded-2xl border border-[#25D366]/20 bg-[#25D366]/5 p-5 text-center">
              <MessageCircle className="mx-auto mb-2 h-6 w-6 text-[#25D366]" />
              <p className="text-sm font-bold text-white">Still have a question?</p>
              <p className="mt-1 text-xs text-white/50">A real person will get back to you. {SUPPORT_WA ? 'WhatsApp is fastest.' : 'Send us an email and we will reply.'}</p>
              <a
                href={supportHref('Hi, I need help with Cerebre Plus')}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#25D366]/15 border border-[#25D366]/30 px-5 py-2.5 text-sm font-bold text-[#25D366] hover:bg-[#25D366]/25"
              >
                <MessageCircle className="h-4 w-4" /> {SUPPORT_WA ? 'Chat on WhatsApp' : 'Email us'}
              </a>
            </div>
          </motion.div>
        )}

        {/* ── The 10 Laws ─────────────────────────── */}
        {activeTab === 'laws' && (
          <motion.div key="laws" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <div className="rounded-2xl border border-white/5 bg-white/3 p-5">
              <div className="flex items-start gap-3">
                <BookOpen className="h-5 w-5 text-[#E09818] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-white">Why these laws are in every output</p>
                  <p className="mt-1 text-xs text-white/50 leading-relaxed">
                    Every output Cerebre Plus generates is built on these 10 principles of Nigerian market psychology.
                    Understanding them helps you write better briefs and recognise why your outputs are structured the way they are.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {CEREBRE_LAWS.map((law, i) => (
                <motion.div
                  key={law.number}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className="flex items-start gap-4 rounded-xl border border-white/10 bg-white/5 p-4"
                >
                  <div className="shrink-0 flex flex-col items-center gap-1">
                    <span className="text-2xl">{law.emoji}</span>
                    <span className="text-[10px] font-black text-white/50">{String(law.number).padStart(2, '0')}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white">{law.name}</p>
                    <p className="mt-0.5 text-xs text-white/50 leading-relaxed">{law.summary}</p>
                  </div>
                </motion.div>
              ))}
            </div>

            <div className="rounded-2xl border border-[#E09818]/20 bg-[#E09818]/5 p-5 text-center">
              <Star className="mx-auto mb-2 h-6 w-6 text-[#E09818]" />
              <p className="text-sm font-bold text-white">See the laws applied with real Nigerian examples</p>
              <p className="mt-1 text-xs text-white/40">The Insights page breaks down each law with examples and the best tool to apply it.</p>
              <button
                onClick={() => router.push('/insights')}
                className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#E09818] px-5 py-2.5 text-sm font-bold text-[#0B1F3A] hover:opacity-90"
              >
                <Sparkles className="h-4 w-4" /> Go to Insights
              </button>
            </div>
          </motion.div>
        )}

        {/* ── Contact Us ──────────────────────────── */}
        {activeTab === 'contact' && (
          <motion.div key="contact" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">

            {/* WhatsApp — primary (only when a number is configured) */}
            {SUPPORT_WA && (
            <div className="rounded-2xl border border-[#25D366]/30 bg-[#25D366]/8 p-6 text-center">
              <div className="mb-4 flex h-16 w-16 mx-auto items-center justify-center rounded-2xl bg-[#25D366]/20">
                <MessageCircle className="h-8 w-8 text-[#25D366]" />
              </div>
              <h2 className="text-base font-black text-white">WhatsApp support</h2>
              <p className="mt-1 text-sm text-white/50">The fastest way to reach us. Message us and a real person will reply.</p>
              <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 mx-auto max-w-xs">
                <p className="text-sm font-mono font-bold text-white">+{SUPPORT_WA}</p>
                <button onClick={copyWA} aria-label="Copy WhatsApp number" className={`ml-auto shrink-0 transition-colors ${copied ? 'text-emerald-400' : 'text-white/50 hover:text-white/70'}`}>
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
              <a
                href={supportHref('Hi! I need help with Cerebre Plus.')}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] py-3.5 text-sm font-black text-white hover:opacity-90 active:scale-[0.98] transition-all"
              >
                <MessageCircle className="h-4 w-4" /> Open WhatsApp
              </a>
              <p className="mt-3 text-xs text-white/50">Mon – Fri · 8AM – 8PM · Sat 9AM – 5PM (Lagos time)</p>
            </div>
            )}

            {/* Email */}
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 border border-white/10 text-lg">✉️</div>
                <div>
                  <p className="text-sm font-bold text-white">Email Support</p>
                  <p className="text-xs text-white/50">For payment receipts, account security and anything you want in writing</p>
                </div>
              </div>
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 py-3 text-sm font-semibold text-white/70 hover:text-white hover:bg-white/10 transition-all"
              >
                {SUPPORT_EMAIL}
              </a>
              <p className="mt-2 text-xs text-white/50 text-center">We usually reply within a working day</p>
            </div>

            {/* Common topics */}
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
              <p className="text-xs font-bold text-white/40 uppercase tracking-wider mb-4">
                What do you need help with? Tap one and we will start the message for you
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { icon: '🪙', label: 'Coins not credited' },
                  { icon: '💳', label: 'Payment issue' },
                  { icon: '🔐', label: 'Account access' },
                  { icon: '🤖', label: 'AI output quality' },
                  { icon: '📱', label: 'Mobile display bug' },
                  { icon: '↩️', label: 'Refund request' },
                  { icon: '👥', label: 'Referral coins' },
                  { icon: '💡', label: 'Feature request' },
                ].map((item) => (
                  <a
                    key={item.label}
                    href={supportHref(`Hi, I need help with: ${item.label}`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/3 px-3 py-2.5 text-xs text-white/60 hover:border-white/20 hover:text-white hover:bg-white/8 transition-all"
                  >
                    <span>{item.icon}</span>{item.label}
                  </a>
                ))}
              </div>
            </div>

            {/* Refund guarantee */}
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
              <div className="flex items-center gap-3">
                <Shield className="h-8 w-8 text-[#E09818] shrink-0" />
                <div>
                  <p className="text-sm font-bold text-white">Money-back promise</p>
                  <p className="mt-0.5 text-xs text-white/50 leading-relaxed">
                    If a top-up did not work out, message us within 30 days and we will refund the coins
                    you have not used. No forms to fill in and no awkward conversation.
                  </p>
                </div>
              </div>
            </div>

          </motion.div>
        )}

      </div>
    </div>
  )
}
