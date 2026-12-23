import { useEffect, useRef } from 'react'
import { useSubscription } from '@/hooks/useSubscription'

declare global {
  interface Window {
    adsbygoogle?: object[] & { requestNonPersonalizedAds?: number }
  }
}

const CLIENT = import.meta.env.VITE_ADSENSE_CLIENT as string | undefined
const SLOT = import.meta.env.VITE_ADSENSE_SLOT as string | undefined

function Ad({ client, slot }: { client: string; slot: string }) {
  const ref = useRef<HTMLModElement>(null)
  useEffect(() => {
    const src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`
    if (!document.querySelector(`script[src="${src}"]`)) {
      document.head.append(Object.assign(document.createElement('script'), { src, async: true, crossOrigin: 'anonymous' }))
    }
    if (ref.current?.dataset.filled) return
    if (ref.current) ref.current.dataset.filled = 'true'
    window.adsbygoogle ??= []
    // Families look up sensitive things here: never target ads on their browsing history
    window.adsbygoogle.requestNonPersonalizedAds = 1
    window.adsbygoogle.push({})
  }, [client])

  return (
    <aside className="mt-16 border-t border-line pt-6" aria-label="Advertisement">
      <p className="caption mb-2 uppercase text-ink-soft">Advertisement · keeps free accounts free</p>
      <ins ref={ref} className="adsbygoogle block" data-ad-client={client} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />
    </aside>
  )
}

/** One ad for signed-in free accounts. Renders nothing until AdSense is configured. Never use on crisis content. */
export function AdSlot() {
  const { signedIn, tier, loading } = useSubscription()
  if (!CLIENT || !SLOT || loading || !signedIn || tier !== 'free') return null
  return <Ad client={CLIENT} slot={SLOT} />
}
