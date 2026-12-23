// In-browser stand-in for Supabase, used only by the demo build (`npm run demo`). Made-up data, kept in
// this browser. It imitates the database rules closely enough to review the screens; it enforces nothing.

export type Role = 'owner' | 'family' | 'visitor'
type Row = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

const OWNER = 'demo-owner'
const FAMILY = 'demo-family'
const DB_KEY = 'paa-demo-db'
const ROLE_KEY = 'paa-demo-role'
export const AUTH_KEY = 'paa-demo-auth'

export const role = (): Role => (localStorage.getItem(ROLE_KEY) as Role) || 'owner'
const userId = () => (role() === 'owner' ? OWNER : role() === 'family' ? FAMILY : null)
const user = () => ({ id: userId(), email: `${role()}@example.test`, aud: 'authenticated' })

export function signInAs(next: Role) {
  localStorage.setItem(ROLE_KEY, next)
  if (next === 'visitor') return localStorage.removeItem(AUTH_KEY)
  const expires_at = Math.floor(Date.now() / 1000) + 365 * 86400
  const part = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '')
  localStorage.setItem(
    AUTH_KEY,
    JSON.stringify({
      access_token: `${part({ alg: 'HS256' })}.${part({ sub: userId(), exp: expires_at })}.demo`,
      refresh_token: 'demo',
      token_type: 'bearer',
      expires_in: 365 * 86400,
      expires_at,
      user: user(),
    }),
  )
}

export function reset() {
  localStorage.removeItem(DB_KEY)
}

const day = (offset: number) => new Date(Date.now() + offset * 86400_000).toISOString()
const date = (offset: number) => day(offset).slice(0, 10)

function seed(): Record<string, Row[]> {
  return {
    profiles: [
      { id: OWNER, email: 'owner@example.test', full_name: 'Owner (demo)', role: 'admin', subscription_tier: 'free' },
      { id: FAMILY, email: 'family@example.test', full_name: 'Sample Family', role: 'customer', subscription_tier: 'free' },
    ],
    expenses: [
      { id: 'e1', spent_on: date(-2), vendor: 'Sample Office Store', amount_cents: 4218, category: 'Office supplies', payment_method: 'Visa', notes: null, receipt_path: null },
      { id: 'e2', spent_on: date(-40), vendor: 'Sample Web Host', amount_cents: 1900, category: 'Software & subscriptions', payment_method: 'Visa', notes: null, receipt_path: null },
    ],
    income: [
      { id: 'n1', received_on: date(-1), kind: 'donation', source: 'Check', payer: 'Sample Donor', amount_cents: 25000, invoice_id: null, stripe_ref: null, notes: null },
      { id: 'n2', received_on: date(-35), kind: 'revenue', source: 'Workshop', payer: 'Sample School Group', amount_cents: 60000, invoice_id: null, stripe_ref: null, notes: null },
    ],
    invoices: [
      { id: 'v1', number: 1001, client_name: 'Sample Family', client_email: 'family@example.test', issued_on: date(-5), due_on: date(9), paid_on: null, status: 'sent', items: [{ description: 'IEP meeting preparation', quantity: 2, unit_cents: 12500 }], total_cents: 25000, notes: 'Thank you' },
    ],
    resources: [
      { id: 'r1', name: '988 Suicide & Crisis Lifeline', category: 'crisis', phone: '988', description: 'Free, confidential support, 24/7.', is_verified: true, state: null, city: null },
      { id: 'r2', name: 'Example Family Resource Center', category: 'education', phone: '555-0100', description: 'A made-up listing to show how yours will look.', is_verified: true, state: 'CA', city: 'Sampletown' },
      { id: 'r3', name: 'Example Community Pantry', category: 'basic_needs', phone: '555-0101', description: 'A made-up listing.', is_verified: false, state: 'TX', city: 'Exampleville' },
    ],
    content: [
      { id: 'c1', title: 'Preparing for your first IEP meeting', category: 'IEP & 504', summary: 'A sample guide.', body: 'This is example text. Replace it with your own guide.', url: null, audience: 'public', published: true, created_at: day(-3) },
      { id: 'c2', title: 'Questions to ask your school', category: 'Your rights', summary: 'Only account holders see this sample.', body: 'Example question one\nExample question two', url: null, audience: 'members', published: true, created_at: day(-2) },
    ],
    sessions: [
      { id: 's1', title: 'Parent class: understanding 504 plans (sample)', starts_at: day(4), description: 'A made-up class to show the schedule.', join_url: 'https://example.com/meeting', audience: 'members', published: true, created_at: day(-1) },
    ],
    messages: [{ id: 'm1', family_id: FAMILY, from_admin: false, body: 'Hello, can we talk before the meeting next week?', created_at: day(-0.1) }],
  }
}

let cache: Record<string, Row[]> | null = null
const db = (): Record<string, Row[]> => (cache ??= JSON.parse(localStorage.getItem(DB_KEY) ?? 'null') ?? seed())!
const persist = () => localStorage.setItem(DB_KEY, JSON.stringify(cache))

/** What the current viewer is allowed to see, like the real row rules. */
function visible(table: string, rows: Row[]) {
  const me = userId()
  if (role() === 'owner') return rows
  if (table === 'resources') return rows.filter((r) => me || r.category === 'crisis')
  if (table === 'content' || table === 'sessions') return rows.filter((r) => r.published && (r.audience === 'public' || me))
  if (table === 'messages') return rows.filter((r) => r.family_id === me)
  if (table === 'profiles') return rows.filter((r) => r.id === me)
  return []
}

function matches(row: Row, params: URLSearchParams) {
  for (const [key, raw] of params) {
    if (['select', 'order', 'limit', 'offset', 'columns', 'on_conflict'].includes(key)) continue
    const dot = raw.indexOf('.')
    const op = raw.slice(0, dot)
    const want = raw.slice(dot + 1)
    const have = row[key]
    if (op === 'eq' && String(have) !== want) return false
    if (op === 'gte' && !(String(have) >= want)) return false
    if (op === 'lte' && !(String(have) <= want)) return false
    if (op.includes('fts') && !String(have).toLowerCase().includes(want.toLowerCase())) return false
  }
  return true
}

/** The invoice triggers: totals, and revenue kept in step with "paid". */
function afterInvoice(inv: Row) {
  inv.total_cents = (inv.items ?? []).reduce((n: number, i: Row) => n + Math.round(Number(i.quantity) * Number(i.unit_cents)), 0)
  inv.paid_on = inv.status === 'paid' ? (inv.paid_on ?? date(0)) : null
  db().income = db().income.filter((r) => r.invoice_id !== inv.id)
  if (inv.status === 'paid' && inv.total_cents)
    db().income.push({ id: crypto.randomUUID(), received_on: inv.paid_on, kind: 'revenue', source: 'Invoice', payer: inv.client_name, amount_cents: inv.total_cents, invoice_id: inv.id })
}

function summary(from: string, to: string) {
  const totals = new Map<string, Row>()
  const add = (on: string, kind: string, category: string, cents: number) => {
    if (on < from || on > to) return
    const key = `${on.slice(0, 7)}|${kind}|${category}`
    const row = totals.get(key) ?? { month: on.slice(0, 7), kind, category, total_cents: 0 }
    row.total_cents += cents
    totals.set(key, row)
  }
  for (const e of db().expenses) add(e.spent_on, 'expense', e.category, e.amount_cents)
  for (const i of db().income) add(i.received_on, i.kind, i.source, i.amount_cents)
  return [...totals.values()]
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const empty = (status = 204) => new Response(null, { status })

export async function demoFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const request = new Request(input, init)
  const url = new URL(request.url)
  const path = url.pathname
  const method = request.method

  if (path === '/auth/v1/user') return userId() ? json(user()) : json({ message: 'not signed in' }, 401)
  if (path === '/auth/v1/logout') return empty()
  if (path.startsWith('/auth/')) return json({})
  if (path === '/functions/v1/read-receipt') {
    await new Promise((r) => setTimeout(r, 700))
    return json({ vendor: 'EXAMPLE ONLY Print Shop', date: date(0), total: 18.75, category: 'Marketing', payment_method: 'Cash' })
  }
  if (path.startsWith('/functions/')) return json({ error: 'Payments are switched off in this demo.' }, 400)
  if (path.startsWith('/storage/')) return json(method === 'DELETE' ? [] : { Key: 'demo', Id: 'demo' })
  if (path === '/rest/v1/rpc/books_summary') {
    const args = await request.json()
    return json(role() === 'owner' ? summary(args.from_date, args.to_date) : [])
  }

  const table = path.split('/').pop()!
  const rows = (db()[table] ??= [])

  if (method === 'POST') {
    for (const item of [await request.json()].flat() as Row[]) {
      const row: Row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...item }
      if (table === 'invoices') row.number = Math.max(1000, ...rows.map((r) => r.number)) + 1
      rows.push(row)
      if (table === 'invoices') afterInvoice(row)
    }
    persist()
    return empty(201)
  }

  const found = visible(table, rows).filter((r) => matches(r, url.searchParams))
  if (method === 'PATCH') {
    const body = await request.json()
    for (const row of found) {
      Object.assign(row, body)
      if (table === 'invoices') afterInvoice(row)
    }
    persist()
    return empty()
  }
  if (method === 'DELETE') {
    db()[table] = rows.filter((r) => !found.includes(r))
    if (table === 'invoices') db().income = db().income.filter((i) => !found.some((f) => f.id === i.invoice_id))
    persist()
    return empty()
  }

  const order = url.searchParams.get('order')?.split(',') ?? []
  found.sort((a, b) => {
    for (const term of order) {
      const [column, direction] = term.split('.')
      if (a[column] === b[column]) continue
      return (a[column] > b[column] ? 1 : -1) * (direction === 'desc' ? -1 : 1)
    }
    return 0
  })
  if (method === 'HEAD') return new Response(null, { headers: { 'content-range': `0-0/${found.length}` } })
  const start = Number(url.searchParams.get('offset') ?? 0)
  const page = found.slice(start, start + Number(url.searchParams.get('limit') ?? 1000))
  if (request.headers.get('accept')?.includes('vnd.pgrst.object')) return page[0] ? json(page[0]) : json({ message: 'no rows' }, 406)
  return json(page)
}
