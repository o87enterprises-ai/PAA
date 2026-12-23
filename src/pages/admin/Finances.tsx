import { NavLink, Outlet } from 'react-router-dom'
import { cn } from '@/lib/cn'

const TABS = [
  { to: '/admin/finances', label: 'Profit & loss' },
  { to: '/admin/finances/income', label: 'Revenue & donations' },
  { to: '/admin/finances/expenses', label: 'Expenses' },
  { to: '/admin/finances/invoices', label: 'Invoices' },
]

/** One Finances section of the admin portal; each part of the books is a tab inside it. */
export function Finances() {
  return (
    <>
      <div className="mb-8 print:hidden">
        <p className="eyebrow mb-3 text-gold-deep">Finances</p>
        <nav aria-label="Finances" className="flex flex-wrap gap-x-6 gap-y-2 border-b border-line">
          {TABS.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end
              className={({ isActive }) =>
                cn('eyebrow -mb-px border-b-2 py-3', isActive ? 'border-forest text-forest' : 'border-transparent text-ink-soft hover:text-forest')
              }
            >
              {t.label}
            </NavLink>
          ))}
        </nav>
      </div>
      <Outlet />
    </>
  )
}
