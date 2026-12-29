import { Fragment, useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api'
import type { Job, ScheduleChange, ScheduledResponse, ScheduledTask, Settings, TaskId } from '../../types'
import { useToast } from '../useToast'
import { useActivity } from '../useActivity'
import { absoluteTime, cx, relativeTime, upperFirst } from '../../lib/format'
import { inText, isPast, jobName, labelMid, jobTook, nextRunNoun, progressText } from '../../lib/jobs'
import { JobLog, JobResult } from './JobLog'
import { ProgressBar } from '../ProgressBar'
import { Checkbox, Section, Segmented, TextButton } from './parts'
import { keys, useJobs, setRunningJob } from '../../lib/queries'
import { errorText } from '../../lib/errors'
import { TD, TH } from './jobCells'
import { History } from './JobHistory'
import { ScheduleCell } from './ScheduleCell'
import { TaskOptions } from './TaskOptions'

type View = 'scheduled' | 'history'

export function JobsSection({ s }: { s: Settings }) {
  const qc = useQueryClient()
  const toast = useToast()
  const activity = useActivity()
  const [view, setView] = useState<View>('scheduled')
  const [logJob, setLogJob] = useState<{ job: Job; name: string } | null>(null)
  const [optionsFor, setOptionsFor] = useState<TaskId | null>(null)

  const jobs = useJobs({
    refetchInterval: (q) => (q.state.data?.current?.status === 'running' ? 1000 : 10_000),
  })
  const scheduled = useQuery({ queryKey: ['scheduled'], queryFn: api.scheduled, refetchInterval: 30_000 })
  const running = jobs.data?.current?.status === 'running' ? jobs.data.current : null

  // A job starting or ending changes the table's last and next runs.
  const runningId = running?.id ?? null
  const seen = useRef<number | null>(runningId)
  useEffect(() => {
    if (seen.current !== runningId) {
      qc.invalidateQueries({ queryKey: ['scheduled'] })
      qc.invalidateQueries({ queryKey: ['jobHistory'] })
    }
    seen.current = runningId
  }, [runningId, qc])

  // With the wishlist off (Settings › Picks) its job never runs, so it isn't listed.
  const rows = (scheduled.data?.tasks ?? []).filter((r) => s.wishlist || r.task !== 'wishlist')
  const labels: Partial<Record<TaskId, string>> = Object.fromEntries(rows.map((r) => [r.task, r.label]))

  const onStarted = (j: Job) => {
    setRunningJob(qc, j)
  }
  const run = useMutation({
    mutationFn: ({ task, refresh }: { task: TaskId; refresh?: boolean }) => api.runTask(task, refresh),
    onSuccess: onStarted,
    onError: (e) => toast.error("Couldn't start the job", errorText(e)),
  })
  const cancel = useMutation({
    mutationFn: api.cancelJob,
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.jobs }),
    onError: (e) => toast.error("Couldn't stop the job", errorText(e)),
  })
  const change = useMutation({
    mutationFn: ({ task, change }: { task: TaskId; change: ScheduleChange }) => api.setSchedule(task, change),
    onSuccess: (data) => qc.setQueryData<ScheduledResponse>(['scheduled'], data),
    onError: (e) => toast.error("Couldn't change the schedule", errorText(e)),
  })
  const setEnabled = async (on: boolean) => {
    try {
      qc.setQueryData(keys.settings, await api.updateSettings({ auto_sync: on }))
      qc.invalidateQueries({ queryKey: ['scheduled'] })
    } catch (e) {
      toast.error("Couldn't save that", errorText(e))
    }
  }

  const openLog = (job: Job) => {
    const name = jobName(job, labels)
    setLogJob((cur) => (cur?.job.id === job.id ? null : { job, name }))
  }
  // The open log follows the running job's latest state.
  const shownLog = logJob && running?.id === logJob.job.id ? { ...logJob, job: running } : logJob

  const stopButton = (
    <button type="button" className="btn-outline bg-transparent" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
      {cancel.isPending || running?.cancel_requested ? 'Stopping…' : 'Stop'}
    </button>
  )

  return (
    <Section
      id="jobs"
      title="Jobs"
      desc={
        <>
          What UpNext runs by itself, when each job last ran and how it went.{' '}
          <button type="button" onClick={() => activity.open()} className="text-muted underline decoration-underline underline-offset-4 hover:text-ink">
            Activity
          </button>{' '}
          shows a running job source by source.
        </>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line py-3">
        <Segmented<View>
          label="Jobs view"
          options={[
            { value: 'scheduled', label: 'Scheduled' },
            { value: 'history', label: 'History' },
          ]}
          value={view}
          onChange={setView}
        />
        {view === 'scheduled' && (
          <Checkbox checked={s.auto_sync} onChange={(v) => void setEnabled(v)} note="while UpNext runs; a run missed while it was closed happens when it starts">
            Run jobs on their schedules
          </Checkbox>
        )}
      </div>

      {view === 'scheduled' && (
        <>
          {scheduled.isError && <p className="py-3 text-sm text-bad">Couldn't load the jobs: {errorText(scheduled.error)}</p>}
          {scheduled.data?.waiting_for_first_sync && s.auto_sync && (
            <p className="m-0 border-b border-line py-3 text-sm text-dim">Nothing runs by itself until the first sync.</p>
          )}
          {running && !running.task && (
            <div className="flex items-center gap-4 border-b border-line py-3">
              <div className="min-w-0 flex-1">
                <span className="text-[15px] font-bold">{jobName(running, labels)}</span>
                <span className="text-[13.5px] text-dim"> · {progressText(running) || 'starting…'}</span>
                <ProgressBar job={running} label={`${jobName(running, labels)} progress`} />
              </div>
              <TextButton onClick={() => openLog(running)}>Log</TextButton>
              {stopButton}
            </div>
          )}
          {/* Relative, so the headers' screen-reader text (absolutely placed)
              scrolls with the table instead of widening the page. */}
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th scope="col" className={TH}>
                    Job
                  </th>
                  <th scope="col" className={TH}>
                    Schedule
                  </th>
                  <th scope="col" className={TH}>
                    Last run
                  </th>
                  <th scope="col" className={TH}>
                    Result
                  </th>
                  <th scope="col" className={TH}>
                    Took
                  </th>
                  <th scope="col" className={TH}>
                    Next run
                  </th>
                  <th scope="col" className={TH}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const mine = running?.task === row.task ? running : null
                  const last = row.last_run
                  return (
                    <Fragment key={row.task}>
                      <tr className={cx(optionsFor !== row.task && 'border-b border-line')}>
                        <th scope="row" className={cx(TD, 'text-[15px] font-bold whitespace-nowrap')}>
                          {row.label}
                        </th>
                        <td className={cx(TD, 'whitespace-nowrap')}>
                          <ScheduleCell
                            row={row}
                            rows={rows}
                            labels={labels}
                            here={!!s.listen.this_computer}
                            onChange={(c) => change.mutate({ task: row.task, change: c })}
                          />
                        </td>
                        <td className={cx(TD, 'whitespace-nowrap')}>
                          {last ? (
                            <span title={absoluteTime(last.started_at)}>{relativeTime(last.started_at)}</span>
                          ) : (
                            <span className="text-dim">Never</span>
                          )}
                        </td>
                        <td className={cx(TD, 'min-w-[200px]')}>
                          {mine ? (
                            <>
                              <span className="text-muted">{progressText(mine) || 'Starting…'}</span>
                              <ProgressBar job={mine} label={`${row.label} progress`} />
                            </>
                          ) : last ? (
                            <JobResult job={last} onLog={() => openLog(last)} />
                          ) : (
                            <span className="text-dim">–</span>
                          )}
                        </td>
                        <td className={cx(TD, 'whitespace-nowrap text-muted')}>{mine ? jobTook(mine) : last ? jobTook(last) : ''}</td>
                        <td className={cx(TD, 'whitespace-nowrap')}>
                          <NextRun row={row} data={scheduled.data} running={!!mine} />
                        </td>
                        <td className="py-1.5 align-top">
                          <div className="flex items-center justify-end gap-1.5">
                            {(mine ?? last) && (
                              <TextButton aria-label={`${row.label} log`} onClick={() => openLog((mine ?? last)!)}>
                                Log
                              </TextButton>
                            )}
                            {row.options && (
                              <TextButton aria-expanded={optionsFor === row.task} onClick={() => setOptionsFor((o) => (o === row.task ? null : row.task))}>
                                Options
                              </TextButton>
                            )}
                            {mine ? (
                              stopButton
                            ) : (
                              <button
                                type="button"
                                className="btn-outline whitespace-nowrap"
                                aria-label={`Run ${labelMid(row.task, row.label)} now`}
                                disabled={!!running || run.isPending}
                                title={running ? 'Another job is running' : undefined}
                                onClick={() => run.mutate({ task: row.task })}
                              >
                                Run now
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {optionsFor === row.task && row.options && (
                        <tr className="border-b border-line">
                          <td colSpan={7} className="pb-3">
                            <TaskOptions
                              row={row}
                              s={s}
                              onChange={(options) => change.mutate({ task: row.task, change: { options } })}
                              onRefresh={running ? undefined : () => run.mutate({ task: row.task, refresh: true })}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {view === 'history' && <History labels={labels} running={running} openLog={openLog} openId={logJob?.job.id ?? null} />}

      {shownLog && <JobLog job={shownLog.job} name={shownLog.name} onRetried={onStarted} onClose={() => setLogJob(null)} />}
    </Section>
  )
}

function NextRun({ row, data, running }: { row: ScheduledTask; data: ScheduledResponse | undefined; running: boolean }) {
  if (running) return <span className="text-accent">Running now</span>
  if (row.schedule === 'off') return <span className="text-dim">–</span>
  if (!data?.enabled) return <span className="text-dim" title="Schedules are off">Paused</span>
  if (data.waiting_for_first_sync) return <span className="text-dim">After the first sync</span>
  if (row.next_after) return <span>After the next {nextRunNoun(row.next_after)}</span>
  if (row.next_run_at == null) return null
  if (isPast(row.next_run_at)) return <span title="As soon as no other job is running">Soon</span>
  return <span title={absoluteTime(row.next_run_at)}>{upperFirst(inText(row.next_run_at))}</span>
}
