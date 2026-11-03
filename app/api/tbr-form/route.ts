// /app/api/tbr-form/route.ts
// Forwards TBR Africa Brand Fitting answers to the Google Apps Script
// collector, which appends one row per submission to the responses Sheet.
//
// Proxied server-side because Apps Script answers a POST with a redirect to
// script.googleusercontent.com, which the site CSP (connect-src) blocks in
// the browser. Set TBR_FITTING_COLLECTOR_URL to point at a new deployment.

import { NextRequest, NextResponse } from 'next/server'

const COLLECTOR_URL =
  process.env.TBR_FITTING_COLLECTOR_URL ??
  'https://script.google.com/macros/s/AKfycbxaxiiI4qpbT1jzW5G3NJWH0PPDRVPkDkKBHmjSOCgQeXSpzCmwW3ATChWm-Gmohglh/exec'

const MAX_BYTES = 100_000

export async function POST(request: NextRequest) {
  try {
    const raw = await request.text()
    if (raw.length > MAX_BYTES) {
      return NextResponse.json({ ok: false, error: 'Payload too large' }, { status: 413 })
    }

    let data: { items?: unknown }
    try {
      data = JSON.parse(raw)
    } catch {
      return NextResponse.json({ ok: false, error: 'Invalid JSON' }, { status: 400 })
    }
    if (!data || typeof data !== 'object' || !Array.isArray(data.items) || data.items.length === 0) {
      return NextResponse.json({ ok: false, error: 'items required' }, { status: 400 })
    }

    // text/plain keeps Apps Script happy (it reads e.postData.contents).
    // fetch follows the 302 to googleusercontent.com as a GET, which returns doPost's JSON.
    const res = await fetch(COLLECTOR_URL, {
      method:   'POST',
      headers:  { 'Content-Type': 'text/plain;charset=utf-8' },
      body:     raw,
      redirect: 'follow',
    })
    const result = await res.json().catch(() => null) as { ok?: boolean; error?: string } | null

    if (!res.ok || !result?.ok) {
      console.error('[tbr-form] collector rejected submission:', res.status, result?.error)
      return NextResponse.json({ ok: false, error: 'Could not save your answers' }, { status: 502 })
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[tbr-form] unexpected error:', err)
    return NextResponse.json({ ok: false, error: 'Server error' }, { status: 500 })
  }
}
