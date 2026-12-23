import { useEffect } from 'react'
import { Link, Navigate, NavLink, Outlet } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { must, smallButton } from './shared'

const SECTIONS = [
  { to: '/admin', label: 'Dashboard' },
  { to: '/admin/finances', label: 'Finances' },
  { to: '/admin/messages', label: 'Messages' },
  { to: '/admin/sessions', label: 'Live classes' },
  { to: '/admin/library', label: 'Library' },
  { to: '/admin/directory', label: 'Directory' },
]

/** Owner area. The database's row security is what protects the data; this only picks what to show. */
export function AdminShell() {
  const client = useQueryClient()
  const { data: role, isLoading, error } = useQuery({
    queryKey: ['role'],
    queryFn: async () => {
      const { data } = await supabase.auth.getSession()
      if (!data.session) return null
      const profile = await must<{ role: string }>(supabase.from('profiles').select('role').eq('id', data.session.user.id).single())
      return profile.role
    },
  })

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      // Never leave the books in memory for the next person on this device
      if (event === 'SIGNED_OUT') client.clear()
    })
    return () => data.subscription.unsubscribe()
  }, [client])

  const signOut = async () => {
    await supabase.auth.signOut()
    window.location.assign(import.meta.env.VITE_DEMO ? '#/' : '/')
  }

  if (isLoading) return <div className="min-h-screen" aria-busy="true" />
  if (role === null) return <Navigate to="/login?next=/admin" replace />
  if (role !== 'admin')
    return (
      <main className="mx-auto max-w-md px-6 py-28 text-center">
        <h1 className="text-3xl">Admin portal</h1>
        <p className="mt-4 text-ink-soft">{error ? 'We couldn’t check your account. Please try again.' : 'This account doesn’t have access.'}</p>
        <Button onClick={signOut} className="mt-8">
          Sign out
        </Button>
      </main>
    )

  return (
    <div className="min-h-screen md:grid md:grid-cols-[14rem_1fr] print:block">
      <aside className="bg-forest-deep px-5 py-5 text-paper print:hidden">
        <p className="eyebrow mb-4 text-gold">Admin portal</p>
        <nav aria-label="Admin" className="flex flex-wrap gap-1 md:flex-col">
          {SECTIONS.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/admin'}
              className={({ isActive }) => cn('eyebrow whitespace-nowrap px-4 py-3 text-paper/75 hover:text-gold', isActive && 'bg-gold/15 text-gold')}
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <Link to="/" className="eyebrow mt-6 block px-4 text-paper/75 hover:text-gold">
          Home
        </Link>
        <Button variant="onDark" onClick={signOut} className={cn(smallButton, 'mt-6')}>
          Sign out
        </Button>
      </aside>
      <main className="min-w-0 px-6 py-10 md:px-10">
        <Outlet />
      </main>
    </div>
  )
}
