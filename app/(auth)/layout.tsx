import React from 'react'
import type { Metadata, Viewport } from 'next'

export const metadata: Metadata = {
  title:       'Sign in or create your account',
  description: 'Sign in or create a free Cerebre Plus account. You start with 70 coins, no card needed.',
  robots:      { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: '#0B1F3A',
}

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-cerebre-ink min-h-dvh">
      {children}
    </div>
  )
}