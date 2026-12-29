import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ActivityContext, type ActivityApi } from './useActivity'
import { useToast } from './useToast'
import { loadJson, saveJson } from '../lib/format'
import { endedBadly, jobName, troubleText } from '../lib/jobs'
import { useTaskLabels } from '../lib/useTaskLabels'
import { useJobs } from '../lib/queries'
import { ActivitySheet } from './activity/ActivitySheet'

/** The newest finished run Activity has shown, so the top bar stops flagging its failure. */
const SEEN_KEY = 'upnext.activitySeen'

/** What a finished job changes, refreshed when one ends. */
const CHANGED_BY_JOBS = [
  'stats',
  'profile',
  'games',
  'collections',
  'play-later',
  'game',
  'history',
  'scheduled',
  'jobHistory',
  'aiUsage',
  'backups',
  'second-chances',
  'gems',
  'wishlist',
  'taste',
  'taste-sources',
]

/** Polls the jobs; when any ends, refreshes what it changed and, when it ended badly, says so with a toast that opens its log. */
function useJobWatcher(openLog: (id: number) => void) {
  const qc = useQueryClient()
  const toast = useToast()
  const labels = useTaskLabels()
  const labelsRef = useRef(labels)
  useEffect(() => {
    labelsRef.current = labels
  })
  const jobs = useJobs({
    refetchInterval: (q) => (q.state.data?.current?.status === 'running' ? 1500 : 15_000),
  })
  // The newest finished job seen so far; undefined until the first answer,
  // so the page load that first sees a finished job doesn't toast it.
  const seen = useRef<number | undefined>(undefined)
  useEffect(() => {
    const recent = jobs.data?.recent
    if (!recent) return
    const newest = recent[0]?.id ?? 0
    if (seen.current === undefined || newest <= seen.current) {
      seen.current = Math.max(seen.current ?? 0, newest)
      return
    }
    const since = seen.current
    seen.current = newest
    let ended = recent.filter((j) => j.id > since)
    const replaced = ended.filter((j) => j.kind === 'restore' || j.kind === 'import')
    if (replaced.length) {
      // A restore or an import replaced everything, settings included, and
      // History is the backup's now: only the restore itself is news.
      qc.invalidateQueries()
      ended = replaced
    } else {
      for (const key of CHANGED_BY_JOBS) qc.invalidateQueries({ queryKey: [key] })
    }
    for (const job of replaced.filter((j) => j.status === 'done').reverse()) {
      toast.success(job.kind === 'import' ? 'Database imported' : 'Backup restored', job.summary ?? undefined)
    }
    // A subscription's bars are read again after an AI job, not polled.
    if (ended.some((j) => j.ai_usage)) qc.invalidateQueries({ queryKey: ['aiPlan'] })
    // Oldest first, when several ended between two polls.
    for (const job of ended.filter(endedBadly).reverse()) {
      const name = jobName(job, labelsRef.current)
      const title = troubleText(job, name)
      toast.error(title, job.status === 'failed' ? (job.error ?? undefined) : (job.summary ?? undefined), {
        label: 'Open the log',
        onClick: () => openLog(job.id),
      })
    }
  }, [jobs.data, qc, toast, openLog])
}

export function ActivityProvider({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<{ logFor: number | null } | null>(null)
  const [seenId, setSeenId] = useState<number>(() => loadJson<number>(SEEN_KEY, 0))
  const open = useCallback((logFor?: number) => setShown({ logFor: logFor ?? null }), [])
  const close = useCallback(() => setShown(null), [])
  const markSeen = useCallback((id: number) => {
    setSeenId((cur) => {
      if (id <= cur) return cur
      saveJson(SEEN_KEY, id)
      return id
    })
  }, [])
  useJobWatcher(open)
  const value = useMemo<ActivityApi>(() => ({ open, close, isOpen: shown != null, seenId }), [open, close, shown, seenId])
  return (
    <ActivityContext.Provider value={value}>
      {children}
      {shown && <ActivitySheet key={shown.logFor ?? 'none'} logFor={shown.logFor} onClose={close} onSeen={markSeen} />}
    </ActivityContext.Provider>
  )
}
