import type { TasteSubject } from '../../types'
import { cx } from '../../lib/format'
import { CHIP, CHIP_OFF, CHIP_ON } from '../profile/words'

export function ChipQuestion({
  title,
  desc,
  subjects,
  chosen,
  busy,
  withCount,
  onToggle,
}: {
  title: string
  desc: string
  subjects: TasteSubject[]
  chosen: (s: TasteSubject) => boolean
  busy: Set<string>
  withCount?: boolean
  onToggle: (s: TasteSubject) => void
}) {
  if (!subjects.length) return null
  return (
    <div className="flex flex-col gap-2">
      <h3 className="m-0 text-[16px] font-bold">{title}</h3>
      <p className="m-0 text-[14.5px] text-muted">{desc}</p>
      <div role="group" aria-label={title} className="flex flex-wrap gap-2">
        {subjects.map((s) => {
          const on = chosen(s)
          return (
            <button
              key={s.about}
              type="button"
              aria-pressed={on}
              disabled={busy.has(`st:${s.about}`)}
              onClick={() => onToggle(s)}
              className={cx(CHIP, on ? CHIP_ON : CHIP_OFF)}
            >
              {s.label}
              {withCount && <span className={cx('ml-1.5 tabular-nums', on ? 'opacity-80' : 'text-dim')}>{s.count}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
