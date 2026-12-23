import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { dollars, today, totals, type SummaryRow } from '@/lib/books'
import { ErrorNote, must, Table, Title } from './shared'
import { fetchInbox } from './fetchInbox'

const TIERS = ['free', 'toolkit', 'pro', 'done_for_you']

export function Dashboard() {
  const year = today().slice(0, 4)
  const month = today().slice(0, 7)
  const { data, error } = useQuery({
    queryKey: ['books', 'dashboard', year],
    queryFn: async () => {
      const [summary, open, members] = await Promise.all([
        must(supabase.rpc('books_summary', { from_date: `${year}-01-01`, to_date: `${year}-12-31` })),
        must(supabase.from('invoices').select('id,number,client_name,due_on,total_cents').eq('status', 'sent').order('due_on')),
        Promise.all(
          TIERS.map(async (tier) => {
            const { count, error } = await supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('subscription_tier', tier)
            if (error) throw new Error(error.message)
            return [tier, count ?? 0] as const
          }),
        ),
      ])
      return { summary: summary as SummaryRow[], open, members }
    },
  })

  const inbox = useQuery({ queryKey: ['admin', 'inbox'], queryFn: fetchInbox })
  const waiting = inbox.data?.filter((c) => !c.from_admin).length ?? 0

  if (!data) return <ErrorNote error={error} />

  const cards = [
    { label: 'This month', t: totals(data.summary.filter((r) => r.month === month)) },
    { label: `${year} so far`, t: totals(data.summary) },
  ]

  return (
    <>
      <Title>Dashboard</Title>
      {waiting > 0 && (
        <p className="mb-6 border border-gold bg-paper-warm p-4">
          <Link to="/admin/messages" className="text-link">
            {waiting === 1 ? '1 family is' : `${waiting} families are`} waiting for your reply
          </Link>
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        {cards.map(({ label, t }) => (
          <section key={label} className="border border-gold/40 bg-paper-warm p-6">
            <h2 className="eyebrow text-gold-deep">{label}</h2>
            <p className="mt-3 text-4xl">{dollars(t.net)}</p>
            <p className="caption text-ink-soft">{t.net < 0 ? 'Loss' : 'Profit'}</p>
            <dl className="mt-4 grid grid-cols-3 gap-2">
              {(
                [
                  ['Revenue', t.revenue],
                  ['Donations', t.donation],
                  ['Expenses', t.expense],
                ] as const
              ).map(([name, cents]) => (
                <div key={name}>
                  <dt className="caption text-ink-soft">{name}</dt>
                  <dd>{dollars(cents)}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      <p className="mt-4">
        <Link to="/admin/finances" className="text-link">
          Open Finances
        </Link>
      </p>

      <h2 className="mb-4 mt-12 text-2xl">Waiting to be paid</h2>
      <Table head={['Invoice', 'Client', 'Due', 'Amount']} empty="No unpaid invoices.">
        {data.open.map((i) => (
          <tr key={i.id}>
            <td>
              <Link to="/admin/finances/invoices" className="text-link">
                #{i.number}
              </Link>
            </td>
            <td>{i.client_name}</td>
            <td>
              {i.due_on ?? '—'} {i.due_on && i.due_on < today() && <strong>(overdue)</strong>}
            </td>
            <td>{dollars(i.total_cents)}</td>
          </tr>
        ))}
      </Table>

      <h2 className="mb-4 mt-12 text-2xl">Accounts by plan</h2>
      <dl className="flex flex-wrap gap-8">
        {data.members.map(([tier, count]) => (
          <div key={tier}>
            <dt className="caption capitalize text-ink-soft">{tier.replace(/_/g, ' ')}</dt>
            <dd className="text-2xl">{count}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}
