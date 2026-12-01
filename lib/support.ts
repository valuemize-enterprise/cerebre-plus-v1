// lib/support.ts: one place for "how do I reach a human".
// Never links to a made-up number: with no WhatsApp number configured, it falls back to email.

export const SUPPORT_EMAIL = 'support@cerebreplus.com'

/** Digits only, e.g. "2348012345678". Empty string when not configured. */
export const SUPPORT_WA = (process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || '').replace(/\D/g, '')

/** A link that always goes somewhere real: WhatsApp when configured, otherwise email. */
export function supportHref(message: string): string {
  if (SUPPORT_WA) return `https://wa.me/${SUPPORT_WA}?text=${encodeURIComponent(message)}`
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Cerebre Plus help')}&body=${encodeURIComponent(message)}`
}
