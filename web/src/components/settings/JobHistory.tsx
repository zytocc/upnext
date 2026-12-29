import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../api'
import type { Job, TaskId } from '../../types'
import { absoluteTime, cx, relativeTime } from '../../lib/format'
import { jobName, labelMid, jobTook, progressText, tokensText } from '../../lib/jobs'
import { SentenceSelect, type SentenceOption } from '../library/SentenceSelect'
import { JobResult } from './JobLog'
import { TextButton } from './parts'
import { errorText } from '../../lib/errors'
import { TD, TH } from './jobCells'

const BY: Record<Job['source'], string> = { schedule: 'Schedule', ui: 'By hand', terminal: 'Terminal' }

export function History({
  labels,
  running,
  openLog,
  openId,
}: {
  labels: Partial<Record<TaskId, string>>
  running: Job | null
  openLog: (j: Job) => void
  openId: number | null
}) {
  const [which, setWhich] = useState<string>('')
  const [failedOnly, setFailedOnly] = useState(false)
  const task = (which || undefined) as TaskId | 'none' | undefined
  const history = useQuery({
    queryKey: ['jobHistory', which, failedOnly],
    queryFn: () => api.jobs({ limit: 100, task, failed: failedOnly }),
    refetchInterval: 30_000,
  })
  const matches = (j: Job) => !failedOnly && (!which || (which === 'none' ? !j.task : j.task === which))
  const recent = history.data?.recent ?? []
  // Just after it ends, the running job can be in both lists for a moment.
  const list = [...(running && matches(running) && !recent.some((j) => j.id === running.id) ? [running] : []), ...recent]
  const jobOptions: SentenceOption[] = [
    { value: '', label: 'any job' },
    ...Object.entries(labels).map(([id, label]) => ({ value: id, label: labelMid(id as TaskId, label!) })),
    { value: 'none', label: 'other work (retries, restores, imports)' },
  ]
  return (
    <>
      <p className="m-0 border-b border-line py-3 text-[15px] text-muted">
        Showing{' '}
        <SentenceSelect
          label="Which runs"
          display={failedOnly ? 'runs that failed' : 'every run'}
          value={failedOnly ? 'failed' : 'all'}
          options={[
            { value: 'all', label: 'every run' },
            { value: 'failed', label: 'runs that failed or had failures' },
          ]}
          onChange={(v) => setFailedOnly(v === 'failed')}
        />{' '}
        of{' '}
        <SentenceSelect
          label="Which job"
          display={which === 'none' ? 'other work' : which ? labelMid(which as TaskId, labels[which as TaskId] ?? which) : 'any job'}
          value={which}
          options={jobOptions}
          onChange={setWhich}
        />
        , newest first
      </p>
      {history.isError && <p className="py-3 text-sm text-bad">Couldn't load the history: {errorText(history.error)}</p>}
      {history.data && list.length === 0 && (
        <p className="m-0 border-b border-line py-3 text-sm text-dim">{failedOnly || which ? 'No runs like that.' : 'No runs yet.'}</p>
      )}
      {list.length > 0 && (
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className={TH}>
                  Started
                </th>
                <th scope="col" className={TH}>
                  Job
                </th>
                <th scope="col" className={TH}>
                  By
                </th>
                <th scope="col" className={TH}>
                  Result
                </th>
                <th scope="col" className={TH}>
                  Took
                </th>
                <th scope="col" className={TH}>
                  Tokens
                </th>
                <th scope="col" className={TH}>
                  <span className="sr-only">Log</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((j) => (
                <tr key={j.id} className={cx('border-b border-line', openId === j.id && 'bg-raised')}>
                  <td className={cx(TD, 'whitespace-nowrap')} title={absoluteTime(j.started_at)}>
                    {relativeTime(j.started_at)}
                  </td>
                  <th scope="row" className={cx(TD, 'font-semibold whitespace-nowrap')}>
                    {jobName(j, labels)}
                  </th>
                  <td className={cx(TD, 'whitespace-nowrap text-muted')}>{BY[j.source]}</td>
                  <td className={cx(TD, 'min-w-[220px]')}>
                    {j.status === 'running' ? (
                      <span className="text-accent">Running · {progressText(j) || 'starting…'}</span>
                    ) : (
                      <JobResult job={j} onLog={() => openLog(j)} />
                    )}
                  </td>
                  <td className={cx(TD, 'whitespace-nowrap text-muted')}>{jobTook(j)}</td>
                  <td className={cx(TD, 'font-mono text-[11.5px] whitespace-nowrap text-muted')}>
                    {j.ai_usage ? `${tokensText(j.ai_usage.input_tokens)} in, ${tokensText(j.ai_usage.output_tokens)} out` : ''}
                  </td>
                  <td className="py-1.5 text-right align-top">
                    <TextButton aria-label={`Log of ${jobName(j, labels)}, ${relativeTime(j.started_at)}`} onClick={() => openLog(j)}>
                      {openId === j.id ? 'Hide log' : 'Log'}
                    </TextButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
