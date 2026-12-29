import type { ScheduleChange, ScheduledTask, TaskId } from '../../types'
import { canFollow, labelMid } from '../../lib/jobs'
import { SentenceSelect, type SentenceOption } from '../library/SentenceSelect'
import { EVERY, NOTE, scheduleText } from './schedules'

const KEEP = [1, 2, 3, 4, 5, 6, 8, 10, 12, 26, 52]

/** Titles an AI job's run takes at most: a big first run in parts. */
const LIMITS = [0, 100, 200, 300, 500, 1000]

/** A task's schedule as a sentence of menus: when it runs, backups kept,
 *  and how many titles an AI job's run takes. The setup wizard uses it too. */
export function ScheduleCell({
  row,
  rows,
  labels,
  here = true,
  onChange,
}: {
  row: ScheduledTask
  rows: ScheduledTask[]
  labels: Partial<Record<TaskId, string>>
  /** On the computer UpNext runs on, the only place backups kept is set. */
  here?: boolean
  onChange: (c: ScheduleChange) => void
}) {
  const after: SentenceOption[] = rows
    .filter((r) => r.task !== row.task && (canFollow(row.task, r.task, rows) || row.schedule === `after:${r.task}`))
    .map((r) => ({ value: `after:${r.task}`, label: `After ${labelMid(r.task, r.label)}` }))
  const note = NOTE[row.task]
  return (
    <>
      <SentenceSelect
        label={`When ${labelMid(row.task, row.label)} runs`}
        display={scheduleText(row.schedule, labels)}
        value={row.schedule}
        options={[...EVERY, ...after]}
        onChange={(v) => onChange({ schedule: v })}
      />
      {row.keep != null && (
        <>
          <span className="text-muted">, keep </span>
          {here ? (
            <SentenceSelect
              label="Backups kept"
              display={String(row.keep)}
              value={String(row.keep)}
              options={(KEEP.includes(row.keep) ? KEEP : [...KEEP, row.keep].sort((a, b) => a - b)).map((n) => ({ value: String(n), label: String(n) }))}
              onChange={(v) => onChange({ keep: Number(v) })}
            />
          ) : (
            // Fewer kept removes the rest, so it's set where backups are deleted.
            <span title="Set on the computer UpNext runs on">{row.keep}</span>
          )}
        </>
      )}
      {row.uses_ai && row.schedule !== 'off' && (
        <>
          <span className="text-muted">, </span>
          <SentenceSelect
            label={`How much ${labelMid(row.task, row.label)} does a run`}
            display={row.limit ? `${row.limit} a run` : 'all at once'}
            value={String(row.limit ?? 0)}
            options={(row.limit == null || LIMITS.includes(row.limit) ? LIMITS : [...LIMITS, row.limit].sort((a, b) => a - b)).map((n) => ({
              value: String(n),
              label: n ? `${n} a run` : 'all at once',
            }))}
            onChange={(v) => onChange({ limit: Number(v) })}
          />
        </>
      )}
      {note && <span className="ml-2 text-[12.5px] text-dim">{note}</span>}
    </>
  )
}
