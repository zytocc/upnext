import type { ReactNode } from 'react'
import { errorText } from '../lib/errors'

/** What couldn't load, why, and a button to try again. */
export function LoadError({
  children,
  error,
  onRetry,
  retrying = false,
  className,
}: {
  children: ReactNode
  error: unknown
  onRetry: () => void
  retrying?: boolean
  className?: string
}) {
  return (
    <div className={className} role="alert">
      <p className="m-0 text-[15px] text-ink">{children}</p>
      <p className="mono mt-1">{errorText(error)}</p>
      <button type="button" className="btn-outline mt-4 h-11" onClick={onRetry} disabled={retrying}>
        {retrying ? 'Trying again…' : 'Try again'}
      </button>
    </div>
  )
}
