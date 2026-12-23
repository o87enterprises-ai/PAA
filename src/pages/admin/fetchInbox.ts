import { supabase } from '@/lib/supabase'
import { must } from './shared'

export interface Latest {
  family_id: string
  from_admin: boolean
  body: string
  created_at: string
}

/** The newest message of each conversation, newest first. */
export async function fetchInbox(): Promise<Latest[]> {
  // ponytail: looks at the newest 1000 messages; move to a database view if conversations outgrow that
  const rows = (await must(
    supabase.from('messages').select('family_id,from_admin,body,created_at').order('created_at', { ascending: false }).limit(1000),
  )) as Latest[]
  const seen = new Map<string, Latest>()
  for (const m of rows) if (!seen.has(m.family_id)) seen.set(m.family_id, m)
  return [...seen.values()]
}
