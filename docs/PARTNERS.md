# Partner network playbook

How to bring a bank, trade association, cooperative or SME programme onto Cerebre Plus
without anyone getting stuck. Set-up takes about 10 minutes.

## What the partner gets

| They want | How it works |
|---|---|
| A branded way in | `cerebreplus.com/p/<name>` shows their logo, colour and welcome note next to ours |
| To control who joins | Open link, **invite-only** (personal codes), and/or **email-domain only** (e.g. staff or members) |
| To give their members something real | A sponsored coin pool. Every new member gets the 70 free coins **plus** a bonus the partner pays for |
| To see it working | A private results page: members, set-up rate, first-use rate, active members, top tools, weekly joins. **Totals only** |
| To protect their members | Partners never see names, emails, business details or anything members create |

## Set-up (Cerebre admin, 10 minutes)

1. **Run the migration once:** `supabase/migrations/015_partners.sql` in the Supabase SQL editor.
2. **Admin → Partners → New partner.** Fill in:
   - Name and link name (this becomes `/p/<link name>`)
   - Logo link (https image) and brand colour
   - Bonus coins per member and the sponsored pool (see "Pricing models")
   - Optional: invite-only, or allowed email domains
3. **Invite people (optional).** Paste emails from a spreadsheet, one per line (`email, name` also works).
   Tick "Email each person their link now" to send personal links, or download the CSV and let the partner send it.
4. **Send the partner two links:** the join link (for their members) and the results link (for their team).
5. **Test it yourself** with a fresh email: join link → signup → code → set-up. Check the bonus coins arrived.

## Choosing how members get in

| Situation | Setting |
|---|---|
| Public campaign (social media, branch posters, WhatsApp groups) | Open link, no restrictions |
| A bank's existing SME customers | Invite-only with CSV from the bank's relationship managers |
| Staff or association members with a company email | Allowed domains, e.g. `sterling.ng` |
| Small cohort programme (accelerator, training class) | Invite-only, 30–100 people |

An invite code works once. If someone joins by a different route, the invite stays valid for the right person.

## Pricing models (decide with each partner)

1. **Sponsored pool.** The partner buys a block of coins (e.g. 3,000). Each new member draws the bonus (e.g. 30) from it. When the pool is empty, new members still join with the standard 70 free coins. Top up any time in Admin → Partners.
2. **Free listing.** Bonus 0, pool 0. The partner just gets the branded link and results page. Good for a first pilot.
3. **Co-funded launch.** Cerebre seeds the pool for the first 100 members; the partner tops up once results look good.

Everything in the pool is tracked in the coin ledger as `partner_bonus`, so finance can reconcile it.

## Data protection (NDPR)

- The results page and database report contain **aggregates only**.
- Members see on the join page and signup page who they are joining through, and what the partner can and cannot see.
- A member can leave a partner programme by contacting support; the profile link can be cleared with
  `update profiles set partner_id = null, partner_name = null, partner_type = null where id = '<user>'`.

## What the partner is asked for

- A logo (PNG/SVG, https link) and brand colour
- A one-line headline and a short welcome note (optional; sensible defaults exist)
- Their invite list or email domain, if access is restricted
- A named contact for the pilot

## Pilot success measures (suggest these to every partner)

| Measure | Healthy first-month target |
|---|---|
| Invitations accepted | 40%+ of those invited |
| Members who set up their business | 70%+ of joiners |
| Members who create something in week 1 | 50%+ |
| Still active after 30 days | 25%+ |

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| "This invitation has ended" | The partner is switched off or past its end date. Switch on in Admin → Partners |
| Member says "invite required" | They used the open link on an invite-only partner. Send their personal link |
| No bonus coins | The pool is empty (they still joined). Add coins to the pool; past members are not back-filled automatically |
| Member joined with a different email than invited | The code still works when pasted on the join page; ask them to use the invited email next time |
| Logo does not show | The link must be `https://` and a direct image |
