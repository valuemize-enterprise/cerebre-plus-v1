// /app/api/tbr-form/route.ts
// Proxy between the TBR Live Workbook page (public/tbr-form.html, served
// at /tbr-form) and its Google Apps Script backend (scripts/tbr-workbook/Code.gs).
//
// The page polls this every ~3 s per device. Requests pass straight through to
// the script's doPost, which checks the facilitator PIN itself. Proxied
// server-side because Apps Script answers a POST with a redirect to
// script.googleusercontent.com, which the site CSP (connect-src) blocks.
//
// TBR_WORKBOOK_SCRIPT_URL overrides the deployed Web app URL (ends in /exec).

import { NextRequest, NextResponse } from 'next/server'

const SCRIPT_URL =
  process.env.TBR_WORKBOOK_SCRIPT_URL ??
  'https://script.google.com/macros/s/AKfycbwG1gb4hUFHhmYoZ_iUaue42A1BFf80BpS25KUBysYoyUCSO97O9TvgVOr_Mu_XuQwXHA/exec'
const OPS        = new Set(['state', 'save', 'board', 'pin', 'reset', 'summary'])
// Code.gs refuses answers over 45 000 characters of JSON; leave room for the envelope.
const MAX_BYTES  = 100_000
const NO_STORE   = { 'Cache-Control': 'no-store' }

function fail(error: string, status: number) {
  return NextResponse.json({ ok: false, error }, { status, headers: NO_STORE })
}

export async function POST(request: NextRequest) {
  if (!SCRIPT_URL) {
    console.error('[tbr-form] TBR_WORKBOOK_SCRIPT_URL is not set')
    return fail('The workbook is not connected yet.', 503)
  }

  try {
    const raw = await request.text()
    if (raw.length > MAX_BYTES) return fail('That answer is too long to save. Please shorten it.', 413)

    let req: { op?: unknown }
    try {
      req = JSON.parse(raw)
    } catch {
      return fail('Invalid request.', 400)
    }
    if (!req || typeof req !== 'object' || typeof req.op !== 'string' || !OPS.has(req.op)) {
      return fail('Unknown request.', 400)
    }

    // fetch follows the 302 to googleusercontent.com as a GET, which returns doPost's JSON.
    const res = await fetch(SCRIPT_URL, {
      method:   'POST',
      headers:  { 'Content-Type': 'text/plain;charset=utf-8' },
      body:     raw,
      redirect: 'follow',
      cache:    'no-store',
    })
    const result = await res.json().catch(() => null) as { ok?: boolean; error?: string } | null

    if (!result) {
      console.error('[tbr-form] script returned no JSON:', res.status)
      return fail('The workbook server did not answer. Try again in a moment.', 502)
    }
    // {ok: true, result} or {ok: false, error} — the page shows the error text as is.
    return NextResponse.json(result, { status: result.ok ? 200 : 422, headers: NO_STORE })
  } catch (err) {
    console.error('[tbr-form] unexpected error:', err)
    return fail('The workbook server did not answer. Try again in a moment.', 502)
  }
}
