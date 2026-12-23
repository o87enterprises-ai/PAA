import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { dollars, groupBy, toCsv, today, totals, type SummaryRow } from '@/lib/books'
import { Button } from '@/components/ui/Button'
import { ErrorNote, fetchRange, Field, must, smallButton, Table, Title } from './shared'

interface Entry {
  spent_on: string
  received_on: string
  vendor: string
  payer: string | null
  category: string
  source: string
  kind: string
  amount_cents: number
  notes: string | null
}

export function Reports() {
  const [from, setFrom] = useState(`${today().slice(0, 4)}-01-01`)
  const [to, setTo] = useState(today())

  const { data: rows = [], error } = useQuery({
    queryKey: ['books', 'report', from, to],
    enabled: !!from && !!to,
    queryFn: async () => (await must(supabase.rpc('books_summary', { from_date: from, to_date: to }))) as SummaryRow[],
  })
  const t = totals(rows)
  const months = [...new Set(rows.map((r) => r.month))].sort().reverse()

  const download = useMutation({
    mutationFn: async () => {
      const [expenses, income] = await Promise.all([
        fetchRange<Entry>('expenses', 'spent_on', from, to),
        fetchRange<Entry>('income', 'received_on', from, to),
      ])
      const csv = toCsv([
        ['Date', 'Type', 'Category', 'Name', 'Amount', 'Notes'],
        ...expenses.map((x) => [x.spent_on, 'expense', x.category, x.vendor, x.amount_cents / 100, x.notes]),
        ...income.map((x) => [x.received_on, x.kind, x.source, x.payer, x.amount_cents / 100, x.notes]),
      ])
      const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv' }))
      const a = Object.assign(document.createElement('a'), { href: url, download: `paa-books-${from}-to-${to}.csv` })
      a.click()
      URL.revokeObjectURL(url)
    },
  })

  return (
    <>
      <Title
        action={
          <div className="flex gap-3">
            <Button onClick={() => download.mutate()} disabled={download.isPending} className={smallButton}>
              Download CSV
            </Button>
            <Button variant="outline" onClick={() => window.print()} className={smallButton}>
              Print
            </Button>
          </div>
        }
      >
        Profit &amp; loss
      </Title>
      <div className="mb-8 flex flex-wrap gap-6 print:hidden">
        <Field label="From">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="field" />
        </Field>
        <Field label="To">
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="field" />
        </Field>
      </div>
      <ErrorNote error={error ?? download.error} />
      <h2 className="mb-6 text-2xl">
        {from} to {to}
      </h2>
      {(
        [
          ['Revenue', 'revenue'],
          ['Donations', 'donation'],
          ['Expenses', 'expense'],
        ] as const
      ).map(([label, kind]) => (
        <section key={kind} className="mb-8 max-w-xl">
          <h3 className="mb-2 flex justify-between text-xl">
            <span>{label}</span>
            <span>{dollars(t[kind])}</span>
          </h3>
          <Table head={['Category', 'Amount']} empty="Nothing in this period.">
            {groupBy(rows, kind, 'category').map(([name, cents]) => (
              <tr key={name}>
                <td>{name}</td>
                <td className="text-right">{dollars(cents)}</td>
              </tr>
            ))}
          </Table>
        </section>
      ))}
      <p className="flex max-w-xl justify-between border-t-2 border-ink pt-4 text-2xl">
        <span>Net {t.net < 0 ? 'loss' : 'profit'}</span>
        <span>{dollars(t.net)}</span>
      </p>

      <h2 className="mb-4 mt-12 text-2xl">Month by month</h2>
      <Table head={['Month', 'Revenue', 'Donations', 'Expenses', 'Profit / loss']} empty="Nothing in this period.">
        {months.map((m) => {
          const x = totals(rows.filter((r) => r.month === m))
          return (
            <tr key={m}>
              <td>{m}</td>
              <td>{dollars(x.revenue)}</td>
              <td>{dollars(x.donation)}</td>
              <td>{dollars(x.expense)}</td>
              <td>{dollars(x.net)}</td>
            </tr>
          )
        })}
      </Table>
    </>
  )
}
