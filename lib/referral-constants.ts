// Safe to import from client components (no server code in here).

/** Coins the referrer gets when a friend they invited finishes setting up their business. */
export const REFERRAL_REWARD_COINS = 20

/** Most rewarded referrals per person. Keeps the programme from being farmed. */
export const MAX_REWARDED_REFERRALS = 50

/** The code in a referral link is the first 8 characters of the person's id. */
export function referralCodeFor(userId: string): string {
  return userId.replace(/-/g, '').slice(0, 8).toUpperCase()
}
