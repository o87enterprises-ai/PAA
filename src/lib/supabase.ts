import { createClient } from '@supabase/supabase-js'
import { AUTH_KEY, demoFetch } from '@/demo/backend'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

export const supabase = import.meta.env.VITE_DEMO
  ? createClient('https://demo.invalid', 'demo', { auth: { storageKey: AUTH_KEY }, global: { fetch: demoFetch } })
  : createClient(supabaseUrl || 'http://localhost:54321', supabaseAnonKey || 'missing-anon-key')

/** Calls a Supabase Edge Function as the signed-in user, with its own error message on failure. */
export async function callFunction<T>(name: string, body: object): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body })
  if (!error) return data as T
  const detail = await (error.context as Response | undefined)?.json?.().catch(() => null)
  throw new Error(detail?.error ?? 'Something went wrong. Please try again.')
}
