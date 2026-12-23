import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { dollars, toCents, today } from '@/lib/books'
import { Button } from '@/components/ui/Button'
import { ErrorNote, fetchRange, Field, must, smallButton, Table, Title } from './shared'

interface Row {
  id: string
  received_on: string
  kind: 'revenue' | 'donation'
  source: string
  payer: string | null
  amount_cents: number
  stripe_ref: string | null
  invoice_id: string | null
}

const blank = () => ({ received_on: today(), kind: 'donation', source: 'Check', payer: '', amount: '', notes: '' })

export function Income() {
  const client = useQueryClient()
  const [year, setYear] = useState(today().slice(0, 4))
  const [form, setForm] = useState(blank)
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const refresh = () => client.invalidateQueries({ queryKey: ['books'] })

  const { data = [], error } = useQuery({
    queryKey: ['books', 'income', year],
    queryFn: () => fetchRange<Row>('income', 'received_on', `${year}-01-01`, `${year}-12-31`),
  })

  const save = useMutation({
    mutationFn: async () => {
      const amount_cents = toCents(form.amount)
      if (!amount_cents) throw new Error('Enter an amount such as 50.00.')
      const { amount: _, ...fields } = form
      await must(supabase.from('income').insert({ ...fields, amount_cents }))
    },
    onSuccess: () => {
      setForm(blank())
      refresh()
    },
  })

  const remove = useMutation({
    mutationFn: (id: string) => must(supabase.from('income').delete().eq('id', id)),
    onSuccess: refresh,
  })

  return (
    <>
      <Title>Revenue &amp; donations</Title>
      <p className="mb-6 text-ink-soft">Paid invoices and Stripe payments appear here by themselves. Add donations and other money received below.</p>
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          save.mutate()
        }}
        className="mb-10 grid gap-6 border border-gold/40 bg-paper-warm p-6 sm:grid-cols-3"
      >
        <Field label="Type">
          <select value={form.kind} onChange={set('kind')} className="field">
            <option value="donation">Donation</option>
            <option value="revenue">Revenue</option>
          </select>
        </Field>
        <Field label="Received by">
          <select value={form.source} onChange={set('source')} className="field">
            {['Check', 'Cash', 'Bank transfer', 'PayPal', 'Venmo / Cash App', 'Ad earnings', 'Grant', 'Other'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="From">
          <input value={form.payer} onChange={set('payer')} className="field" />
        </Field>
        <Field label="Amount ($)">
          <input required inputMode="decimal" value={form.amount} onChange={set('amount')} className="field" />
        </Field>
        <Field label="Date">
          <input required type="date" value={form.received_on} onChange={set('received_on')} className="field" />
        </Field>
        <Field label="Notes">
          <input value={form.notes} onChange={set('notes')} className="field" />
        </Field>
        <div className="sm:col-span-3">
          <ErrorNote error={save.error} />
          <Button type="submit" disabled={save.isPending} className={smallButton}>
            Add income
          </Button>
        </div>
      </form>

      <Field label="Year" className="mb-4 w-32">
        <input type="number" min="2000" max="2100" value={year} onChange={(e) => setYear(e.target.value)} className="field" />
      </Field>
      <ErrorNote error={error ?? remove.error} />
      <Table head={['Date', 'Type', 'Source', 'From', 'Amount', '']} empty="No income for this year.">
        {data.map((r) => (
          <tr key={r.id}>
            <td>{r.received_on}</td>
            <td className="capitalize">{r.kind}</td>
            <td>{r.source}</td>
            <td>{r.payer}</td>
            <td>{dollars(r.amount_cents)}</td>
            <td>
              {r.invoice_id || r.stripe_ref ? (
                <span className="caption text-ink-soft">Automatic</span>
              ) : (
                <button onClick={() => confirm(`Delete this ${dollars(r.amount_cents)} entry? This cannot be undone.`) && remove.mutate(r.id)} className="text-link">
                  Delete
                </button>
              )}
            </td>
          </tr>
        ))}
      </Table>
    </>
  )
}
