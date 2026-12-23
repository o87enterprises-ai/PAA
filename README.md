# Parent Advocacy Alliance

React app. Backend: Supabase (database, login, files, server functions). Hosting: Render static site.
Plan and phases: `docs/superpowers/specs/2026-12-23-admin-books-design.md`.

```sh
npm install
npm run dev     # needs .env.local, see .env.example
npm test
npm run build
```

## Going live (in the owner's own accounts)

1. Create a Supabase project, then from this folder:
   ```sh
   supabase login
   supabase link --project-ref <ref>
   supabase db push
   supabase functions deploy
   supabase secrets set ANTHROPIC_API_KEY=... APP_URL=https://<your-site>
   ```
2. Supabase > Authentication > URL configuration: set the site URL and add `https://<your-site>/**`.
3. Supabase > Authentication > SMTP: add an email sender. The built-in one only emails project team
   members and allows very few messages, so customers cannot sign in without this.
4. Render: New > Blueprint from this repository (`render.yaml`), then fill in the two `VITE_SUPABASE_*` values.
5. Sign in once on the site, then make that account the admin in the Supabase SQL editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'owner@example.com';
   ```
   The admin area is at `/admin`.

## Demo to send for review

`npm run demo` writes `demo-dist/index.html`: the whole app in one file with made-up data. It opens in
a computer browser with no setup or internet, and nothing typed in it leaves that browser. It is for
reviewing the screens only; it does not test the real database rules, receipt reading or payments.

To put it on a web link instead, `npm run demo:deploy` publishes it to Cloudflare Pages (`wrangler.jsonc`) on
whichever account Wrangler is signed in to. **Anyone with the link can open it.**
`npx wrangler pages project delete paa-demo` takes it down.

## Free accounts and ads

Anyone can create a free account from the sign-in page. In `/admin`, add directory listings and library
items. Nothing in the library shows until it is marked published.

For ads, apply for Google AdSense once the site is live with real content, then:
- set `VITE_ADSENSE_CLIENT` (`ca-pub-...`) and `VITE_ADSENSE_SLOT` in Render and redeploy;
- add `public/ads.txt` with the line AdSense gives you;
- keep **Auto ads off** in AdSense, or ads can appear on crisis and admin pages.

## Stripe (when pricing is decided)

Add a webhook for `https://<ref>.supabase.co/functions/v1/stripe-webhook` with the events
`checkout.session.completed`, `invoice.paid`, `charge.refunded`, `customer.subscription.updated`,
`customer.subscription.deleted`. Then set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and the
`STRIPE_PRICE_*` secrets. Stripe's fees are not recorded automatically; add them as expenses.

## Backups

The free Supabase plan has no automatic backups and pauses after a week without traffic.
Download the CSV from Admin > Profit & loss regularly (it does not include receipt images).
