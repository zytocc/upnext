import type { ReactNode } from 'react'
import { TextButton } from './parts'

/** Which model fields a backend shows. */
export type FieldsFor = { showPicks: boolean; showSummaries: boolean }

/** Whether a backend is ready, with Check again once it's known. */
export function BackendStatus({
  children,
  query,
  canCheck = true,
}: {
  children: ReactNode
  query: { isPending: boolean; isFetching: boolean; refetch: () => unknown }
  canCheck?: boolean
}) {
  return (
    <p aria-live="polite" className="m-0 flex min-h-11 min-w-0 basis-full flex-wrap items-center gap-x-3 text-sm [overflow-wrap:anywhere]">
      {children}
      {canCheck && !query.isPending && (
        <TextButton disabled={query.isFetching} onClick={() => void query.refetch()}>
          {query.isFetching ? 'Checking…' : 'Check again'}
        </TextButton>
      )}
    </p>
  )
}

/** A model menu. A saved model that isn't in the list stays selectable. */
export function ModelSelect({
  label,
  value,
  known,
  onChange,
  children,
}: {
  label: string
  value: string | null
  known: (id: string) => boolean
  onChange: (m: string) => void
  children: ReactNode
}) {
  return (
    <label className="flex min-h-11 max-w-full min-w-0 items-center gap-2 text-[13.5px] text-dim">
      {label}
      <select className="field w-[240px] min-w-0 text-sm" value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        {value && !known(value) && <option value={value}>{value}</option>}
        {children}
      </select>
    </label>
  )
}

/** The reasoning effort, or the service's own default. */
export function EffortSelect({
  value,
  efforts,
  service,
  onChange,
}: {
  value: string | null
  efforts: string[]
  service: string
  onChange: (effort: string | null, note: string) => void
}) {
  const fallback = `${service} default`
  return (
    <label className="flex min-h-11 max-w-full min-w-0 items-center gap-2 text-[13.5px] text-dim">
      Reasoning
      <select
        className="field w-[150px] text-sm"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value || null, `Reasoning: ${e.target.value || fallback}`)}
      >
        <option value="">{fallback}</option>
        {efforts.map((e) => (
          <option key={e} value={e}>
            {e === 'xhigh' ? 'Extra high' : e[0].toUpperCase() + e.slice(1)}
          </option>
        ))}
      </select>
    </label>
  )
}
