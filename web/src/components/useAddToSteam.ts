import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { steamShortcutState } from '../lib/steamShortcut'

const KEY = ['steam-shortcut']

/** UpNext's shortcut in Steam, what to say about it, and adding it. */
export function useAddToSteam({ enabled = true, onAdded, onFailed }: { enabled?: boolean; onAdded?: () => void; onFailed?: (e: unknown) => void } = {}) {
  const qc = useQueryClient()
  const shortcut = useQuery({ queryKey: KEY, queryFn: api.steamShortcut, enabled, staleTime: 10_000 })
  const add = useMutation({
    mutationFn: api.addToSteam,
    onSuccess: (now) => {
      qc.setQueryData(KEY, now)
      onAdded?.()
    },
    onError: (e) => {
      void qc.invalidateQueries({ queryKey: KEY })
      onFailed?.(e)
    },
  })
  return { shortcut, add, state: shortcut.data ? steamShortcutState(shortcut.data) : null }
}
