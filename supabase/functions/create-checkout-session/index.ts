import { env, json, serveUser, stripe } from '../_shared/lib.ts'

// Pricing is undecided: until the STRIPE_PRICE_* secrets are set this returns "not available".
serveUser(async ({ tier }, user) => {
  const priceId = tier === 'toolkit' ? env('STRIPE_PRICE_TOOLKIT') : tier === 'pro' ? env('STRIPE_PRICE_PRO') : ''
  if (!priceId) return json({ error: 'This plan is not available yet.' }, 400)

  const metadata = { tier: String(tier), user_id: user.id }
  const session = await stripe().checkout.sessions.create({
    mode: 'subscription',
    line_items: [{ price: priceId, quantity: 1 }],
    client_reference_id: user.id,
    customer_email: user.email,
    metadata,
    subscription_data: { metadata },
    success_url: `${env('APP_URL')}/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env('APP_URL')}/pricing`,
    allow_promotion_codes: true,
  })
  return json({ url: session.url })
})
