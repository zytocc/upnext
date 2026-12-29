import { type ReactNode } from 'react'
import { TextButton } from '../settings/parts'

/** Marks the questions about your life rather than your games. */
export function PersonalPill() {
  return (
    <span
      className="rounded-full border border-line-strong px-2 py-px text-[12px] font-normal whitespace-nowrap text-dim"
      title="Optional, and about you rather than your games. Change or clear it any time on your profile."
    >
      Optional · personal
    </span>
  )
}

export function Heading({ id, title, desc }: { id: string; title: string; desc?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h2 id={id} className="m-0 font-display text-[26px] font-[750] tracking-[-0.02em]">
        {title}
      </h2>
      {desc && <p className="m-0 max-w-[760px] text-[16px] leading-[1.6] text-muted">{desc}</p>}
    </div>
  )
}

export function Buttons({ onBack, onNext, onSkip, next = 'Next' }: { onBack?: () => void; onNext: () => void; onSkip?: () => void; next?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
      <button type="button" className="btn-accent h-11" onClick={onNext}>
        {next}
      </button>
      {onBack && <TextButton onClick={onBack}>Back</TextButton>}
      {onSkip && (
        <TextButton onClick={onSkip} className="ml-auto">
          Skip this step
        </TextButton>
      )}
    </div>
  )
}
