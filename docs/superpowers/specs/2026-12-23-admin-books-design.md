# Platform plan and phase 1: admin + bookkeeping

## Intent
Give the owner of Parent Advocacy Alliance an admin side to run the business and keep its books,
on free hosting, in accounts that will be hers.

## Hosting (approach chosen)
| Option | Trade-off |
|---|---|
| **Supabase backend + static site on Render** (chosen) | Already used by the app; free database, login, file storage and server functions. Free projects pause after a week without traffic, and there are no automatic backups. |
| Render web service + Render Postgres | Free service sleeps between visits and the free database expires after 30 days. |
| Cloudflare Workers + D1 | Generous free tier, but login, storage and all data code would be rewritten. |

Accounts are created later, under a separate login for her. Nothing here depends on the current owner's accounts.

## Phases
1. **Admin login, dashboard, bookkeeping** (built now)
2. Free accounts, resource library, free content, ads, paid plans
3. Classes, live sessions, messaging
4. Family-friendly redesign (logo by the project owner)

## Phase 1
- One login system (email link). `profiles.role` = `customer` or `admin`; only the database owner can grant admin.
- Books are admin-only, enforced by database row security, not just hidden in the UI.
- Expenses with receipt upload or paste; fields are filled by AI and always reviewed before saving.
- Income: revenue and donations, entered by hand; Stripe payments and refunds are recorded automatically.
- Invoices: draft, sent, paid, void. Marking one paid records the revenue. Print / save as PDF.
- Profit and loss by date range with CSV export.

Not in phase 1: emailing invoices, online invoice payment, Stripe fees, bank sync, tax filing.

## Phase 2 (built)
- Email-link sign-up creates a free account.
- Directory needs a free account; crisis listings stay public. Public submissions are turned off.
- Library managed in admin, each item public or account-only. YouTube links must be public.
- One non-personalized AdSense slot on the library and directory, free accounts only, not beside crisis content.
- Paid plans remain stubs until pricing is decided.

## Phase 3, part 1 (built)
- One written thread per family with the owner; families see only their own, messages can't be edited.
  Polls every 15 seconds (Realtime only if that feels slow). No email notification yet.
- Live sessions: title, time and a join link for any meeting service, public or account-only.
- Still waiting on the video decision: paid lessons and in-site video.

## Later phases (decided direction, not built)
- **Pricing:** undecided. Tiers stay as stubs.
- **Video:** YouTube for free videos only (its terms forbid charging for embedded video); Bunny Stream for
  paid lessons; Zoom links for live classes and meetings. Confirm before building.
- **Ads:** Google AdSense for free accounts, never on crisis content. Verse8 is a games ad kit.
