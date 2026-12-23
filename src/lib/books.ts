/** Pure bookkeeping helpers. All money is whole cents. */

export interface SummaryRow {
  month: string
  kind: 'revenue' | 'donation' | 'expense'
  category: string
  total_cents: number
}

export const dollars = (cents: number) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })

/** "1,234.50" or "$12" to cents; null if it isn't a number. */
export function toCents(input: string): number | null {
  const clean = input.replace(/[$,\s]/g, '')
  return /^-?(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(clean) ? Math.round(Number(clean) * 100) : null
}

/** Today in the user's own time zone as YYYY-MM-DD (toISOString would give the UTC day). */
export function today(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function totals(rows: SummaryRow[]) {
  const t = { revenue: 0, donation: 0, expense: 0, net: 0 }
  for (const r of rows) t[r.kind] += Number(r.total_cents)
  t.net = t.revenue + t.donation - t.expense
  return t
}

/** Sum per category (or month) for one kind, largest first. */
export function groupBy(rows: SummaryRow[], kind: SummaryRow['kind'], key: 'category' | 'month') {
  const map = new Map<string, number>()
  for (const r of rows) if (r.kind === kind) map.set(r[key], (map.get(r[key]) ?? 0) + Number(r.total_cents))
  return [...map].sort((a, b) => b[1] - a[1])
}

export function toCsv(rows: (string | number | null)[][]) {
  const cell = (v: string | number | null) => {
    let s = String(v ?? '')
    // Stop spreadsheets running text such as a vendor name as a formula
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return rows.map((r) => r.map(cell).join(',')).join('\r\n')
}
