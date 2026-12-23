import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { Thread } from '@/components/Thread'
import { ErrorNote, Field, must, Title } from './shared'
import { fetchInbox } from './fetchInbox'

export function Inbox() {
  const [open, setOpen] = useState('')
  const inbox = useQuery({ queryKey: ['admin', 'inbox'], queryFn: fetchInbox, refetchInterval: 30_000 })
  const accounts = useQuery({
    queryKey: ['admin', 'accounts'],
    queryFn: async () =>
      (await must(supabase.from('profiles').select('id,email,full_name').order('email'))) as { id: string; email: string; full_name: string | null }[],
  })
  const name = (id: string) => {
    const a = accounts.data?.find((x) => x.id === id)
    return a?.full_name || a?.email || 'Family'
  }

  return (
    <>
      <Title>Messages</Title>
      <ErrorNote error={inbox.error ?? accounts.error} />
      <Field label="Open a conversation with" className="mb-8 max-w-md">
        <select value={open} onChange={(e) => setOpen(e.target.value)} className="field">
          <option value="">Choose an account…</option>
          {accounts.data?.map((a) => (
            <option key={a.id} value={a.id}>
              {a.full_name || a.email}
            </option>
          ))}
        </select>
      </Field>
      {open ? (
        <>
          <button onClick={() => setOpen('')} className="text-link mb-4">
            Back to all conversations
          </button>
          <h2 className="mb-4 text-2xl">{name(open)}</h2>
          <Thread key={open} familyId={open} asAdmin familyName={name(open)} />
        </>
      ) : inbox.data?.length === 0 ? (
        <p className="border-t border-line py-6 text-ink-soft">No messages yet.</p>
      ) : (
        <ul>
          {inbox.data?.map((c) => (
            <li key={c.family_id} className="border-t border-line">
              <button onClick={() => setOpen(c.family_id)} className="w-full py-4 text-left">
                <span className="flex justify-between gap-4">
                  <strong>{name(c.family_id)}</strong>
                  <span className="caption text-ink-soft">{c.from_admin ? 'Replied' : 'Waiting for your reply'}</span>
                </span>
                <span className="block truncate text-ink-soft">{c.body}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
