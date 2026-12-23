import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useSubscription } from '@/hooks/useSubscription'
import { SectionHeading } from '@/components/SectionHeading'
import { Thread } from '@/components/Thread'
import { buttonClass } from '@/components/ui/Button'

export function Messages() {
  const { signedIn } = useSubscription()
  const { data: userId } = useQuery({
    queryKey: ['me', signedIn],
    enabled: signedIn,
    gcTime: 0,
    queryFn: async () => (await supabase.auth.getUser()).data.user?.id ?? null,
  })

  return (
    <div className="py-10">
      <SectionHeading badge="Communication" title="Messages" intro="A calm, written line to your advocate." className="mb-8" />
      <p className="mb-8 border border-gold bg-paper p-4">
        This inbox isn’t watched around the clock. If you or your child are in crisis, <a href="tel:988" className="text-link">call or text 988</a>.
      </p>
      {userId ? (
        <Thread familyId={userId} />
      ) : (
        !signedIn && (
          <Link to="/login?next=/app/messages" className={buttonClass('solid')}>
            Sign in to send a message
          </Link>
        )
      )}
    </div>
  )
}
