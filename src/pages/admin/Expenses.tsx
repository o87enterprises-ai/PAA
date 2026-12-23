import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { callFunction, supabase } from '@/lib/supabase'
import { dollars, toCents, today } from '@/lib/books'
import { Button } from '@/components/ui/Button'
import { EXPENSE_CATEGORIES } from '../../../supabase/functions/_shared/categories.ts'
import { ErrorNote, fetchRange, Field, must, smallButton, Table, Title } from './shared'
import { prepareReceipt, toBase64 } from './receipt'

interface Expense {
  id: string
  spent_on: string
  vendor: string
  amount_cents: number
  category: string
  payment_method: string | null
  notes: string | null
  receipt_path: string | null
}

const blank = () => ({ spent_on: today(), vendor: '', amount: '', category: 'Other', payment_method: '', notes: '' })

function ExpenseForm({ expense, onDone }: { expense: Expense | null; onDone: () => void }) {
  const client = useQueryClient()
  const [form, setForm] = useState(() =>
    expense
      ? {
          spent_on: expense.spent_on,
          vendor: expense.vendor,
          amount: (expense.amount_cents / 100).toFixed(2),
          category: expense.category,
          payment_method: expense.payment_method ?? '',
          notes: expense.notes ?? '',
        }
      : blank(),
  )
  const [receipt, setReceipt] = useState<Blob | null>(null)
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const read = useMutation({
    mutationFn: async (file: File) => {
      const blob = await prepareReceipt(file)
      setReceipt(blob) // keep the image even if reading it fails
      return callFunction<{ vendor: string; date: string; total: number; category: string; payment_method: string }>('read-receipt', {
        data: await toBase64(blob),
        mediaType: blob.type,
      })
    },
    onSuccess: (r) =>
      setForm((f) => ({
        ...f,
        vendor: r.vendor || f.vendor,
        spent_on: /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : f.spent_on,
        amount: r.total ? r.total.toFixed(2) : f.amount,
        category: r.category,
        payment_method: r.payment_method || f.payment_method,
      })),
  })

  // Paste a screenshot anywhere on the page
  const { mutate } = read
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = e.clipboardData?.files[0]
      if (file) mutate(file)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [mutate])

  const save = useMutation({
    mutationFn: async () => {
      const amount_cents = toCents(form.amount)
      if (!amount_cents) throw new Error('Enter an amount such as 24.99.')
      let receipt_path = expense?.receipt_path ?? null
      if (receipt) {
        const path = `${form.spent_on.slice(0, 4)}/${crypto.randomUUID()}.${receipt.type === 'application/pdf' ? 'pdf' : 'jpg'}`
        await must(supabase.storage.from('receipts').upload(path, receipt, { contentType: receipt.type }))
        receipt_path = path
      }
      const { amount: _, ...fields } = form
      const row = { ...fields, amount_cents, receipt_path }
      await must(expense ? supabase.from('expenses').update(row).eq('id', expense.id) : supabase.from('expenses').insert(row))
      if (receipt && expense?.receipt_path) await supabase.storage.from('receipts').remove([expense.receipt_path])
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
      <Field label="Receipt: choose a photo or PDF, or paste a screenshot" className="sm:col-span-2">
        <input
          type="file"
          accept="image/*,application/pdf"
          onChange={(e) => e.target.files?.[0] && read.mutate(e.target.files[0])}
          className="field mt-1"
        />
      </Field>
      <p role="status" className="sm:col-span-2">
        {read.isPending ? 'Reading the receipt…' : read.isSuccess ? 'Filled in from the receipt. Please check it before saving.' : receipt ? 'Receipt attached.' : ''}
      </p>
      <div className="sm:col-span-2">
        <ErrorNote error={read.error} />
      </div>
      <Field label="Vendor">
        <input required value={form.vendor} onChange={set('vendor')} className="field" />
      </Field>
      <Field label="Amount ($)">
        <input required inputMode="decimal" value={form.amount} onChange={set('amount')} className="field" />
      </Field>
      <Field label="Date">
        <input required type="date" value={form.spent_on} onChange={set('spent_on')} className="field" />
      </Field>
      <Field label="Category">
        <select value={form.category} onChange={set('category')} className="field">
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </Field>
      <Field label="Paid with">
        <input value={form.payment_method} onChange={set('payment_method')} className="field" />
      </Field>
      <Field label="Notes">
        <input value={form.notes} onChange={set('notes')} className="field" />
      </Field>
      <div className="sm:col-span-2">
        <ErrorNote error={save.error} />
        <Button type="submit" disabled={save.isPending || read.isPending} className={smallButton}>
          {save.isPending ? 'Saving…' : 'Save expense'}
        </Button>{' '}
        <Button type="button" variant="outline" onClick={onDone} className={smallButton}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

export function Expenses() {
  const client = useQueryClient()
  const [year, setYear] = useState(today().slice(0, 4))
  // undefined = closed, null = new expense
  const [editing, setEditing] = useState<Expense | null | undefined>(undefined)

  const { data = [], error } = useQuery({
    queryKey: ['books', 'expenses', year],
    queryFn: () => fetchRange<Expense>('expenses', 'spent_on', `${year}-01-01`, `${year}-12-31`),
  })

  const remove = useMutation({
    mutationFn: async (x: Expense) => {
      await must(supabase.from('expenses').delete().eq('id', x.id))
      if (x.receipt_path) await supabase.storage.from('receipts').remove([x.receipt_path])
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['books'] }),
  })

  async function viewReceipt(path: string) {
    if (import.meta.env.VITE_DEMO) return alert('Receipt pictures aren’t kept in the demo. The real site stores them.')
    const tab = window.open('', '_blank') // opened now so it isn't blocked as a pop-up
    const { data } = await supabase.storage.from('receipts').createSignedUrl(path, 300)
    if (tab && data) tab.location.href = data.signedUrl
    else tab?.close()
  }

  return (
    <>
      <Title
        action={
          <Button onClick={() => setEditing(null)} className={smallButton}>
            Add expense
          </Button>
        }
      >
        Expenses
      </Title>
      {editing !== undefined && <ExpenseForm key={editing?.id ?? 'new'} expense={editing} onDone={() => setEditing(undefined)} />}
      <Field label="Year" className="mb-4 w-32">
        <input type="number" min="2000" max="2100" value={year} onChange={(e) => setYear(e.target.value)} className="field" />
      </Field>
      <ErrorNote error={error ?? remove.error} />
      <p className="mb-4">Total: {dollars(data.reduce((n, x) => n + x.amount_cents, 0))}</p>
      <Table head={['Date', 'Vendor', 'Category', 'Amount', '']} empty="No expenses for this year.">
        {data.map((x) => (
          <tr key={x.id}>
            <td>{x.spent_on}</td>
            <td>{x.vendor}</td>
            <td>{x.category}</td>
            <td>{dollars(x.amount_cents)}</td>
            <td className="whitespace-nowrap">
              {x.receipt_path && (
                <button onClick={() => viewReceipt(x.receipt_path!)} className="text-link mr-4">
                  Receipt
                </button>
              )}
              <button onClick={() => setEditing(x)} className="text-link mr-4">
                Edit
              </button>
              <button onClick={() => confirm(`Delete the ${x.vendor} expense? This cannot be undone.`) && remove.mutate(x)} className="text-link">
                Delete
              </button>
            </td>
          </tr>
        ))}
      </Table>
    </>
  )
}
