import type { TaskId } from '../../types'
import { labelMid } from '../../lib/jobs'
import type { SentenceOption } from '../library/SentenceSelect'

export const EVERY: SentenceOption[] = [
  { value: 'off', label: 'Off' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
]

/** A word on cost next to the schedule. */
export const NOTE: Partial<Record<TaskId, string>> = {
  digests: 'uses the AI',
  series_guides: 'uses the AI',
  second_chances: 'uses the AI',
  hidden_gems: 'uses the AI',
  wishlist: 'no AI; reads Steam, and HowLongToBeat once its job is on',
  taste: 'counting only, no AI',
  hltb: 'slow',
  verdicts: "no AI; downloads other players' verdicts, sends nothing about you",
}

export function scheduleText(schedule: string, labels: Partial<Record<TaskId, string>>) {
  if (schedule.startsWith('after:')) {
    const first = schedule.slice(6) as TaskId
    return `After ${labelMid(first, labels[first] ?? first)}`
  }
  return EVERY.find((o) => o.value === schedule)?.label ?? schedule
}
