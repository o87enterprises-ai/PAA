import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/Button'
import { ErrorNote, Field, must, smallButton, Table, Title } from './shared'

export interface FieldSpec {
  key: string
  label: string
  type?: 'text' | 'email' | 'url' | 'textarea' | 'checkbox' | 'datetime-local'
  options?: { value: string; label: string }[]
  /** Free text with these as suggestions. */
  suggestions?: string[]
  required?: boolean
  wide?: boolean
}

type Row = Record<string, string | boolean | null> & { id: string }

interface Props {
  table: 'content' | 'resources' | 'sessions'
  title: string
  intro: string
  noun: string
  fields: FieldSpec[]
  columns: { head: string; show: (row: Row) => string }[]
  /** Database constraint name to a sentence the owner can act on. */
  errors?: Record<string, string>
}

/** A stored timestamp as the local "YYYY-MM-DDTHH:mm" a datetime-local input expects. */
const localInput = (iso: string) => {
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

const initial = (f: FieldSpec) => (f.type === 'checkbox' ? false : (f.options?.[0].value ?? ''))

function RecordForm({ row, onDone, table, fields, noun, errors = {} }: Props & { row: Row | null; onDone: () => void }) {
  const client = useQueryClient()
  const [form, setForm] = useState<Record<string, string | boolean>>(() =>
    Object.fromEntries(fields.map((f) => [f.key, row ? (f.type === 'datetime-local' && row[f.key] ? localInput(String(row[f.key])) : (row[f.key] ?? (f.type === 'checkbox' ? false : ''))) : initial(f)])),
  )

  const save = useMutation({
    mutationFn: async () => {
      // Empty text is stored as null so optional columns stay empty
      const values = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, typeof v === 'string' ? v.trim() || null : v]))
      for (const f of fields) if (f.type === 'datetime-local' && values[f.key]) values[f.key] = new Date(String(values[f.key])).toISOString()
      await must(row ? supabase.from(table).update(values as never).eq('id', row.id) : supabase.from(table).insert(values as never))
    },
    onSuccess: () => {
      client.invalidateQueries()
      onDone()
    },
  })
  const known = save.error && Object.entries(errors).find(([name]) => save.error.message.includes(name))?.[1]

  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault()
        save.mutate()
      }}
      className="mb-10 grid gap-6 border border-gold/40 bg-paper-warm p-6 sm:grid-cols-2"
    >
      {fields.map((f) => {
        const value = form[f.key]
        const set = (v: string | boolean) => setForm((all) => ({ ...all, [f.key]: v }))
        if (f.type === 'checkbox')
          return (
            <label key={f.key} className="flex items-center gap-3 self-end py-2">
              <input type="checkbox" checked={value === true} onChange={(e) => set(e.target.checked)} />
              <span>{f.label}</span>
            </label>
          )
        const common = { required: f.required, value: String(value), className: 'field' }
        return (
          <Field key={f.key} label={f.label} className={f.wide ? 'sm:col-span-2' : ''}>
            {f.options ? (
              <select {...common} onChange={(e) => set(e.target.value)}>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : f.type === 'textarea' ? (
              <textarea {...common} rows={6} onChange={(e) => set(e.target.value)} />
            ) : (
              <>
                <input {...common} type={f.type ?? 'text'} list={f.suggestions && `${f.key}-list`} onChange={(e) => set(e.target.value)} />
                {f.suggestions && (
                  <datalist id={`${f.key}-list`}>
                    {f.suggestions.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                )}
              </>
            )}
          </Field>
        )
      })}
      <div className="sm:col-span-2">
        <ErrorNote error={known ?? save.error} />
        <Button type="submit" disabled={save.isPending} className={smallButton}>
          Save {noun}
        </Button>{' '}
        <Button type="button" variant="outline" onClick={onDone} className={smallButton}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

/** List, add, edit and delete for a simple table. */
export function Records(props: Props) {
  const { table, title, intro, noun, columns } = props
  const client = useQueryClient()
  const [editing, setEditing] = useState<Row | null | undefined>(undefined)
  const [search, setSearch] = useState('')

  const { data = [], error } = useQuery({
    queryKey: ['admin', table],
    // ponytail: newest 1000 only; page or search on the server if a list outgrows that
    queryFn: async () => (await must(supabase.from(table).select('*').order('created_at', { ascending: false }))) as Row[],
  })
  const remove = useMutation({
    mutationFn: (id: string) => must(supabase.from(table).delete().eq('id', id)),
    onSuccess: () => client.invalidateQueries(),
  })

  const name = (r: Row) => String(r.title ?? r.name)
  const shown = data.filter((r) => name(r).toLowerCase().includes(search.toLowerCase()))

  return (
    <>
      <Title
        action={
          <Button onClick={() => setEditing(null)} className={smallButton}>
            Add {noun}
          </Button>
        }
      >
        {title}
      </Title>
      <p className="mb-6 text-ink-soft">{intro}</p>
      {editing !== undefined && <RecordForm key={editing?.id ?? 'new'} {...props} row={editing} onDone={() => setEditing(undefined)} />}
      <Field label="Search" className="mb-4 max-w-xs">
        <input value={search} onChange={(e) => setSearch(e.target.value)} className="field" />
      </Field>
      <ErrorNote error={error ?? remove.error} />
      <Table head={[...columns.map((c) => c.head), '']} empty="Nothing here yet.">
        {shown.map((r) => (
          <tr key={r.id}>
            {columns.map((c) => (
              <td key={c.head}>{c.show(r)}</td>
            ))}
            <td className="whitespace-nowrap">
              <button onClick={() => setEditing(r)} className="text-link mr-4">
                Edit
              </button>
              <button onClick={() => confirm(`Delete "${name(r)}"? This cannot be undone.`) && remove.mutate(r.id)} className="text-link">
                Delete
              </button>
            </td>
          </tr>
        ))}
      </Table>
    </>
  )
}
