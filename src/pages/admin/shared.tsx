import type { ReactNode } from 'react'
import { supabase } from '@/lib/supabase'

/** Unwraps a Supabase response so react-query sees failures as errors. */
export async function must<T>(query: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data as T
}

/** All rows of a table within a date range (the API returns at most 1000 per request). */
export async function fetchRange<T>(table: 'expenses' | 'income', dateColumn: string, from: string, to: string): Promise<T[]> {
  const all: T[] = []
  for (let start = 0; ; start += 1000) {
    const page = await must(
      supabase
        .from(table)
        .select('*')
        .gte(dateColumn, from)
        .lte(dateColumn, to)
        .order(dateColumn, { ascending: false })
        .order('id')
        .range(start, start + 999),
    )
    all.push(...(page as T[]))
    if (page.length < 1000) return all
  }
}

export const smallButton = 'px-4 py-2'

export function Title({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4 print:hidden">
      <h1 className="text-4xl">{children}</h1>
      {action}
    </div>
  )
}

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className ?? ''}`}>
      <span className="eyebrow text-ink-soft">{label}</span>
      {children}
    </label>
  )
}

export function ErrorNote({ error }: { error: unknown }) {
  return error ? (
    <p role="alert" className="my-4 border border-gold bg-paper-warm p-4">
      {error instanceof Error ? error.message : String(error)}
    </p>
  ) : null
}

export function Table({ head, children, empty }: { head: string[]; children: ReactNode[]; empty: string }) {
  if (children.length === 0) return <p className="border-t border-line py-6 text-ink-soft">{empty}</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-line">
            {head.map((h) => (
              <th key={h} className="eyebrow py-3 pr-4 text-ink-soft">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td]:border-b [&_td]:border-line [&_td]:py-3 [&_td]:pr-4">{children}</tbody>
      </table>
    </div>
  )
}
