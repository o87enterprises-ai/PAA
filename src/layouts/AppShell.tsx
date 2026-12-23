import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Calendar, LayoutDashboard, MessageSquare } from '@/lib/icons'
import { supabase } from '@/lib/supabase'
import { useSubscription } from '@/hooks/useSubscription'
import { cn } from '@/lib/cn'

const SECTIONS = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/schedule', label: 'Live classes', icon: Calendar },
  { to: '/app/messages', label: 'Messages', icon: MessageSquare },
]

/** A family's own area. The owner has their own dashboard at /admin. */
export function AppShell() {
  const { signedIn, isOwner, loading } = useSubscription()
  const { pathname } = useLocation()
  if (loading) return <div className="min-h-[60vh]" aria-busy="true" />
  if (!signedIn) return <Navigate to={`/login?next=${pathname}`} replace />
  if (isOwner) return <Navigate to="/admin" replace />

  return (
    <div className="bg-paper-warm">
      <div className="mx-auto max-w-6xl px-6 pb-16 md:grid md:grid-cols-[14rem_1fr] md:gap-10 md:pt-10">
        <aside className="-mx-6 bg-forest-deep px-6 py-4 md:mx-0 md:self-start md:px-5 md:py-6">
          <p className="eyebrow mb-4 hidden text-gold md:block">Customer portal</p>
          <nav aria-label="Customer portal" className="flex flex-wrap gap-2 md:flex-col">
            {SECTIONS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'eyebrow flex items-center gap-3 whitespace-nowrap px-4 py-3 text-paper/75 transition-colors hover:text-gold',
                    isActive && 'bg-gold/15 text-gold',
                  )
                }
              >
                <Icon size={16} aria-hidden />
                {label}
              </NavLink>
            ))}
          </nav>
          <button onClick={() => supabase.auth.signOut()} className="eyebrow mt-4 px-4 text-paper/60 hover:text-gold">
            Sign out
          </button>
        </aside>
        <Outlet />
      </div>
    </div>
  )
}
