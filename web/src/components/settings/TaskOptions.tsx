import { useQuery } from '@tanstack/react-query'
import { api } from '../../api'
import type { ScheduledTask, Settings } from '../../types'
import { Checkbox, TextButton } from './parts'
import { useGog } from '../../lib/queries'
import { errorText } from '../../lib/errors'

/** Libraries for a sync, sources for Fetch details: saved, so the schedule and Run now both use them. */
export function TaskOptions({
  row,
  s,
  onChange,
  onRefresh,
}: {
  row: ScheduledTask
  s: Settings
  onChange: (options: Record<string, boolean>) => void
  onRefresh?: () => void
}) {
  const isSync = row.task === 'sync'
  const gog = useGog({ enabled: isSync })
  const gogConnected = (gog.data ?? s.gog).connected
  const libraries = useQuery({
    queryKey: ['syncSources', gogConnected, s.galaxy_db, s.epic?.connected],
    queryFn: api.syncSources,
    staleTime: 60_000,
    enabled: isSync,
  })
  const sources = useQuery({
    queryKey: ['enrichSources', s.rawg_api_key_set, s.igdb_client_id, s.igdb_secret_set, s.linux_active],
    queryFn: api.enrichSources,
    staleTime: 60_000,
    enabled: !isSync,
  })
  const options = row.options ?? {}
  const list = isSync ? libraries : sources
  const items = (list.data ?? []).filter((o) => o.id in options)
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="mb-1 text-[13.5px] text-dim">
        {isSync ? 'Libraries it reads' : "What it fetches, for games that don't have it yet"}. Saved for the schedule and Run now.
      </legend>
      {list.isError && <p className="text-sm text-bad">Couldn't load the list: {errorText(list.error)}</p>}
      <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((o) => (
          <Checkbox key={o.id} checked={!o.blocked && options[o.id]} disabled={!!o.blocked} onChange={(v) => onChange({ [o.id]: v })} note={o.blocked ?? undefined}>
            {o.label}
          </Checkbox>
        ))}
      </div>
      {!isSync && (
        <p className="m-0 mt-2 text-[13.5px] text-dim">
          <TextButton disabled={!onRefresh} onClick={onRefresh} title={onRefresh ? undefined : 'Another job is running'}>
            Run now, fetching everything again
          </TextButton>{' '}
          · every store page and review again, which is slow for a big library
        </p>
      )}
    </fieldset>
  )
}
