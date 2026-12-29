import type { ReactNode } from 'react'
import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { api } from '../../api'
import { errorText } from '../../lib/errors'
import { andList } from '../../lib/format'
import { STAR_WORDS } from '../../lib/ratings'
import { dayText } from '../../lib/statuses'
import { reactionText } from './words'

/** A scrolling list of what a source holds. */
function SourceRows<T>({ query, children }: { query: UseQueryResult<T[]>; children: (row: T, i: number) => ReactNode }) {
  if (query.isLoading) return <p className="m-0 mt-3 text-sm text-dim">Loading…</p>
  if (query.error) return <p className="m-0 mt-3 text-sm text-bad">Couldn’t load the list: {errorText(query.error)}</p>
  return <ul className="m-0 mt-3 max-h-[420px] list-none overflow-y-auto p-0 text-[14px]">{(query.data ?? []).map(children)}</ul>
}

/** The play diary's rows, newest first. */
export function DiaryList() {
  const rows = useQuery({ queryKey: ['taste-sources', 'diary'], queryFn: api.tasteDiaryRows })
  const time = (t: number) => new Date(t * 1000).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  const day = (t: number) => new Date(t * 1000).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
  return (
    <SourceRows query={rows}>
      {(r) => (
        <li key={r.id} className="flex flex-wrap gap-x-3 border-t border-line py-2">
          <span className="w-28 shrink-0 text-dim tabular-nums">{day(r.hour)}</span>
          <span className="w-20 shrink-0 text-dim tabular-nums">{time(r.source === 'launch' ? r.at : r.hour)}</span>
          <span className="min-w-0 flex-1">
            <span className="text-ink">{r.name}</span>
            <span className="text-muted">
              {' · '}
              {r.source === 'launch' ? 'started from UpNext' : `${r.minutes} ${r.minutes === 1 ? 'minute' : 'minutes'} in that hour`}
            </span>
          </span>
        </li>
      )}
    </SourceRows>
  )
}

/** Your ratings of games, newest first. */
export function RatingList() {
  const rows = useQuery({ queryKey: ['taste-sources', 'ratings'], queryFn: api.tasteGameRatings })
  return (
    <SourceRows query={rows}>
      {(r) => (
        <li key={r.title_id} className="flex flex-wrap gap-x-3 border-t border-line py-2">
          <span className="w-24 shrink-0 text-dim tabular-nums">{dayText(r.at)}</span>
          <span className="min-w-0 flex-1">
            <span className="text-ink">{r.name}</span>
            <span className="text-muted">
              {' · '}
              {r.stars}/5, {STAR_WORDS[r.stars - 1]?.toLowerCase()}
            </span>
          </span>
        </li>
      )}
    </SourceRows>
  )
}

/** Every reaction, newest first. */
export function ReactionList() {
  const rows = useQuery({ queryKey: ['taste-sources', 'reactions'], queryFn: api.tasteReactions })
  const reasons = useQuery({ queryKey: ['stop-reasons'], queryFn: api.stopReasons, staleTime: Infinity })
  const label = (code: string) => reasons.data?.find((r) => r.code === code)?.label.toLowerCase() ?? code
  const detail = (text: string | null) => {
    try {
      const codes = JSON.parse(text ?? '[]') as string[]
      return codes.length ? andList(codes.map(label)) : 'cleared'
    } catch {
      return text ?? ''
    }
  }
  return (
    <SourceRows query={rows}>
      {(r, i) => (
        <li key={i} className="flex flex-wrap gap-x-3 border-t border-line py-2">
          <span className="w-24 shrink-0 text-dim tabular-nums">{dayText(r.at)}</span>
          <span className="min-w-0 flex-1">
            <span className="text-ink">{r.name}</span>
            <span className="text-muted">
              {' · '}
              {r.what === 'reasons' ? `why you stopped: ${detail(r.text)}${r.note ? `, “${r.note}”` : ''}` : reactionText(r.what, r.text)}
            </span>
          </span>
        </li>
      )}
    </SourceRows>
  )
}
