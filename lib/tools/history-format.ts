/**
 * Small, pure helpers for the History ("Your work") page.
 *
 * Kept out of the page so they can be tested without a browser and reused
 * (dashboard "Recent work" shows the same kind of rows).
 * No imports, no side effects: safe on the server and in the browser.
 */

const LAGOS = 'Africa/Lagos'

/** YYYY-MM-DD for a moment, as seen on a Lagos calendar. */
function lagosDay(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: LAGOS, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

/** Whole days between two Lagos calendar days (a - b). */
function dayGap(a: Date, b: Date): number {
  const toUtc = (d: Date) => {
    const [y, m, day] = lagosDay(d).split('-').map(Number)
    return Date.UTC(y, m - 1, day)
  }
  return Math.round((toUtc(a) - toUtc(b)) / 86_400_000)
}

/**
 * How a person says it out loud: "Today, 3:20 PM", "Yesterday, 9:05 AM",
 * "Mon, 3:20 PM" (this week), "24 Nov, 3:20 PM", "24 Nov 2025, 3:20 PM".
 * Always Lagos time, so it matches what customers see on their own phones.
 * Returns '' for a missing or invalid date.
 */
export function whenLabel(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''

  const time = new Intl.DateTimeFormat('en-US', { timeZone: LAGOS, hour: 'numeric', minute: '2-digit', hour12: true }).format(d)
  const gap = dayGap(now, d)

  if (gap <= 0) return `Today, ${time}`
  if (gap === 1) return `Yesterday, ${time}`
  if (gap < 7) {
    const weekday = new Intl.DateTimeFormat('en-GB', { timeZone: LAGOS, weekday: 'short' }).format(d)
    return `${weekday}, ${time}`
  }
  const sameYear = lagosDay(d).slice(0, 4) === lagosDay(now).slice(0, 4)
  const day = new Intl.DateTimeFormat('en-GB', {
    timeZone: LAGOS, day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' as const }),
  }).format(d)
  return `${day}, ${time}`
}

/** "15 coins", "1 coin", or "Free" when nothing was charged. '' when unknown. */
export function coinLabel(n: number | null | undefined): string {
  if (typeof n !== 'number' || Number.isNaN(n)) return ''
  if (n <= 0) return 'Free'
  return `${n} coin${n === 1 ? '' : 's'}`
}

/**
 * One short, readable line to recognise a result by.
 * Strips markdown marks and list bullets, flattens line breaks, trims to `max`
 * characters at a word boundary, and adds an ellipsis only when it cut something.
 */
export function previewText(text: string | null | undefined, max = 140): string {
  const flat = (text ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/(\*\*|__|\*|_|`)/g, '')
    .replace(/^\s*[-•>]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (flat.length <= max) return flat
  const cut = flat.slice(0, max)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`
}

/**
 * Makes what someone typed safe to drop into a PostgREST `.or()` filter.
 * Commas, brackets, quotes, wildcards and backslashes have meaning there, and
 * would break the filter (or widen it) if passed through. Returns '' when
 * nothing searchable is left.
 */
export function searchTerm(raw: string | null | undefined): string {
  return (raw ?? '')
    .replace(/[,()*%\\"'`:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
}
