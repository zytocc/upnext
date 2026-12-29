import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import type { DayUsage } from '../../types'
import { cx } from '../../lib/format'
import { tokensText, usageText } from '../../lib/jobs'
import { KIND_LABEL } from '../../lib/ai'
import { Money } from '../Money'
import { callsText, dayText, KIND_ORDER, total } from './aiUsageText'

/** Clean steps for the token axis: 0, 50k, 100k … */
function niceTicks(max: number): number[] {
  if (max <= 0) return [0]
  const raw = max / 3
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((f) => f * pow).find((s) => s >= raw) ?? 10 * pow
  const ticks: number[] = []
  for (let v = 0; v <= max + step * 0.001; v += step) ticks.push(v)
  if (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step)
  return ticks
}

/** A column shape: 4px rounded at the top, square at the baseline. */
function columnPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, w / 2, h)
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}

const PLOT_H = 150

const AXIS_W = 44

const AXIS_H = 22

/** Tokens a day as columns, one series in the accent colour, with a tooltip per day by hover or arrow keys. */
export function DayChart({ days, loading }: { days: DayUsage[]; loading: boolean }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [active, setActive] = useState<number | null>(null)
  const descId = useId()

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const max = Math.max(...days.map(total), 0)
  const ticks = niceTicks(max)
  const top = ticks[ticks.length - 1] || 1
  const plotW = Math.max(0, width - AXIS_W)
  const slot = days.length ? plotW / days.length : 0
  const barW = Math.max(1, Math.min(24, slot - 2))
  const y = (v: number) => PLOT_H - (v / top) * PLOT_H
  // Label every day up to 10 days; otherwise about 5 dates and today.
  const every = days.length <= 10 ? 1 : Math.ceil(days.length / 5)
  const labelled = (i: number) => i === days.length - 1 || ((days.length - 1 - i) % every === 0 && days.length - 1 - i >= every * 0.6)

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const last = days.length - 1
    const at = active ?? last
    const next = e.key === 'ArrowLeft' ? at - 1 : e.key === 'ArrowRight' ? at + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? last : null
    if (next == null) {
      if (e.key === 'Escape') setActive(null)
      return
    }
    e.preventDefault()
    setActive(Math.max(0, Math.min(last, next)))
  }

  const d = active != null ? days[active] : null
  // Beside the day's column, on whichever side has room, at the top of the plot.
  const tipRight = active != null && AXIS_W + (active + 0.5) * slot > width * 0.55
  const tipX = active != null ? AXIS_W + (tipRight ? active * slot - 8 : (active + 1) * slot + 8) : 0

  return (
    <div className={cx('relative mt-3 transition-opacity', loading && 'opacity-60')}>
      <p id={descId} className="sr-only">
        Tokens each day, oldest first. Use the left and right arrow keys to read a day; the table below has every value.
      </p>
      <div
        ref={wrapRef}
        tabIndex={0}
        role="group"
        aria-label="Tokens a day"
        aria-describedby={descId}
        onKeyDown={onKey}
        onFocus={() => setActive((a) => a ?? days.length - 1)}
        onBlur={() => setActive(null)}
        onPointerLeave={() => setActive(null)}
        className="rounded-md outline-offset-4"
        style={{ height: PLOT_H + AXIS_H }}
      >
        {width > 0 && (
          <svg width={width} height={PLOT_H + AXIS_H} aria-hidden="true" className="block overflow-visible">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={AXIS_W} x2={width} y1={y(t) + 0.5} y2={y(t) + 0.5} stroke="var(--line)" strokeWidth={1} />
                <text x={AXIS_W - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-[var(--dim)] font-mono text-[10px] tabular-nums">
                  {tokensText(t).replace('.0', '')}
                </text>
              </g>
            ))}
            {days.map((day, i) => {
              const v = total(day)
              const x = AXIS_W + i * slot + (slot - barW) / 2
              const h = PLOT_H - y(v)
              return (
                <g key={day.day}>
                  {active === i && <rect x={AXIS_W + i * slot} y={0} width={slot} height={PLOT_H} fill="var(--raised)" />}
                  {v > 0 && <path d={columnPath(x, y(v), barW, Math.max(h, 1.5))} fill="var(--accent)" />}
                  {labelled(i) && (
                    <text x={AXIS_W + i * slot + slot / 2} y={PLOT_H + 15} textAnchor="middle" className="fill-[var(--dim)] font-mono text-[10px]">
                      {i === days.length - 1 ? 'Today' : dayText(day.day, 'short')}
                    </text>
                  )}
                  {/* The whole day's column is the hover target, not just the bar. */}
                  <rect x={AXIS_W + i * slot} y={0} width={slot} height={PLOT_H + AXIS_H} fill="transparent" onPointerEnter={() => setActive(i)} />
                </g>
              )
            })}
          </svg>
        )}
      </div>
      {d && (
        <div
          role="status"
          className={cx(
            'pointer-events-none absolute top-0 z-10 w-max max-w-[260px] rounded-lg border border-line-strong bg-sheet px-3 py-2 text-[13px] shadow-xl',
            tipRight && '-translate-x-full',
          )}
          style={{ left: tipX }}
        >
          <div className="font-semibold text-ink">{d.calls === 0 ? 'No calls' : `${tokensText(total(d))} tokens`}</div>
          <div className="text-dim">
            {dayText(d.day)}
            {d.calls > 0 && ` · ${callsText(d)}`}
          </div>
          {d.calls > 0 && (
            <div className="text-muted">
              {usageText(d)}
              <Money cost={d} prefix=" · " />
            </div>
          )}
          {d.by_kind.length > 0 && (
            <ul className="m-0 mt-1 list-none space-y-0.5 p-0">
              {[...d.by_kind].sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind)).map((k) => (
                <li key={k.kind} className="flex justify-between gap-4 text-muted">
                  <span>{KIND_LABEL[k.kind]}</span>
                  <span className="text-ink tabular-nums">{tokensText(total(k))}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
