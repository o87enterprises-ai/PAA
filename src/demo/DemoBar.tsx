import { useState } from 'react'
import { reset, role, signInAs, type Role } from './backend'

const VIEWS: { role: Role; label: string; start: string }[] = [
  { role: 'visitor', label: 'Visitor', start: '#/' },
  { role: 'family', label: 'Customer', start: '#/app' },
  { role: 'owner', label: 'Admin', start: '#/admin' },
]

function go(hash: string) {
  location.hash = hash
  location.reload()
}

/** Floating switcher so a reviewer can see each side of the app without signing in. */
export function DemoBar() {
  // starts folded on phones so it doesn't cover forms
  const [open, setOpen] = useState(() => window.innerWidth >= 768)
  return (
    <div className="fixed bottom-20 right-3 z-[100] max-w-[18rem] border-2 border-gold bg-forest-night p-3 text-paper shadow-xl md:bottom-3 print:hidden">
      <button onClick={() => setOpen((o) => !o)} className="eyebrow flex w-full justify-between gap-4 text-gold" aria-expanded={open}>
        Demo · made-up data <span>{open ? 'Hide' : 'Show'}</span>
      </button>
      {open && (
        <>
          <p className="caption mt-3">View as</p>
          <div className="mt-1 flex gap-2">
            {VIEWS.map((v) => (
              <button
                key={v.role}
                onClick={() => {
                  signInAs(v.role)
                  go(v.start)
                }}
                className={`eyebrow border px-2 py-2 ${role() === v.role ? 'border-gold bg-gold text-forest-night' : 'border-paper/40'}`}
              >
                {v.label}
              </button>
            ))}
          </div>
          <p className="caption mt-2">
            Nothing is real or sent anywhere. The receipt reader returns an example, and payments are off.{' '}
            <button
              onClick={() => {
                reset()
                go(location.hash)
              }}
              className="underline"
            >
              Start over
            </button>
          </p>
        </>
      )}
    </div>
  )
}
