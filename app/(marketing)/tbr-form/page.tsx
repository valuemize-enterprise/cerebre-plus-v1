// /app/(marketing)/tbr-form/page.tsx — TBR Africa Brand Fitting
// URL: /tbr-form — no auth required, not indexed.
// Client intake questionnaire ahead of the one-on-one brand session.
// Submissions go to the Google Sheet via /api/tbr-form.

import type { Metadata, Viewport } from 'next'
import { BrandFitting } from './BrandFitting'

export const metadata: Metadata = {
  title:       { absolute: 'TBR Africa Brand Fitting' },
  description: 'Prepare for your one-on-one brand session with Cerebre Media Africa.',
  robots:      { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor:  '#0E0D0B',
  colorScheme: 'dark',
  viewportFit: 'cover',
}

export default function TbrFittingPage() {
  return <BrandFitting />
}
