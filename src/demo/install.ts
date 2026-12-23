import { role, signInAs } from './backend'

/** Signs the chosen demo viewer in, and keeps plain "/path" links working inside a single file. */
export function installDemo() {
  signInAs(role())
  // on a web link, a typed address like /admin opens that page; otherwise the demo starts at the home page
  if (!location.hash && location.protocol !== 'file:' && location.pathname !== '/') location.replace(`/#${location.pathname}`)
  document.addEventListener('click', (e) => {
    const href = (e.target as Element).closest('a')?.getAttribute('href')
    if (href?.startsWith('/')) {
      e.preventDefault()
      location.hash = `#${href}`
    }
  })
}
