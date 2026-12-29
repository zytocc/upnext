import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api'
import type { Job, ScheduledResponse, TaskId } from '../../types'
import { JobLog, JobResult } from '../settings/JobLog'
import { TextButton } from '../settings/parts'
import { absoluteTime, relativeTime, plural } from '../../lib/format'
import { inText, isPast, jobName, jobTook, usageText } from '../../lib/jobs'
import { useTaskLabels } from '../../lib/useTaskLabels'
import { useJobs, setRunningJob } from '../../lib/queries'
import { errorText } from '../../lib/errors'
import { useSideSheet } from '../useSideSheet'
import { RunningJob } from './RunningJob'

/** When nothing runs: when the next scheduled job starts. */
function NextUp({ labels }: { labels: Record<TaskId, string> }) {
  const scheduled = useQuery<ScheduledResponse>({ queryKey: ['scheduled'], queryFn: api.scheduled, staleTime: 30_000 })
  const data = scheduled.data
  let next: string | null = null
  if (data && !data.enabled) next = 'Schedules are off.'
  else if (data?.waiting_for_first_sync) next = 'Nothing runs by itself until the first sync.'
  else if (data) {
    const soonest = data.tasks
      .filter((t) => t.schedule !== 'off' && t.next_run_at != null)
      .sort((a, b) => a.next_run_at! - b.next_run_at!)[0]
    if (soonest) next = `Next: ${labels[soonest.task] ?? soonest.label} ${isPast(soonest.next_run_at!) ? 'soon' : inText(soonest.next_run_at!)}.`
  }
  return (
    <p className="m-0 border-b border-line pb-4 text-[15px] text-muted">
      Nothing is running.{next && <span className="text-dim"> {next}</span>}
    </p>
  )
}

function AiSummary({ onNavigate }: { onNavigate: () => void }) {
  const usage = useQuery({ queryKey: ['aiUsage', 7], queryFn: () => api.aiUsage(7) })
  const u = usage.data
  return (
    <section aria-labelledby="activity-ai" className="pt-5">
      <div className="flex items-baseline gap-3">
        <h3 id="activity-ai" className="m-0 flex-1 text-[15px] font-bold">
          AI usage
        </h3>
        <Link to="/settings#ai-usage" onClick={onNavigate} className="text-[13.5px] text-muted underline decoration-underline underline-offset-4 hover:text-ink">
          More in Settings
        </Link>
      </div>
      {usage.isError && <p className="m-0 mt-1 text-sm text-bad">Couldn't load it: {errorText(usage.error)}</p>}
      {u &&
        (u.last_7_days.calls === 0 ? (
          <p className="m-0 mt-1 text-sm text-dim">No AI calls in the last 7 days.</p>
        ) : (
          <dl className="m-0 mt-1 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-0.5 text-sm">
            {(
              [
                ['Today', u.today],
                ['Last 7 days', u.last_7_days],
              ] as const
            ).map(([label, t]) => (
              <div key={label} className="contents">
                <dt className="text-dim">{label}</dt>
                <dd className="m-0 text-muted">
                  {t.calls === 0 ? 'none' : `${usageText(t)} · ${plural(t.calls, 'call')}`}
                </dd>
              </div>
            ))}
          </dl>
        ))}
    </section>
  )
}

/** Activity: a sheet from the right with what runs now, lane by lane, and the last few runs. */
export function ActivitySheet({ logFor, onClose, onSeen }: { logFor: number | null; onClose: () => void; onSeen: (id: number) => void }) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const qc = useQueryClient()
  const labels = useTaskLabels()
  const jobs = useJobs()
  const running = jobs.data?.current?.status === 'running' ? jobs.data.current : null
  const recent = jobs.data?.recent ?? []
  const [logId, setLogId] = useState<number | null>(logFor)
  // The last few runs, and the one whose log was asked for even when it's older.
  const shownRuns = recent.slice(0, 5)
  const asked = logFor != null ? recent.find((j) => j.id === logFor) : undefined
  if (asked && !shownRuns.includes(asked)) shownRuns.push(asked)

  // Seeing Activity clears the top bar's flag on the newest run.
  const newest = recent[0]?.id
  useEffect(() => {
    if (newest != null) onSeen(newest)
  }, [newest, onSeen])

  useSideSheet({ panelRef, closeRef, onClose, onTop: true })

  // A log asked for from a toast scrolls into view once it's there.
  const askedRef = useRef<HTMLLIElement>(null)
  const hasAsked = !!asked
  useEffect(() => {
    if (hasAsked) askedRef.current?.scrollIntoView({ block: 'nearest' })
  }, [hasAsked])

  const onRetried = (j: Job) => {
    setRunningJob(qc, j)
    setLogId(null)
  }
  const toggleLog = (id: number) => setLogId((cur) => (cur === id ? null : id))

  return (
    <div className="pointer-events-none fixed inset-x-0 top-(--titlebar-h) bottom-0 z-[95]">
      <div className="pointer-events-none absolute inset-0 hidden md:block" style={{ background: 'var(--sheet-veil)' }} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-labelledby={titleId}
        className="sheet-in pointer-events-auto absolute inset-0 overflow-hidden bg-sheet shadow-2xl sm:inset-4 sm:rounded-2xl md:left-auto md:w-[min(540px,calc(100vw-2rem))]"
      >
        <div className="h-full overflow-y-auto overscroll-contain px-6 pt-5 pb-10 sm:px-8">
          <div className="mb-4 flex items-center gap-3">
            <h2 id={titleId} className="m-0 flex-1 font-display text-[24px] font-[750] tracking-[-0.02em]">
              Activity
            </h2>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-raised hover:text-ink"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          {jobs.isError && <p className="m-0 border-b border-line pb-4 text-sm text-bad">Can't reach UpNext: {errorText(jobs.error)}</p>}
          {running ? (
            <>
              <RunningJob job={running} name={jobName(running, labels)} logOpen={logId === running.id} onLog={() => toggleLog(running.id)} />
              {logId === running.id && <JobLog job={running} name={jobName(running, labels)} onRetried={onRetried} onClose={() => setLogId(null)} />}
            </>
          ) : (
            jobs.data && <NextUp labels={labels} />
          )}

          <section aria-labelledby="activity-recent" className="pt-5">
            <div className="flex items-baseline gap-3">
              <h3 id="activity-recent" className="m-0 flex-1 text-[15px] font-bold">
                Last runs
              </h3>
              <Link to="/settings#jobs" onClick={onClose} className="text-[13.5px] text-muted underline decoration-underline underline-offset-4 hover:text-ink">
                Every job and schedule
              </Link>
            </div>
            {jobs.data && shownRuns.length === 0 && <p className="m-0 mt-1 text-sm text-dim">No runs yet.</p>}
            <ul className="m-0 list-none p-0">
              {shownRuns.map((j) => {
                const name = jobName(j, labels)
                const open = logId === j.id
                return (
                  <li key={j.id} ref={j.id === logFor ? askedRef : undefined} className="border-b border-line">
                    <div className="flex items-start gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <span className="text-[14.5px] font-semibold">{name}</span>
                          <span className="text-[12.5px] text-dim" title={absoluteTime(j.finished_at ?? j.started_at)}>
                            {relativeTime(j.finished_at ?? j.started_at)} · took {jobTook(j)}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[13.5px] text-muted">
                          <JobResult job={j} onLog={() => setLogId(j.id)} wrap />
                        </div>
                        {j.ai_usage && <div className="mono mt-1">{usageText(j.ai_usage)}</div>}
                      </div>
                      <TextButton aria-expanded={open} aria-label={`${open ? 'Hide the log' : 'Log'} of ${name}`} onClick={() => toggleLog(j.id)}>
                        {open ? 'Hide log' : 'Log'}
                      </TextButton>
                    </div>
                    {open && <JobLog job={j} name={name} onRetried={onRetried} onClose={() => setLogId(null)} />}
                  </li>
                )
              })}
            </ul>
          </section>

          <AiSummary onNavigate={onClose} />
        </div>
      </div>
    </div>
  )
}
