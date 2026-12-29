import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api'
import type { Job, LaneProgress } from '../../types'
import { useToast } from '../useToast'
import { Bar, ProgressBar, type BarTone } from '../ProgressBar'
import { TextButton } from '../settings/parts'
import { absoluteTime, cx, relativeTime } from '../../lib/format'
import { inText, isPast, lowerFirst, progressText } from '../../lib/jobs'
import { keys } from '../../lib/queries'
import { errorText } from '../../lib/errors'

function laneTone(lane: LaneProgress): BarTone {
  return lane.state === 'waiting' ? 'warn' : lane.state === 'stopped' ? 'bad' : 'accent'
}

/** What a lane is doing: the title it's on, what it waits for and until when, or why it stopped. */
function laneText(lane: LaneProgress): string {
  switch (lane.state) {
    case 'waiting': {
      const why = lane.note ?? 'Waiting'
      if (lane.retry_at == null) return why
      return isPast(lane.retry_at) ? `${why}, trying again now` : `${why}, trying again ${inText(lane.retry_at)}`
    }
    case 'stopped':
      return lane.note ? `Stopped: ${lowerFirst(lane.note)}` : 'Stopped'
    case 'done':
      return 'Done'
    default:
      return lane.current ?? 'Working'
  }
}

function LaneRow({ lane }: { lane: LaneProgress }) {
  const counts = lane.total > 0 ? `${lane.done.toLocaleString()} of ${lane.total.toLocaleString()}` : lane.done > 0 ? lane.done.toLocaleString() : ''
  return (
    <li className="py-2">
      <div className="flex items-baseline gap-3">
        <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{lane.name}</span>
        <span className="shrink-0 font-mono text-[11px] text-dim">
          {counts}
          {lane.failed > 0 && <span className="text-warn"> · {lane.failed.toLocaleString()} failed</span>}
        </span>
      </div>
      <Bar done={lane.done} total={lane.total} label={`${lane.name} progress`} tone={laneTone(lane)} className="mt-1.5" />
      <div
        className={cx(
          'mt-1 truncate text-[12.5px]',
          lane.state === 'waiting' ? 'text-warn' : lane.state === 'stopped' ? 'text-bad' : 'text-dim',
        )}
        title={laneText(lane)}
      >
        {laneText(lane)}
      </div>
    </li>
  )
}

/** The running job: its bar, a bar per lane, its latest warnings, Log and Stop. */
export function RunningJob({ job, name, logOpen, onLog }: { job: Job; name: string; logOpen: boolean; onLog: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const cancel = useMutation({
    mutationFn: api.cancelJob,
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.jobs }),
    onError: (e) => toast.error("Couldn't stop the job", errorText(e)),
  })
  const warnings = useQuery({
    queryKey: ['job', job.id, 'warnings'],
    queryFn: () => api.job(job.id, 0, 500, 'warn'),
    refetchInterval: 3000,
  })
  const lines = warnings.data?.log ?? []
  const latest = lines.slice(-3)
  const started = [`started ${relativeTime(job.started_at)}`, job.source === 'terminal' && 'from a terminal', job.source === 'schedule' && 'by its schedule']
    .filter(Boolean)
    .join(' ')
  return (
    <section aria-label={`${name}, running`} className="border-b border-line pb-4">
      <div className="flex items-baseline gap-3">
        <h3 className="m-0 min-w-0 flex-1 text-[16px] font-bold">{name}</h3>
        <span className="shrink-0 text-[12.5px] text-dim" title={absoluteTime(job.started_at)}>
          {started}
        </span>
      </div>
      <p className="m-0 mt-1 text-[13.5px] text-muted">{progressText(job, { source: false, message: job.lanes.length === 0 }) || 'Starting…'}</p>
      <ProgressBar job={job} label={`${name} progress`} />
      {job.lanes.length > 0 && <ul className="m-0 mt-2 list-none p-0">{job.lanes.map((l) => <LaneRow key={l.name} lane={l} />)}</ul>}
      {latest.length > 0 && (
        <div className="mt-2">
          <div className="text-[12.5px] text-dim">
            {lines.length === 1 ? '1 warning' : `${warnings.data?.log_more ? `${lines.length.toLocaleString()}+` : lines.length.toLocaleString()} warnings`}
            {lines.length > latest.length && ', the latest:'}
          </div>
          <ul className="m-0 mt-1 list-none space-y-1 p-0 font-mono text-[11px] leading-relaxed">
            {latest.map((l) => (
              <li key={l.id} className={cx('break-words', l.level === 'error' ? 'text-bad' : 'text-warn')}>
                {l.lane && <span className="text-dim">{l.lane}: </span>}
                {l.message}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-3 flex items-center justify-end gap-3">
        <TextButton aria-expanded={logOpen} onClick={onLog}>
          {logOpen ? 'Hide log' : 'Log'}
        </TextButton>
        <button type="button" className="btn-outline bg-transparent" disabled={cancel.isPending || job.cancel_requested} onClick={() => cancel.mutate()}>
          {cancel.isPending || job.cancel_requested ? 'Stopping…' : 'Stop'}
        </button>
      </div>
    </section>
  )
}
