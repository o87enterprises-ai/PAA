import type Stripe from 'npm:stripe@23'
import { admin, env, stripe, tierByPrice } from '../_shared/lib.ts'

const day = (unix: number) => new Date(unix * 1000).toISOString().slice(0, 10)
const id = (v: string | { id: string } | null) => (typeof v === 'string' ? v : (v?.id ?? null))

// supabase-js returns errors instead of throwing; throwing makes Stripe retry.
async function must(query: PromiseLike<{ error: unknown }>) {
  const { error } = await query
  if (error) throw error
}

/** Books a payment (or refund) once; stripe_ref makes retries harmless. */
const recordIncome = (stripe_ref: string, unix: number, amount_cents: number, source: string, payer: string | null) =>
  must(
    admin
      .from('income')
      .upsert({ stripe_ref, received_on: day(unix), amount_cents, source, payer, kind: 'revenue' }, { onConflict: 'stripe_ref' }),
  )

const setTierByCustomer = (customerId: string, tier: string) =>
  must(admin.from('profiles').update({ subscription_tier: tier }).eq('stripe_customer_id', customerId))

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 })

  let event: Stripe.Event
  try {
    event = await stripe().webhooks.constructEventAsync(
      await req.text(),
      req.headers.get('stripe-signature') ?? '',
      env('STRIPE_WEBHOOK_SECRET'),
    )
  } catch {
    return new Response('Invalid signature', { status: 400 })
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const s = event.data.object
        const userId = s.client_reference_id
        if (!userId) break
        if (s.mode === 'subscription') {
          const tier = s.metadata?.tier
          if (tier === 'toolkit' || tier === 'pro') {
            await must(
              admin.from('profiles').update({ subscription_tier: tier, stripe_customer_id: id(s.customer) }).eq('id', userId),
            )
          }
        } else if (s.mode === 'payment' && s.payment_status === 'paid') {
          await must(
            admin.from('orders').upsert(
              {
                user_id: userId,
                stripe_session_id: s.id,
                product_id: s.metadata?.product_id ?? null,
                amount_cents: s.amount_total,
                status: 'paid',
              },
              { onConflict: 'stripe_session_id' },
            ),
          )
          if (s.amount_total) await recordIncome(s.id, event.created, s.amount_total, 'Store sales', s.customer_details?.email ?? null)
        }
        break
      }
      // Every subscription charge, first and renewals
      case 'invoice.paid': {
        const inv = event.data.object
        if (inv.id && inv.amount_paid > 0) await recordIncome(inv.id, event.created, inv.amount_paid, 'Subscriptions', inv.customer_email)
        break
      }
      case 'charge.refunded': {
        const c = event.data.object
        // amount_refunded is the running total, so one row per charge stays correct
        await recordIncome(`refund:${c.id}`, event.created, -c.amount_refunded, 'Refunds', c.billing_details?.email ?? null)
        break
      }
      case 'customer.subscription.updated': {
        const sub = event.data.object
        const active = sub.status === 'active' || sub.status === 'trialing'
        const tier = tierByPrice()[sub.items.data[0]?.price.id ?? '']
        await setTierByCustomer(id(sub.customer)!, active && tier ? tier : 'free')
        break
      }
      case 'customer.subscription.deleted':
        await setTierByCustomer(id(event.data.object.customer)!, 'free')
        break
    }
  } catch (e) {
    console.error(e)
    return new Response('Handler error', { status: 500 })
  }

  return Response.json({ received: true })
})
