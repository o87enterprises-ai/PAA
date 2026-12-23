import { admin, env, json, serveUser, stripe } from '../_shared/lib.ts'

serveUser(async ({ productId }, user) => {
  if (typeof productId !== 'string') return json({ error: 'Missing productId' }, 400)

  // Price comes from the database, never from the client
  const { data: product } = await admin
    .from('products')
    .select('id,name,description,price_cents,product_type,stripe_price_id,is_active')
    .eq('id', productId)
    .single()
  if (!product || !product.is_active) return json({ error: 'Product not found' }, 404)
  if (product.product_type === 'affiliate') return json({ error: 'Not purchasable here' }, 400)

  const session = await stripe().checkout.sessions.create({
    mode: 'payment',
    line_items: [
      product.stripe_price_id
        ? { price: product.stripe_price_id, quantity: 1 }
        : {
            quantity: 1,
            price_data: {
              currency: 'usd',
              unit_amount: product.price_cents,
              product_data: { name: product.name, description: product.description ?? undefined },
            },
          },
    ],
    client_reference_id: user.id,
    customer_email: user.email,
    metadata: { product_id: product.id, user_id: user.id },
    ...(product.product_type === 'pod' ? { shipping_address_collection: { allowed_countries: ['US' as const] } } : {}),
    success_url: `${env('APP_URL')}/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env('APP_URL')}/marketplace`,
  })
  return json({ url: session.url })
})
