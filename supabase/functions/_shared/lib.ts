import Stripe from 'npm:stripe@23'
import { createClient } from 'npm:@supabase/supabase-js@2'

export const env = (name: string) => Deno.env.get(name) ?? ''

// Created on first use so functions that don't need Stripe work before it is configured.
let stripeClient: Stripe | undefined
export const stripe = () => (stripeClient ??= new Stripe(env('STRIPE_SECRET_KEY')))

/** Service-role client: server only, bypasses row security. */
export const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false },
})

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: cors })

/** A POST endpoint for a signed-in user (handles CORS preflight). */
export function serveUser(handler: (body: Record<string, unknown>, user: { id: string; email?: string }) => Promise<Response>) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
    if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
    const token = req.headers.get('Authorization')?.replace(/^Bearer /, '')
    const { data, error } = await admin.auth.getUser(token ?? '')
    if (error || !data.user) return json({ error: 'Please sign in first.' }, 401)
    try {
      return await handler(await req.json(), data.user)
    } catch (e) {
      console.error(e)
      return json({ error: 'Something went wrong. Please try again.' }, 500)
    }
  })
}

export const tierByPrice = (): Record<string, 'toolkit' | 'pro'> => ({
  ...(env('STRIPE_PRICE_TOOLKIT') ? { [env('STRIPE_PRICE_TOOLKIT')]: 'toolkit' as const } : {}),
  ...(env('STRIPE_PRICE_PRO') ? { [env('STRIPE_PRICE_PRO')]: 'pro' as const } : {}),
})
