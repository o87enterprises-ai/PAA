import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { youtubeId } from '@/lib/youtube'
import { useSubscription } from '@/hooks/useSubscription'
import { BookOpen } from '@/lib/icons'
import { PageHeader } from '@/components/PageHeader'
import { AdSlot } from '@/components/AdSlot'
import { buttonClass } from '@/components/ui/Button'

interface Item {
  id: string
  title: string
  category: string
  summary: string | null
  body: string | null
  url: string | null
}

export function Library() {
  const { signedIn, loading } = useSubscription()
  const { data: items = [], isLoading, error } = useQuery({
    queryKey: ['library', signedIn],
    enabled: !loading,
    queryFn: async (): Promise<Item[]> => {
      const { data, error } = await supabase
        .from('content')
        .select('id,title,category,summary,body,url')
        .eq('published', true)
        .order('category')
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as Item[]
    },
  })

  return (
    <main>
      <PageHeader badge="Free Library" icon={BookOpen} title="Guides, videos and help" intro="Plain-language information for parents and caregivers." />
      <div className="mx-auto max-w-4xl px-6 py-20">
        {!loading && !signedIn && (
          <div className="mb-12 border border-gold/40 bg-paper-warm p-8 text-center">
            <h2 className="text-2xl">There’s more with a free account</h2>
            <p className="mt-2 text-ink-soft">The full library and resource directory, at no cost.</p>
            <Link to="/login?next=/library" className={buttonClass('solid', 'mt-6')}>
              Create free account
            </Link>
          </div>
        )}
        {isLoading || loading ? (
          <p className="text-ink-soft">Loading…</p>
        ) : error ? (
          <p role="alert">We couldn’t load the library. Please try again.</p>
        ) : items.length === 0 ? (
          <p className="border-t border-line pt-8 text-ink-soft">New material is coming soon.</p>
        ) : (
          items.map((item) => {
            const video = item.url ? youtubeId(item.url) : null
            return (
              <article key={item.id} className="border-t border-line py-8">
                <p className="caption uppercase text-gold-deep">{item.category}</p>
                <h2 className="mt-1 text-2xl">{item.title}</h2>
                {item.summary && <p className="mt-2 text-ink-soft">{item.summary}</p>}
                {video && (
                  <iframe
                    className="mt-5 aspect-video w-full"
                    src={`https://www.youtube-nocookie.com/embed/${video}`}
                    title={item.title}
                    loading="lazy"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="encrypted-media; picture-in-picture; fullscreen"
                    allowFullScreen
                  />
                )}
                {item.body && (
                  <details className="mt-4">
                    <summary className="eyebrow cursor-pointer">Read</summary>
                    <p className="mt-4 max-w-prose whitespace-pre-wrap">{item.body}</p>
                  </details>
                )}
                {item.url && !video && (
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="eyebrow text-link mt-5 inline-block">
                    Open
                  </a>
                )}
              </article>
            )
          })
        )}
        {!items.some((i) => /crisis/i.test(i.category)) && items.length > 0 && <AdSlot />}
      </div>
    </main>
  )
}
