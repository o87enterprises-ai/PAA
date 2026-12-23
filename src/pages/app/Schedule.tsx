import { useUpcomingSessions, when } from '@/hooks/useUpcomingSessions'
import { SectionHeading } from '@/components/SectionHeading'
import { buttonClass } from '@/components/ui/Button'

export function Schedule() {
  const { data = [], isLoading, error } = useUpcomingSessions()

  return (
    <div className="py-10">
      <SectionHeading badge="Live" title="Classes and meetings" intro="Times are shown in your own time zone." className="mb-8" />
      {isLoading ? (
        <p className="text-ink-soft">Loading…</p>
      ) : error ? (
        <p role="alert">We couldn’t load the schedule. Please try again.</p>
      ) : data.length === 0 ? (
        <p className="border-t border-line py-6 text-ink-soft">Nothing is scheduled yet.</p>
      ) : (
        data.map((s) => (
          <article key={s.id} className="border-t border-line py-6">
            <p className="caption uppercase text-gold-deep">
              {when(s)}
            </p>
            <h3 className="mt-1 text-2xl">{s.title}</h3>
            {s.description && <p className="mt-2 max-w-prose whitespace-pre-wrap text-ink-soft">{s.description}</p>}
            {s.join_url && (
              <a href={s.join_url} target="_blank" rel="noopener noreferrer" className={buttonClass('solid', 'mt-4 px-6 py-3')}>
                Join
              </a>
            )}
          </article>
        ))
      )}
    </div>
  )
}
