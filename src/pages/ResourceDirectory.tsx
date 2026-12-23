import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useSubscription } from '@/hooks/useSubscription'
import { CATEGORIES, STATES } from '@/lib/directory'
import { AdSlot } from '@/components/AdSlot'
import { buttonClass } from '@/components/ui/Button'
import { ResourceCard } from '@/components/ResourceCard'
import { Library } from '@/lib/icons'
import { PageHeader } from '@/components/PageHeader'
import type { Resource } from '@/lib/types'

export function ResourceDirectory() {
  const [state, setState] = useState('')
  const [category, setCategory] = useState('')
  const [search, setSearch] = useState('')
  const { signedIn, loading } = useSubscription()

  const { data: resources = [], isLoading, error } = useQuery({
    queryKey: ['resources', signedIn, state, category, search],
    enabled: !loading,
    queryFn: async (): Promise<Resource[]> => {
      let q = supabase.from('resources').select('*').limit(100)
      if (state) q = q.eq('state', state)
      if (category) q = q.eq('category', category)
      if (search) q = q.textSearch('name', search, { type: 'websearch' })
      const { data, error } = await q.order('is_verified', { ascending: false })
      if (error) throw error
      return (data ?? []) as Resource[]
    },
  })

  return (
    <main>
      <PageHeader
        badge="Resource Directory"
        icon={Library}
        title={
          <>
            Find resources <span className="text-gold">near you</span>
          </>
        }
        intro="Verified organizations are listed first."
      />
      <div className="mx-auto max-w-4xl px-6 py-20">

      <div className="grid gap-8 sm:grid-cols-[1fr_1fr_2fr]">
        <label className="block">
          <span className="eyebrow text-ink-soft">State</span>
          <select value={state} onChange={(e) => setState(e.target.value)} className="field mt-1">
            <option value="">All states</option>
            {STATES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="eyebrow text-ink-soft">Category</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="field mt-1">
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="eyebrow text-ink-soft">Search by name</span>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" className="field mt-1 placeholder:text-disabled" />
        </label>
      </div>

      {!loading && !signedIn && (
        <div className="mt-12 border border-gold/40 bg-paper-warm p-8 text-center">
          <h2 className="text-2xl">See the full directory with a free account</h2>
          <p className="mt-2 text-ink-soft">Crisis listings are always open to everyone.</p>
          <Link to="/login?next=/resources" className={buttonClass('solid', 'mt-6')}>
            Create free account
          </Link>
        </div>
      )}

      <div className="mt-16">
        {isLoading ? (
          <p className="text-ink-soft">Loading…</p>
        ) : error ? (
          <p role="alert" className="text-ink-soft">
            We couldn’t load resources. If you’re offline, previously viewed results may still appear.
          </p>
        ) : resources.length === 0 ? (
          <p className="border-t border-line pt-8 text-ink-soft">No resources match your filters yet.</p>
        ) : (
          resources.map((r) => <ResourceCard key={r.id} resource={r} />)
        )}
        {resources.length > 0 && !resources.some((r) => r.category === 'crisis') && <AdSlot />}
      </div>
      </div>
    </main>
  )
}
