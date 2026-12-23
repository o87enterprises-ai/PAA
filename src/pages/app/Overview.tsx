import { Link } from 'react-router-dom'
import { useUpcomingSessions, when } from '@/hooks/useUpcomingSessions'
import { SectionHeading } from '@/components/SectionHeading'

const PLACES = [
  { to: '/app/messages', title: 'Messages', body: 'Write to your advocate.' },
  { to: '/library', title: 'Library', body: 'Guides, videos and help.' },
  { to: '/resources', title: 'Resource directory', body: 'Find help near you.' },
]

export function Overview() {
  const { data = [] } = useUpcomingSessions()
  return (
    <div className="py-10">
      <SectionHeading badge="Customer portal" title="Welcome back" intro="Your classes, messages and resources in one place." />

      <section className="mt-10 border border-line bg-paper p-6">
        <h2 className="text-2xl">Coming up</h2>
        {data.length === 0 ? (
          <p className="mt-3 text-ink-soft">Nothing is scheduled yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.slice(0, 3).map((s) => (
              <li key={s.id} className="py-4">
                <p className="font-serif text-lg">{s.title}</p>
                <p className="caption text-ink-soft">{when(s)}</p>
              </li>
            ))}
          </ul>
        )}
        <Link to="/app/schedule" className="eyebrow text-link mt-4 inline-block text-gold-deep">
          All classes and join links →
        </Link>
      </section>

      <ul className="mt-6 grid gap-6 sm:grid-cols-3">
        {PLACES.map((p) => (
          <li key={p.to}>
            <Link to={p.to} className="block h-full border border-line bg-paper p-6 hover:border-forest">
              <h2 className="text-xl">{p.title}</h2>
              <p className="mt-2 text-ink-soft">{p.body}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
