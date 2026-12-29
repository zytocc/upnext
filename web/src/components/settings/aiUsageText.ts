import type { AiKind, AiTotals } from '../../types'
import { KIND_LABEL } from '../../lib/ai'
import { plural } from '../../lib/format'

/** The order kinds are listed in, as the server orders its totals. */
export const KIND_ORDER = Object.keys(KIND_LABEL) as AiKind[]

export function total(t: AiTotals) {
  return t.input_tokens + t.output_tokens
}

/** "Wed, Sep 30" from "2026-09-30", read as a local day. */
export function dayText(day: string, style: 'short' | 'long' = 'long') {
  const [y, m, d] = day.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  return date.toLocaleDateString(undefined, style === 'long' ? { weekday: 'short', month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric' })
}

export function callsText(t: AiTotals) {
  const calls = plural(t.calls, 'call')
  return t.failed > 0 ? `${calls}, ${t.failed.toLocaleString()} failed` : calls
}
