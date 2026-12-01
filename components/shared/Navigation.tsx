'use client'

import * as React from 'react'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { motion, AnimatePresence } from 'framer-motion'
import { usePathname, useRouter } from 'next/navigation'
import {
  LayoutDashboard, Zap, Clock, Eye,
  Lightbulb, User, CreditCard, Users2, LifeBuoy,
  ChevronLeft, ChevronRight, Bell, Menu, ChevronDown,
  LogOut, Settings, HelpCircle, MessageSquare,
  Sparkles, Palette, BookOpen, GraduationCap,
  MessageSquareHeart, MoreHorizontal, X, Coins, Check, Plus,
} from 'lucide-react'
import { twMerge } from 'tailwind-merge'
import { Badge, CoinDisplay } from '../ui/CardBadgeSkeleton'
import { QuickCreateSheet } from './QuickCreateSheet'

// ─────────────────────────────────────────────────────────────
// NAV ITEM DEFINITIONS
// ─────────────────────────────────────────────────────────────

interface NavItemDef {
  label:      string
  href:       string
  icon:       React.ElementType
  section?:   string
  badge?:     React.ReactNode
}

const NAV_ITEMS: NavItemDef[] = [
  // ── Create ──────────────────────────────────────────────────
  { label: 'Home',   href: '/dashboard', icon: LayoutDashboard, section: 'main' },
  { label: 'Tools',  href: '/tools',     icon: Zap,             section: 'main' },
  { label: 'Design', href: '/design',    icon: Palette,         section: 'main' },
  {
    label: 'Daily ideas',
    href:  '/ideas',
    icon:  Sparkles,
    section: 'main',
    badge: <Badge variant="new" size="xs">New daily</Badge>,
  },

  // ── Your work ───────────────────────────────────────────────
  { label: 'History', href: '/history', icon: Clock,   section: 'work' },

  // ── Grow ────────────────────────────────────────────────────
  { label: 'Competitors', href: '/competitor-intelligence', icon: Eye,           section: 'grow' },
  { label: 'Insights',    href: '/insights',                icon: Lightbulb,     section: 'grow' },
  { label: 'SME Club',    href: '/sme-club',                icon: GraduationCap, section: 'grow' },

  // ── Your business ───────────────────────────────────────────
  { label: 'Business profile', href: '/profile',        icon: User,     section: 'business' },
  { label: 'Brand look',       href: '/brand-settings', icon: Palette,  section: 'business' },
  { label: 'Brand playbook',   href: '/brand',          icon: BookOpen, section: 'business' },

  // ── Account ─────────────────────────────────────────────────
  { label: 'Coins',          href: '/billing',  icon: Coins,    section: 'account' },
  { label: 'Refer a friend', href: '/referral', icon: Users2,   section: 'account' },
  { label: 'Settings',       href: '/settings', icon: Settings, section: 'account' },

  // ── Help ────────────────────────────────────────────────────
  { label: 'Help',     href: '/help',     icon: LifeBuoy,           section: 'support' },
  { label: 'Feedback', href: '/feedback', icon: MessageSquareHeart, section: 'support' },
]

const SECTION_LABELS: Record<string, string> = {
  main:     'Create',
  work:     'Your work',
  grow:     'Grow',
  business: 'Your business',
  account:  'Account',
  support:  'Help',
}

// ─────────────────────────────────────────────────────────────
// SIDEBAR NAV ITEM
// ─────────────────────────────────────────────────────────────

const SidebarNavItem = ({
  item,
  collapsed,
  isActive,
  onClick,
}: {
  item:      NavItemDef
  collapsed: boolean
  isActive:  boolean
  onClick:   () => void
}) => {
  const Icon = item.icon

  const inner = (
    <motion.button
      type="button"
      onClick={onClick}
      whileTap={{ scale: 0.97 }}
      className={twMerge(
        'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm',
        'transition-all duration-150 focus-visible:ring-2 focus-visible:ring-cerebre-gold focus-visible:outline-none',
        'relative group',
        isActive
          ? 'bg-cerebre-gold-dim text-cerebre-gold font-semibold'
          : 'text-cerebre-muted hover:text-cerebre-text hover:bg-white/[0.04]',
        collapsed && 'justify-center px-2',
      )}
      aria-current={isActive ? 'page' : undefined}
      aria-label={collapsed ? item.label : undefined}
    >
      {/* Active indicator */}
      {isActive && (
        <motion.div
          layoutId="sidebar-active"
          className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-cerebre-gold rounded-r-full"
          transition={{ type: 'spring', damping: 28, stiffness: 380 }}
        />
      )}

      <Icon className={twMerge('flex-shrink-0', collapsed ? 'h-4.5 w-4.5' : 'h-4 w-4')} />

      {!collapsed && (
        <>
          <span className="flex-1 truncate text-left">{item.label}</span>
          {item.badge && <span>{item.badge}</span>}
        </>
      )}
    </motion.button>
  )

  if (!collapsed) return inner

  return (
    <TooltipPrimitive.Provider delayDuration={200}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{inner}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side="right"
            sideOffset={8}
            className="z-tooltip px-2.5 py-1.5 rounded-lg bg-cerebre-surface border border-cerebre-border text-xs text-cerebre-text shadow-cerebre whitespace-nowrap"
          >
            {item.label}
            <TooltipPrimitive.Arrow className="fill-cerebre-border" />
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  )
}

// ─────────────────────────────────────────────────────────────
// SIDEBAR
// ─────────────────────────────────────────────────────────────

export interface SidebarProps {
  coinBalance:   number
  planTier:      string
  renewsInDays?: number
  userInitials?: string
  userName?:     string
  userEmail?:    string
  notifCount?:   number
  onSignOut?:    () => void
}

export const Sidebar = ({
  coinBalance,
  planTier,
  renewsInDays,
  userInitials = 'CB',
  userName,
  userEmail,
  onSignOut,
}: SidebarProps) => {
  const [collapsed, setCollapsed] = React.useState(false)
  const [createOpen, setCreateOpen] = React.useState(false)
  const pathname = usePathname()
  const router   = useRouter()

  const isActive = (href: string) => {
    if (href.includes('?')) return pathname === href.split('?')[0]
    return pathname === href || pathname.startsWith(href + '/')
  }

  // Group items by section
  const sections = React.useMemo(() => {
    const map: Record<string, NavItemDef[]> = {}
    for (const item of NAV_ITEMS) {
      const s = item.section ?? 'main'
      map[s] = map[s] ?? []
      map[s].push(item)
    }
    return Object.entries(map)
  }, [])

  return (
    <motion.aside
      animate={{ width: collapsed ? 72 : 240 }}
      transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
      className={twMerge(
        'hidden md:flex flex-col flex-shrink-0 h-screen sticky top-0',
        'bg-cerebre-ink border-r border-cerebre-border',
        'overflow-hidden',
      )}
      aria-label="Main navigation"
    >
      {/* Logo area */}
      <div className={twMerge(
        'flex items-center h-16 border-b border-cerebre-border px-3 flex-shrink-0',
        collapsed ? 'justify-center' : 'justify-between',
      )}>
        <AnimatePresence mode="wait">
          {!collapsed ? (
            <motion.div
              key="logo-full"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="flex items-center gap-2.5"
            >
              <div className="w-7 h-7 rounded-lg bg-cerebre-gold flex items-center justify-center flex-shrink-0">
                <span className="text-cerebre-ink font-black text-xs font-mono">C+</span>
              </div>
              <div>
                <p className="text-sm font-bold text-cerebre-text leading-none">Cerebre Plus</p>
                <p className="text-[10px] text-cerebre-muted leading-none mt-0.5">by Cerebre Media Africa</p>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="logo-icon"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="w-7 h-7 rounded-lg bg-cerebre-gold flex items-center justify-center"
            >
              <span className="text-cerebre-ink font-black text-xs font-mono">C+</span>
            </motion.div>
          )}
        </AnimatePresence>

        {!collapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="h-7 w-7 flex items-center justify-center rounded-md text-cerebre-muted hover:text-cerebre-text hover:bg-cerebre-border/30 transition-colors"
            aria-label="Collapse sidebar"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Expand button (collapsed state) */}
      {collapsed && (
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="mx-auto mt-1 h-7 w-7 flex items-center justify-center rounded-md text-cerebre-muted hover:text-cerebre-text hover:bg-cerebre-border/30 transition-colors"
          aria-label="Expand sidebar"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      )}

      {/* Create: the fastest way to a finished result */}
      <div className="px-2 pt-3">
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          aria-label="Create something"
          aria-haspopup="dialog"
          className={twMerge(
            'flex w-full items-center justify-center gap-2 rounded-xl bg-cerebre-gold py-2.5 text-sm font-bold text-cerebre-ink',
            'transition-all hover:brightness-110 active:scale-[0.98]',
          )}
        >
          <Plus className="h-4 w-4" strokeWidth={3} />
          {!collapsed && <span>Create</span>}
        </button>
      </div>
      <QuickCreateSheet open={createOpen} onClose={() => setCreateOpen(false)} coinBalance={coinBalance} />

      {/* Nav sections */}
      <nav className="flex-1 overflow-y-auto scrollbar-thin py-3 px-2">
        {sections.map(([section, items]) => (
          <div key={section} className="mb-4">
            {!collapsed && (
              <p className="px-2.5 mb-1 text-[9px] font-bold uppercase tracking-[0.12em] text-cerebre-subtle">
                {SECTION_LABELS[section]}
              </p>
            )}
            <div className="space-y-0.5">
              {items.map((item) => (
                <SidebarNavItem
                  key={item.href}
                  item={item}
                  collapsed={collapsed}
                  isActive={isActive(item.href)}
                  onClick={() => router.push(item.href)}
                />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom: coin balance + user */}
      <div className="border-t border-cerebre-border p-2 flex-shrink-0 space-y-2">
        {/* Coin balance */}
        <CoinDisplay
          balance={coinBalance}
          variant={collapsed ? 'small' : 'medium'}
          className="w-full"
        />

        {/* User row */}
        {!collapsed ? (
          <button
            type="button"
            onClick={() => router.push('/profile')}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-cerebre-border/20 transition-colors"
          >
            <div className="w-7 h-7 rounded-full bg-cerebre-gold flex items-center justify-center flex-shrink-0">
              <span className="text-cerebre-ink text-[10px] font-black">{userInitials}</span>
            </div>
            <div className="flex-1 min-w-0">
              {userName && <p className="text-xs font-semibold text-cerebre-text truncate">{userName}</p>}
              {userEmail && <p className="text-[10px] text-cerebre-muted truncate">{userEmail}</p>}
            </div>
          </button>
        ) : (
          <div className="flex justify-center">
            <div className="w-7 h-7 rounded-full bg-cerebre-gold flex items-center justify-center">
              <span className="text-cerebre-ink text-[10px] font-black">{userInitials}</span>
            </div>
          </div>
        )}
      </div>
    </motion.aside>
  )
}

// ─────────────────────────────────────────────────────────────
// MOBILE BOTTOM NAV
// ─────────────────────────────────────────────────────────────

const MOBILE_TABS = [
  { label: 'Home',    href: '/dashboard', icon: LayoutDashboard },
  { label: 'Tools',   href: '/tools',     icon: Zap },
  { label: 'Ideas',   href: '/ideas',     icon: Sparkles },
]
const MOBILE_TAB_HREFS = new Set(MOBILE_TABS.map((t) => t.href))

export interface MobileNavProps {
  notifCount?:  number
  coinBalance?: number
  onSignOut?:   () => void
}

export const MobileNav = ({ notifCount = 0, coinBalance = 0, onSignOut }: MobileNavProps) => {
  const pathname = usePathname()
  const router   = useRouter()
  const [moreOpen, setMoreOpen] = React.useState(false)
  const [createOpen, setCreateOpen] = React.useState(false)

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + '/')

  // Anything that is not one of the tabs lives under "More"
  const moreActive = !MOBILE_TABS.some((t) => isActive(t.href))

  // Close the sheet whenever the page changes
  React.useEffect(() => { setMoreOpen(false); setCreateOpen(false) }, [pathname])

  // Close on Escape
  React.useEffect(() => {
    if (!moreOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMoreOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [moreOpen])

  const moreSections = React.useMemo(() => {
    const map: Record<string, NavItemDef[]> = {}
    for (const item of NAV_ITEMS) {
      if (MOBILE_TAB_HREFS.has(item.href)) continue
      const sec = item.section ?? 'main'
      map[sec] = map[sec] ?? []
      map[sec].push(item)
    }
    return Object.entries(map)
  }, [])

  const tabClass = (active: boolean) => twMerge(
    'relative flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl',
    'transition-colors duration-150 min-w-[56px] touch-target',
    active ? 'text-cerebre-gold' : 'text-cerebre-muted',
  )

  return (
    <>
      <nav
        className={twMerge(
          'fixed bottom-0 left-0 right-0 z-nav',
          'md:hidden',
          'bg-cerebre-ink/95 backdrop-blur-xl border-t border-cerebre-border',
          'px-2 safe-area-bottom',
          'flex items-center justify-around',
          'h-[60px]',
        )}
        aria-label="Mobile navigation"
      >
        {MOBILE_TABS.map((tab, i) => {
          const Icon   = tab.icon
          const active = isActive(tab.href)
          const showBadge = tab.label === 'Home' && notifCount > 0

          return (
            <React.Fragment key={tab.href}>
              {/* Centre: Create, always one tap away */}
              {i === 2 && (
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  aria-label="Create something"
                  aria-haspopup="dialog"
                  className="-mt-6 flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-cerebre-gold text-cerebre-ink shadow-lg shadow-cerebre-gold/30 ring-4 ring-cerebre-ink transition-transform active:scale-95"
                >
                  <Plus className="h-7 w-7" strokeWidth={3} />
                </button>
              )}
            <button
              type="button"
              onClick={() => router.push(tab.href)}
              aria-label={tab.label}
              aria-current={active ? 'page' : undefined}
              className={tabClass(active)}
            >
              <motion.div
                animate={{ scale: active ? 1.1 : 1 }}
                transition={{ type: 'spring', damping: 20, stiffness: 300 }}
              >
                <Icon className="h-[22px] w-[22px]" />
              </motion.div>

              <span className="text-[10px] font-medium leading-none">{tab.label}</span>

              {active && (
                <span className="absolute -bottom-0 w-1 h-1 rounded-full bg-cerebre-gold" />
              )}

              {showBadge && (
                <span className="absolute top-1 right-2 flex h-4 w-4 items-center justify-center rounded-full bg-cerebre-coral text-[9px] font-bold text-white">
                  {notifCount > 9 ? '9+' : notifCount}
                </span>
              )}
            </button>
            </React.Fragment>
          )
        })}

        {/* More */}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-label="More"
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          className={tabClass(moreActive || moreOpen)}
        >
          <MoreHorizontal className="h-[22px] w-[22px]" />
          <span className="text-[10px] font-medium leading-none">More</span>
          {moreActive && !moreOpen && (
            <span className="absolute -bottom-0 w-1 h-1 rounded-full bg-cerebre-gold" />
          )}
        </button>
      </nav>

      <QuickCreateSheet open={createOpen} onClose={() => setCreateOpen(false)} coinBalance={coinBalance} />

      {/* More sheet */}
      <AnimatePresence>
        {moreOpen && (
          <div className="md:hidden fixed inset-0 z-modal" role="dialog" aria-modal="true" aria-label="More">
            <motion.button
              type="button"
              aria-label="Close menu"
              className="absolute inset-0 bg-black/60"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMoreOpen(false)}
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              className="absolute bottom-0 left-0 right-0 max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-cerebre-border bg-cerebre-surface px-4 pt-3 pb-6"
              style={{ paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-cerebre-border" />

              {/* Coins */}
              <button
                type="button"
                onClick={() => router.push('/billing')}
                className="mb-4 flex w-full items-center justify-between rounded-xl border border-cerebre-gold/25 bg-cerebre-gold-dim px-4 py-3 text-left"
              >
                <span>
                  <span className="block text-xs text-cerebre-muted">You have</span>
                  <span className="text-lg font-bold text-cerebre-gold tabular-nums">
                    {coinBalance.toLocaleString()} coins
                  </span>
                </span>
                <span className="text-sm font-semibold text-cerebre-gold">Get more</span>
              </button>

              {moreSections.map(([section, items]) => (
                <div key={section} className="mb-4">
                  <p className="mb-1.5 px-1 text-[10px] font-bold uppercase tracking-[0.12em] text-cerebre-subtle">
                    {SECTION_LABELS[section]}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {items.map((item) => {
                      const Icon = item.icon
                      const active = isActive(item.href)
                      return (
                        <button
                          key={item.href}
                          type="button"
                          onClick={() => router.push(item.href)}
                          aria-current={active ? 'page' : undefined}
                          className={twMerge(
                            'flex items-center gap-2.5 rounded-xl border px-3 py-3 text-left text-sm touch-target',
                            active
                              ? 'border-cerebre-gold/40 bg-cerebre-gold-dim text-cerebre-gold font-semibold'
                              : 'border-cerebre-border bg-white/[0.02] text-cerebre-text',
                          )}
                        >
                          <Icon className="h-4 w-4 flex-shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}

              {onSignOut && (
                <button
                  type="button"
                  onClick={() => { setMoreOpen(false); onSignOut() }}
                  className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl border border-cerebre-coral/30 px-3 py-3 text-sm font-medium text-cerebre-coral"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              )}

              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close"
                className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-cerebre-muted hover:bg-cerebre-border/30"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}

// ─────────────────────────────────────────────────────────────
// TOP NAV
// ─────────────────────────────────────────────────────────────

export interface NotificationItem {
  id:            string
  type?:         string
  title:         string
  message:       string
  icon?:         string | null
  action_url?:   string | null
  action_label?: string | null
  is_read:       boolean
  created_at:    string
}

function timeAgo(iso: string): string {
  const secs = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  if (secs < 60)       return 'Just now'
  if (secs < 3600)     return `${Math.floor(secs / 60)} min ago`
  if (secs < 86_400)   return `${Math.floor(secs / 3600)} hr ago`
  if (secs < 7 * 86_400) return `${Math.floor(secs / 86_400)} day${Math.floor(secs / 86_400) === 1 ? '' : 's'} ago`
  return new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })
}

export interface TopNavProps {
  title?:        string
  breadcrumbs?:  { label: string; href?: string }[]
  coinBalance:   number
  planTier?:     string
  notifCount?:   number
  notifications?:        NotificationItem[]
  notificationsLoading?: boolean
  onNotificationsOpen?:  () => void
  onNotificationClick?:  (n: NotificationItem) => void
  onMarkAllRead?:        () => void
  userInitials?: string
  userName?:     string
  userEmail?:    string
  onSignOut?:    () => void
  renewsInDays?: number
}

export const TopNav = ({
  title,
  breadcrumbs,
  coinBalance,
  notifCount = 0,
  notifications = [],
  notificationsLoading = false,
  onNotificationsOpen,
  onNotificationClick,
  onMarkAllRead,
  userInitials = 'CB',
  userName,
  userEmail,
  onSignOut,
}: TopNavProps) => {
  const router         = useRouter()
  const [scrolled, setScrolled] = React.useState(false)
  const [userMenuOpen, setUserMenuOpen] = React.useState(false)
  const [notifOpen,    setNotifOpen]    = React.useState(false)
  const menuRef  = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Close menus on outside click
  React.useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false)
        setNotifOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  return (
    <header
      className={twMerge(
        'sticky top-0 z-nav h-16 flex items-center gap-4 px-4 md:px-6',
        'bg-cerebre-ink/95 backdrop-blur-xl',
        'transition-all duration-200',
        scrolled ? 'border-b border-cerebre-border shadow-cerebre' : 'border-b border-transparent',
      )}
    >
      {/* Mobile logo (hidden on desktop where sidebar has logo) */}
      <div className="md:hidden flex items-center gap-2 mr-1">
        <div className="w-7 h-7 rounded-lg bg-cerebre-gold flex items-center justify-center">
          <span className="text-cerebre-ink font-black text-xs font-mono">C+</span>
        </div>
      </div>

      {/* Title / breadcrumbs */}
      <div className="flex-1 min-w-0">
        {breadcrumbs && breadcrumbs.length > 0 ? (
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
            {breadcrumbs.map((crumb, i) => (
              <React.Fragment key={i}>
                {i > 0 && <span className="text-cerebre-border">/</span>}
                {crumb.href && i < breadcrumbs.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => router.push(crumb.href!)}
                    className="text-cerebre-muted hover:text-cerebre-text transition-colors truncate max-w-[120px]"
                  >
                    {crumb.label}
                  </button>
                ) : (
                  <span className="font-semibold text-cerebre-text truncate">{crumb.label}</span>
                )}
              </React.Fragment>
            ))}
          </nav>
        ) : title ? (
          <h1 className="font-display font-semibold text-lg text-cerebre-text truncate">{title}</h1>
        ) : null}
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-2 flex-shrink-0" ref={menuRef}>
        {/* Coin balance chip — always visible, so nobody is surprised at the Create button */}
        <CoinDisplay
          balance={coinBalance}
          variant="small"
        />

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              const opening = !notifOpen
              setNotifOpen(opening)
              setUserMenuOpen(false)
              if (opening) onNotificationsOpen?.()
            }}
            className="relative h-9 w-9 flex items-center justify-center rounded-lg text-cerebre-muted hover:text-cerebre-text hover:bg-cerebre-border/30 transition-colors"
            aria-label={`Notifications${notifCount > 0 ? ` (${notifCount} unread)` : ''}`}
          >
            <Bell className="h-4.5 w-4.5" />
            {notifCount > 0 && (
              <span className="absolute top-1 right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-cerebre-coral text-[8px] font-bold text-white">
                {notifCount > 9 ? '9+' : notifCount}
              </span>
            )}
          </button>

          <AnimatePresence>
            {notifOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                className={twMerge(
                  'fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-[68px] sm:top-full sm:mt-2 z-modal',
                  'sm:w-96 rounded-card border border-cerebre-border',
                  'bg-cerebre-surface shadow-cerebre-xl overflow-hidden',
                )}
                role="dialog"
                aria-label="Notifications"
              >
                <div className="px-4 py-3 border-b border-cerebre-border flex items-center justify-between">
                  <p className="text-sm font-semibold text-cerebre-text">Notifications</p>
                  {notifCount > 0 && onMarkAllRead && (
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="flex items-center gap-1 text-xs text-cerebre-gold hover:underline"
                    >
                      <Check className="h-3 w-3" /> Mark all as read
                    </button>
                  )}
                </div>

                {notificationsLoading && notifications.length === 0 ? (
                  <div className="p-6 text-center text-sm text-cerebre-muted">Loading…</div>
                ) : notifications.length === 0 ? (
                  <div className="px-6 py-8 text-center">
                    <p className="text-sm font-medium text-cerebre-text">Nothing new yet</p>
                    <p className="mt-1 text-xs text-cerebre-muted leading-relaxed">
                      When something happens, like your coins arriving or a milestone, we will tell you here.
                    </p>
                  </div>
                ) : (
                  <ul className="max-h-[60dvh] overflow-y-auto divide-y divide-cerebre-border">
                    {notifications.map((n) => (
                      <li key={n.id}>
                        <button
                          type="button"
                          onClick={() => { onNotificationClick?.(n); setNotifOpen(false) }}
                          className={twMerge(
                            'w-full flex items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-cerebre-border/20',
                            !n.is_read && 'bg-cerebre-gold-dim/40',
                          )}
                        >
                          <span className="mt-0.5 text-lg leading-none" aria-hidden>{n.icon || '🔔'}</span>
                          <span className="min-w-0 flex-1">
                            <span className={twMerge('block text-sm text-cerebre-text', !n.is_read && 'font-semibold')}>
                              {n.title}
                            </span>
                            <span className="mt-0.5 block text-xs text-cerebre-muted leading-relaxed">{n.message}</span>
                            <span className="mt-1 flex items-center gap-2 text-[11px] text-cerebre-subtle">
                              {timeAgo(n.created_at)}
                              {n.action_label && n.action_url && (
                                <span className="font-semibold text-cerebre-gold">{n.action_label} →</span>
                              )}
                            </span>
                          </span>
                          {!n.is_read && <span className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full bg-cerebre-gold" aria-label="Unread" />}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* User menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => { setUserMenuOpen(o => !o); setNotifOpen(false) }}
            className="flex items-center gap-2 h-9 px-2 rounded-lg hover:bg-cerebre-border/30 transition-colors"
            aria-label="User menu"
            aria-expanded={userMenuOpen}
          >
            <div className="w-7 h-7 rounded-full bg-cerebre-gold flex items-center justify-center flex-shrink-0">
              <span className="text-cerebre-ink text-[10px] font-black">{userInitials}</span>
            </div>
            <ChevronDown className={twMerge(
              'hidden sm:block h-3.5 w-3.5 text-cerebre-muted transition-transform duration-200',
              userMenuOpen && 'rotate-180',
            )} />
          </button>

          <AnimatePresence>
            {userMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                className={twMerge(
                  'absolute right-0 top-full mt-2 z-modal',
                  'w-60 rounded-card border border-cerebre-border',
                  'bg-cerebre-surface shadow-cerebre-xl overflow-hidden',
                )}
                role="menu"
              >
                {/* User info */}
                <div className="px-4 py-3 border-b border-cerebre-border">
                  {userName && (
                    <p className="text-sm font-semibold text-cerebre-text truncate">{userName}</p>
                  )}
                  {userEmail && (
                    <p className="text-xs text-cerebre-muted truncate">{userEmail}</p>
                  )}
                </div>

                {/* Menu items */}
                {[
                  { label: 'Business profile', icon: User, href: '/profile' },
                  { label: 'My coins', icon: Coins, href: '/billing' },
                  { label: 'Settings', icon: Settings, href: '/settings' },
                  { label: 'Help', icon: HelpCircle, href: '/help' },
                  { label: 'Tell us what you think', icon: MessageSquare, href: '/feedback' },
                ].map((item) => (
                  <button
                    key={item.href}
                    type="button"
                    role="menuitem"
                    onClick={() => { router.push(item.href); setUserMenuOpen(false) }}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-cerebre-muted hover:text-cerebre-text hover:bg-cerebre-border/20 transition-colors"
                  >
                    <item.icon className="h-3.5 w-3.5 flex-shrink-0" />
                    {item.label}
                  </button>
                ))}

                {/* Sign out */}
                {onSignOut && (
                  <>
                    <div className="border-t border-cerebre-border my-1" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => { setUserMenuOpen(false); onSignOut() }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-cerebre-coral hover:bg-cerebre-coral/10 transition-colors"
                    >
                      <LogOut className="h-3.5 w-3.5 flex-shrink-0" />
                      Sign out
                    </button>
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  )
}
