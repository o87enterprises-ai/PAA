import { test } from 'node:test'
import assert from 'node:assert/strict'
import { groupBy, toCents, toCsv, today, totals, type SummaryRow } from '../src/lib/books.ts'

test('toCents', () => {
  assert.equal(toCents('$1,234.50'), 123450)
  assert.equal(toCents('19.99'), 1999)
  assert.equal(toCents('-5'), -500)
  assert.equal(toCents('.5'), 50)
  for (const bad of ['', 'abc', '1.234', '1e3']) assert.equal(toCents(bad), null, bad)
})

test('profit and loss', () => {
  const rows: SummaryRow[] = [
    { month: '2026-01', kind: 'revenue', category: 'Invoice', total_cents: 10000 },
    { month: '2026-02', kind: 'donation', category: 'Cash', total_cents: 2500 },
    { month: '2026-01', kind: 'expense', category: 'Meals', total_cents: 1000 },
    { month: '2026-02', kind: 'expense', category: 'Meals', total_cents: 500 },
  ]
  assert.deepEqual(totals(rows), { revenue: 10000, donation: 2500, expense: 1500, net: 11000 })
  assert.deepEqual(groupBy(rows, 'expense', 'category'), [['Meals', 1500]])
})

test('csv quotes and blocks formulas, keeps negative numbers', () => {
  assert.equal(toCsv([['=1+1', 'a,"b"', -5, null]]), `'=1+1,"a,""b""",-5,`)
})

test('today is the local date', () => {
  assert.equal(today(new Date(2026, 0, 5, 23, 59)), '2026-01-05')
})
