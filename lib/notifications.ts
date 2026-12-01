// /lib/notifications.ts
// Server-side helper for in-app notifications (the bell in the top bar).
// Uses the admin client, so call it from API routes and webhooks only.
//
// The notifications table has: user_id, type (enum), title, message, icon,
// action_url, action_label, is_read, metadata. Earlier code wrote to columns
// that don't exist (payload, read) and to enum values that don't exist, so
// nothing was ever saved. Keep to these types.

import { createAdminClient } from '@/lib/supabase/admin'

export type NotificationType =
  | 'coin_low'
  | 'coin_topup'
  | 'generation_complete'
  | 'milestone'
  | 'referral_earned'
  | 'welcome'
  | 'system'

export interface NotifyInput {
  type:         NotificationType
  title:        string
  message:      string
  icon?:        string
  actionUrl?:   string
  actionLabel?: string
  metadata?:    Record<string, unknown>
}

/** Never throws. A failed notification must not break a payment or a generation. */
export async function notify(userId: string, input: NotifyInput): Promise<boolean> {
  try {
    const { error } = await (createAdminClient() as any).from('notifications').insert({
      user_id:      userId,
      type:         input.type,
      title:        input.title,
      message:      input.message,
      icon:         input.icon ?? null,
      action_url:   input.actionUrl ?? null,
      action_label: input.actionLabel ?? null,
      metadata:     input.metadata ?? {},
      is_read:      false,
    })
    if (error) {
      console.error('[notify] insert failed:', error.message)
      return false
    }
    return true
  } catch (e: any) {
    console.error('[notify] unexpected error:', e?.message ?? e)
    return false
  }
}
