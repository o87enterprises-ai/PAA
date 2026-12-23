import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { dollars, toCents, today } from '@/lib/books'
import { Button } from '@/components/ui/Button'
import { Logo } from '@/components/Logo'
import { ErrorNote, Field, must, smallButton, Table, Title } from './shared'

interface Item {
  description: string
  quantity: number
  unit_cents: number
}
interface Invoice {
  id: string
  number: number
  client_name: string
  client_email: string | null
  issued_on: string
  due_on: string | null
  paid_on: string | null
  status: 'draft' | 'sent' | 'paid' | 'void'
  items: Item[]
  total_cents: number
  notes: string | null
}

const blankLine = { description: '', quantity: '1', price: '' }

function InvoiceForm({ invoice, onDone }: { invoice: Invoice | null; onDone: () => void }) {
  const client = useQueryClient()
  const [form, setForm] = useState({
    client_name: invoice?.client_name ?? '',
    client_email: invoice?.client_email ?? '',
    issued_on: invoice?.issued_on ?? today(),
    due_on: invoice?.due_on ?? '',
    notes: invoice?.notes ?? '',
  })
  const [lines, setLines] = useState(
    invoice?.items.map((i) => ({ description: i.description, quantity: String(i.quantity), price: (i.unit_cents / 100).toFixed(2) })) ?? [blankLine],
  )
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const setLine = (n: number, key: keyof typeof blankLine, value: string) =>
    setLines((all) => all.map((l, i) => (i === n ? { ...l, [key]: value } : l)))

  const save = useMutation({
    mutationFn: async () => {
      const items = lines.map((l) => {
        const unit_cents = toCents(l.price)
        const quantity = Number(l.quantity)
        if (unit_cents === null || !(quantity > 0)) throw new Error('Each line needs a quantity and a price.')
        return { description: l.description, quantity, unit_cents }
      })
      const row = { ...form, due_on: form.due_on || null, items }
      await must(invoice ? supabase.from('invoices').update(row).eq('id', invoice.id) : supabase.from('invoices').insert(row))
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['books'] })
      onDone()
    },
  })

  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault()
        save.mutate()
      }}
      className="mb-10 grid gap-6 border border-gold/40 bg-paper-warm p-6 sm:grid-cols-2"
    >
      <Field label="Client name">
        <input required value={form.client_name} onChange={set('client_name')} className="field" />
      </Field>
      <Field label="Client email">
        <input type="email" value={form.client_email} onChange={set('client_email')} className="field" />
      </Field>
      <Field label="Issue date">
        <input required type="date" value={form.issued_on} onChange={set('issued_on')} className="field" />
      </Field>
      <Field label="Due date">
        <input type="date" value={form.due_on} onChange={set('due_on')} className="field" />
      </Field>
      <div className="space-y-4 sm:col-span-2">
        {lines.map((l, n) => (
          <div key={n} className="grid grid-cols-[1fr_4rem_6rem_auto] items-end gap-3">
            <Field label="Description">
              <input required value={l.description} onChange={(e) => setLine(n, 'description', e.target.value)} className="field" />
            </Field>
            <Field label="Qty">
              <input required inputMode="decimal" value={l.quantity} onChange={(e) => setLine(n, 'quantity', e.target.value)} className="field" />
            </Field>
            <Field label="Price ($)">
              <input required inputMode="decimal" value={l.price} onChange={(e) => setLine(n, 'price', e.target.value)} className="field" />
            </Field>
            <button
              type="button"
              disabled={lines.length === 1}
              onClick={() => setLines((all) => all.filter((_, i) => i !== n))}
              className="text-link mb-3 disabled:opacity-30"
              aria-label={`Remove line ${n + 1}`}
            >
              ✕
            </button>
          </div>
        ))}
        <button type="button" onClick={() => setLines((all) => [...all, blankLine])} className="text-link">
          Add line
        </button>
      </div>
      <Field label="Notes shown on the invoice" className="sm:col-span-2">
        <input value={form.notes} onChange={set('notes')} className="field" />
      </Field>
      <div className="sm:col-span-2">
        <ErrorNote error={save.error} />
        <Button type="submit" disabled={save.isPending} className={smallButton}>
          Save invoice
        </Button>{' '}
        <Button type="button" variant="outline" onClick={onDone} className={smallButton}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

/** Printable copy: "Print" in the browser can also save it as a PDF. */
function InvoiceSheet({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  return (
    <>
      <div className="mb-6 flex gap-3 print:hidden">
        <Button onClick={() => window.print()} className={smallButton}>
          Print / save PDF
        </Button>
        <Button variant="outline" onClick={onClose} className={smallButton}>
          Back
        </Button>
      </div>
      <article className="max-w-2xl bg-white p-8 text-ink">
        <Logo />
        <h1 className="mt-8 text-3xl">Invoice #{invoice.number}</h1>
        <p className="mt-2">
          Issued {invoice.issued_on}
          {invoice.due_on && ` · Due ${invoice.due_on}`}
          {invoice.status === 'paid' && ` · PAID ${invoice.paid_on}`}
          {invoice.status === 'void' && ' · VOID'}
        </p>
        <p className="mt-6">
          Bill to: {invoice.client_name}
          {invoice.client_email && ` (${invoice.client_email})`}
        </p>
        <div className="mt-6">
          <Table head={['Description', 'Qty', 'Price', 'Amount']} empty="No lines.">
            {invoice.items.map((i, n) => (
              <tr key={n}>
                <td>{i.description}</td>
                <td>{i.quantity}</td>
                <td>{dollars(i.unit_cents)}</td>
                <td>{dollars(Math.round(i.quantity * i.unit_cents))}</td>
              </tr>
            ))}
          </Table>
        </div>
        <p className="mt-6 text-right text-2xl">Total {dollars(invoice.total_cents)}</p>
        {invoice.notes && <p className="mt-6">{invoice.notes}</p>}
      </article>
    </>
  )
}

export function Invoices() {
  const client = useQueryClient()
  const [editing, setEditing] = useState<Invoice | null | undefined>(undefined)
  const [viewing, setViewing] = useState<string | null>(null)

  const { data = [], error } = useQuery({
    queryKey: ['books', 'invoices'],
    // ponytail: newest 1000 only; page this when a small practice outgrows that
    queryFn: async () => (await must(supabase.from('invoices').select('*').order('number', { ascending: false }))) as Invoice[],
  })

  const refresh = () => client.invalidateQueries({ queryKey: ['books'] })
  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Invoice['status'] }) =>
      must(supabase.from('invoices').update({ status, paid_on: status === 'paid' ? today() : null }).eq('id', id)),
    onSuccess: refresh,
  })
  const remove = useMutation({
    mutationFn: (id: string) => must(supabase.from('invoices').delete().eq('id', id)),
    onSuccess: refresh,
  })

  const shown = data.find((i) => i.id === viewing)
  if (shown) return <InvoiceSheet invoice={shown} onClose={() => setViewing(null)} />

  const action = (label: string, run: () => void) => (
    <button onClick={run} className="text-link mr-4">
      {label}
    </button>
  )

  return (
    <>
      <Title
        action={
          <Button onClick={() => setEditing(null)} className={smallButton}>
            New invoice
          </Button>
        }
      >
        Invoices
      </Title>
      {editing !== undefined && <InvoiceForm key={editing?.id ?? 'new'} invoice={editing} onDone={() => setEditing(undefined)} />}
      <ErrorNote error={error ?? setStatus.error ?? remove.error} />
      <Table head={['#', 'Client', 'Issued', 'Total', 'Status', '']} empty="No invoices yet.">
        {data.map((i) => (
          <tr key={i.id}>
            <td>{i.number}</td>
            <td>{i.client_name}</td>
            <td>{i.issued_on}</td>
            <td>{dollars(i.total_cents)}</td>
            <td className="capitalize">{i.status}</td>
            <td>
              {action('View', () => setViewing(i.id))}
              {(i.status === 'draft' || i.status === 'sent') && action('Edit', () => setEditing(i))}
              {i.status === 'draft' && action('Mark sent', () => setStatus.mutate({ id: i.id, status: 'sent' }))}
              {(i.status === 'draft' || i.status === 'sent') && action('Mark paid', () => setStatus.mutate({ id: i.id, status: 'paid' }))}
              {i.status === 'sent' && action('Void', () => confirm(`Void invoice #${i.number}?`) && setStatus.mutate({ id: i.id, status: 'void' }))}
              {(i.status === 'paid' || i.status === 'void') && action('Reopen', () => setStatus.mutate({ id: i.id, status: 'sent' }))}
              {i.status === 'draft' && action('Delete', () => confirm(`Delete draft #${i.number}? This cannot be undone.`) && remove.mutate(i.id))}
            </td>
          </tr>
        ))}
      </Table>
    </>
  )
}
