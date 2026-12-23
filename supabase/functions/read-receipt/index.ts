import Anthropic from 'npm:@anthropic-ai/sdk'
import { admin, env, json, serveUser } from '../_shared/lib.ts'
import { EXPENSE_CATEGORIES } from '../_shared/categories.ts'

// Set the RECEIPT_MODEL secret to "claude-haiku-5-5" to cut cost; compare accuracy on real receipts first.
const MODEL = env('RECEIPT_MODEL') || 'claude-opus-5-6'
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const

const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['vendor', 'date', 'total', 'category', 'payment_method'],
  properties: {
    vendor: { type: 'string', description: 'Business name, or empty if unreadable' },
    date: { type: 'string', description: 'Purchase date as YYYY-MM-DD, or empty if unreadable' },
    total: { type: 'number', description: 'Grand total paid in dollars, or 0 if unreadable' },
    category: { type: 'string', enum: EXPENSE_CATEGORIES },
    payment_method: { type: 'string', description: 'e.g. Visa, Cash, or empty. Never include card numbers.' },
  },
}

serveUser(async ({ data, mediaType }, user) => {
  const { data: profile } = await admin.from('profiles').select('role').eq('id', user.id).single()
  if (profile?.role !== 'admin') return json({ error: 'Admins only.' }, 403)
  if (!env('ANTHROPIC_API_KEY')) return json({ error: 'Receipt reading is not set up yet. Enter the details by hand.' }, 503)
  if (typeof data !== 'string' || data.length > 7_000_000) return json({ error: 'That file is too large.' }, 400)

  const imageType = IMAGE_TYPES.find((t) => t === mediaType)
  if (!imageType && mediaType !== 'application/pdf') return json({ error: 'Use a photo, screenshot or PDF.' }, 400)

  const response = await new Anthropic().beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    // Retries on another model if a safety check declines the request
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { format: { type: 'json_schema', schema } },
    messages: [
      {
        role: 'user',
        content: [
          imageType
            ? { type: 'image', source: { type: 'base64', media_type: imageType, data } }
            : { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data } },
          { type: 'text', text: 'Read this expense receipt. Leave a field empty rather than guessing.' },
        ],
      },
    ],
  })

  const text = response.content.find((b) => b.type === 'text')
  if (response.stop_reason !== 'end_turn' || !text) return json({ error: 'Could not read that receipt. Enter it by hand.' }, 422)
  return json(JSON.parse(text.text))
})
