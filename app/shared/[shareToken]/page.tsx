// ══════════════════════════════════════════════════════════════
// /app/shared/[shareToken]/page.tsx
// Public, read-only view of one shared result.
// This page IS the growth loop: every share is an ad.
// No sign-in needed to view. "Create yours" CTAs throughout.
//
// The link is the only key. Nothing here is listable from the
// database: the page reads through the server, one exact token
// at a time, and checks the link is still switched on and unexpired.
// ══════════════════════════════════════════════════════════════

import { notFound }           from 'next/navigation'
import type { Metadata }      from 'next'
import { createAdminClient }  from '@/lib/supabase/admin'
import { generationToText }   from '@/lib/tools/output-to-text'
import SharedViewClient       from './SharedViewClient'

// Always read fresh, so a link that has expired or been switched off stops working at once.
export const dynamic    = 'force-dynamic'
export const revalidate = 0

interface Props {
  params: { shareToken: string }
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'See what a Nigerian business created with Cerebre Plus',
    description: 'A Nigerian business owner just used Cerebre Plus to create this marketing content. Create yours free.',
    // Shared results are private links, not pages for search engines.
    robots: { index: false, follow: false },
    openGraph: {
      title: 'Made with Cerebre Plus',
      description: "Africa's AI marketing platform for Nigerian business owners.",
      siteName: 'Cerebre Plus',
    },
  }
}

const TOKEN_SHAPE = /^[A-Za-z0-9_-]{10,80}$/

export default async function SharedPage({ params }: Props) {
  if (!TOKEN_SHAPE.test(params.shareToken)) notFound()

  const admin = createAdminClient() as any

  const { data: link } = await admin
    .from('share_tokens')
    .select('user_id, generation_id, is_active, expires_at')
    .eq('token', params.shareToken)
    .maybeSingle()

  if (!link || !link.is_active || !link.generation_id) notFound()
  if (link.expires_at && new Date(link.expires_at) < new Date()) notFound()

  const { data: gen } = await admin
    .from('generations')
    .select('id, user_id, tool_id, tool_name, output_content, output_json, schema_version, status, created_at')
    .eq('id', link.generation_id)
    .maybeSingle()

  // The link must belong to the person who owns the result, and the result must be finished.
  if (!gen || gen.user_id !== link.user_id || gen.status !== 'completed') notFound()

  // New-format results are stored as structured data; turn them into readable text.
  const text = generationToText(gen, { headline: true })
  if (!text.trim()) notFound()

  const { data: profile } = await admin
    .from('profiles')
    .select('business_name, industry, city, logo_url, brand_colour')
    .eq('id', gen.user_id)
    .maybeSingle()

  return (
    <SharedViewClient
      generation={{
        id:        gen.id,
        toolId:    gen.tool_id,
        toolName:  gen.tool_name,
        output:    text,
        createdAt: gen.created_at,
      }}
      business={{
        name:        profile?.business_name || 'A Nigerian Business',
        industry:    profile?.industry      || '',
        city:        profile?.city          || 'Nigeria',
        logoUrl:     profile?.logo_url      || null,
        brandColour: profile?.brand_colour  || '#E09818',
      }}
    />
  )
}
