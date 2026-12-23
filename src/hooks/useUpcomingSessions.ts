import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export interface Session {
  id: string
  title: string
  starts_at: string
  description: string | null
  join_url: string | null
}

export const when = (s: Session) => new Date(s.starts_at).toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'short' })

export function useUpcomingSessions() {
  return useQuery({
    queryKey: ['sessions'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sessions')
        .select('id,title,starts_at,description,join_url')
        .eq('published', true)
        // keep a session listed for three hours after it starts
        .gte('starts_at', new Date(Date.now() - 3 * 3600_000).toISOString())
        .order('starts_at')
      if (error) throw new Error(error.message)
      return data as Session[]
    },
  })
}
