/**
 * Small, pure helpers for copying and sharing results.
 *
 * No imports and no side effects (apart from openWhatsApp, which only runs when
 * called), so the rules can be tested without a browser.
 */

/** WhatsApp links break when the address gets too long, so long text is trimmed. */
export const WHATSAPP_MAX_CHARS = 1800

/** Drops half of an emoji (a lone surrogate), which would make encodeURIComponent throw. */
function wellFormed(text: string): string {
  let out = ''
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    if (c >= 0xd800 && c <= 0xdbff) {
      const next = text.charCodeAt(i + 1)
      if (next >= 0xdc00 && next <= 0xdfff) { out += text[i] + text[i + 1]; i++ }
      continue
    }
    if (c >= 0xdc00 && c <= 0xdfff) continue
    out += text[i]
  }
  return out
}

/**
 * Trims text to fit in a WhatsApp link. Cuts at a paragraph or word break when it
 * can, adds an ellipsis only when something was cut, never splits an emoji.
 */
export function fitForShare(text: string | null | undefined, max = WHATSAPP_MAX_CHARS): string {
  const flat = wellFormed((text ?? '').replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim())
  if (flat.length <= max) return flat
  const cut = wellFormed(flat.slice(0, max))
  const para = cut.lastIndexOf('\n\n')
  const space = cut.lastIndexOf(' ')
  const at = para > max * 0.6 ? para : space > max * 0.6 ? space : cut.length
  return `${cut.slice(0, at).trimEnd()}…`
}

/** A wa.me link that opens WhatsApp with the text ready to send. '' when there is nothing to send. */
export function whatsappShareUrl(text: string | null | undefined, max = WHATSAPP_MAX_CHARS): string {
  const t = fitForShare(text, max)
  return t ? `https://wa.me/?text=${encodeURIComponent(t)}` : ''
}

/** "#tag #tag" from tags written with or without the hash. Blank and repeated tags are dropped. */
export function hashtagLine(tags: Array<string | null | undefined> | null | undefined): string {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of tags ?? []) {
    const t = String(raw ?? '').trim().replace(/^#+/, '').replace(/\s+/g, '')
    if (!t || seen.has(t.toLowerCase())) continue
    seen.add(t.toLowerCase())
    out.push(`#${t}`)
  }
  return out.join(' ')
}

/**
 * What someone pastes into Instagram or Facebook: the caption, then its hashtags.
 * Hashtags are not added twice if the writer already put them in the caption.
 */
export function captionWithTags(text: string | null | undefined, tags: Array<string | null | undefined> | null | undefined): string {
  const body = (text ?? '').trim()
  const line = hashtagLine(tags)
  if (!line) return body
  const first = line.split(' ')[0].toLowerCase()
  if (body.toLowerCase().includes(first)) return body
  return body ? `${body}\n\n${line}` : line
}

/** "1 coin", "10 coins", "Free". */
export function coinsText(n: number | null | undefined): string {
  if (typeof n !== 'number' || Number.isNaN(n)) return ''
  if (n <= 0) return 'Free'
  return `${n} coin${n === 1 ? '' : 's'}`
}

/** Opens WhatsApp (app on a phone, web on a computer) with the text ready to send. */
export function openWhatsApp(text: string | null | undefined): boolean {
  const url = whatsappShareUrl(text)
  if (!url || typeof window === 'undefined') return false
  window.open(url, '_blank', 'noopener,noreferrer')
  return true
}
