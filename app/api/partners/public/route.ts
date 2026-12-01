// GET /api/partners/public?slug=firstbank
// Public, cached, safe fields only. Lets the signup page show the partner banner.
import { NextRequest, NextResponse } from 'next/server'
import { getPublicPartner } from '@/lib/partners'

export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get('slug') ?? ''
  const partner = await getPublicPartner(slug)
  if (!partner) return NextResponse.json({ partner: null }, { status: 404 })
  return NextResponse.json({ partner }, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } })
}
