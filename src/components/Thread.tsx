import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/Button'

interface Message {
  id: string
  from_admin: boolean
  body: string
  created_at: string
}

/** Message text with https links made clickable, so meeting links can be sent. */
function Body({ text }: { text: string }) {
  return (
    <p className="mt-1 whitespace-pre-wrap break-words">
      {text.split(/(https:\/\/[^\s]+)/).map((part, i) =>
        i % 2 ? (
          <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="text-link">
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </p>
  )
}

/** One family's conversation with the owner. Database rules decide who can read and write it. */
export function Thread({ familyId, asAdmin = false, familyName = 'Family' }: { familyId: string; asAdmin?: boolean; familyName?: string }) {
  const client = useQueryClient()
  const [text, setText] = useState('')

  const { data = [], error, isLoading } = useQuery({
    queryKey: ['thread', familyId],
    // ponytail: polling; switch to Supabase Realtime if replies need to feel instant
    refetchInterval: 15_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('messages')
        .select('id,from_admin,body,created_at')
        .eq('family_id', familyId)
        .order('created_at', { ascending: false })
        .limit(500)
      if (error) throw new Error(error.message)
      return (data as Message[]).reverse()
    },
  })

  const send = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('messages').insert({ family_id: familyId, from_admin: asAdmin, body: text.trim() } as never)
      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      setText('')
      client.invalidateQueries({ queryKey: ['thread', familyId] })
      client.invalidateQueries({ queryKey: ['admin', 'inbox'] })
    },
  })

  return (
    <div>
      {isLoading ? (
        <p className="text-ink-soft">Loading…</p>
      ) : error ? (
        <p role="alert">We couldn’t load messages. Please try again.</p>
      ) : data.length === 0 ? (
        <p className="border-t border-line py-6 text-ink-soft">No messages yet.</p>
      ) : (
        <ul className="space-y-3">
          {data.map((m) => (
            <li key={m.id} className={`max-w-[85%] border border-line p-4 ${m.from_admin === asAdmin ? 'ml-auto bg-gold/15' : 'bg-paper'}`}>
              <p className="caption text-ink-soft">
                {m.from_admin === asAdmin ? 'You' : asAdmin ? familyName : 'Parent Advocacy Alliance'} · {new Date(m.created_at).toLocaleString()}
              </p>
              <Body text={m.body} />
            </li>
          ))}
        </ul>
      )}
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          if (text.trim()) send.mutate()
        }}
        className="mt-6"
      >
        <label className="block">
          <span className="eyebrow text-ink-soft">{asAdmin ? 'Reply' : 'Your message'}</span>
          <textarea required rows={4} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} className="field mt-1" />
        </label>
        {send.error && (
          <p role="alert" className="my-3">
            {send.error.message.includes('message_limit') ? 'You’ve sent a lot of messages. Please try again in an hour.' : 'That didn’t send. Please try again.'}
          </p>
        )}
        <Button type="submit" disabled={send.isPending} className="mt-4 px-6 py-3">
          {send.isPending ? 'Sending…' : 'Send'}
        </Button>
      </form>
    </div>
  )
}
