import { useState } from 'react'
import type { TasteFavourite } from '../../types'
import { cx } from '../../lib/format'
import { Cover } from '../Cover'
import { CHIP, CHIP_OFF, CHIP_ON } from '../profile/words'
import { Heading, Buttons } from './parts'

export function WhyStep({
  favourites,
  busy,
  onSave,
  onBack,
  onNext,
  onSkip,
}: {
  favourites: TasteFavourite[]
  busy: Set<string>
  onSave: (f: TasteFavourite, edit: { why?: string[]; note?: string }) => void
  onBack: () => void
  onNext: () => void
  onSkip?: () => void
}) {
  return (
    <section aria-labelledby="q-why" className="flex flex-col gap-6">
      <Heading
        id="q-why"
        title="What do you love about them?"
        desc="Choose what fits, from what players praise, how reviews describe each game and its tags, or say it in your own words. Skip any you like."
      />
      <ul className="m-0 flex list-none flex-col p-0">
        {favourites.map((f) => (
          <WhyRow key={f.id} fav={f} busy={busy.has(`why:${f.id}`)} onSave={(edit) => onSave(f, edit)} />
        ))}
      </ul>
      <Buttons onBack={onBack} onNext={onNext} onSkip={onSkip} />
    </section>
  )
}

/** One favourite's reasons as chips, saved as they're chosen, and a line of your own, saved when you leave it. */
function WhyRow({ fav, busy, onSave }: { fav: TasteFavourite; busy: boolean; onSave: (edit: { why?: string[]; note?: string }) => void }) {
  const [note, setNote] = useState(fav.note ?? '')
  const chosen = fav.why.map((c) => c.key)
  const all = [...fav.why, ...fav.choices.filter((c) => !chosen.includes(c.key))]
  const flip = (key: string) => onSave({ why: chosen.includes(key) ? chosen.filter((k) => k !== key) : [...chosen, key] })
  return (
    <li className="flex flex-wrap items-start gap-x-5 gap-y-3 border-b border-line py-5">
      <Cover game={fav.game} className="w-16 shrink-0 rounded-[8px]" titleSize="text-[9px]" />
      <div className="flex min-w-0 flex-1 basis-64 flex-col gap-3">
        <p className="m-0 font-display text-[18px] leading-[1.2] font-bold tracking-[-0.01em]">{fav.game.name}</p>
        {all.length > 0 ? (
          <div role="group" aria-label={`What you love about ${fav.game.name}`} className="flex flex-wrap gap-2">
            {all.map((c) => (
              <button
                key={c.key}
                type="button"
                aria-pressed={chosen.includes(c.key)}
                disabled={busy}
                onClick={() => flip(c.key)}
                className={cx(CHIP, chosen.includes(c.key) ? CHIP_ON : CHIP_OFF)}
              >
                {c.label}
              </button>
            ))}
          </div>
        ) : (
          <p className="m-0 text-sm text-dim">UpNext has no tags or review summary for this game yet, so say it in your own words.</p>
        )}
        <label className="flex max-w-[620px] flex-col gap-1 text-[13.5px] text-dim">
          In your own words
          <input
            type="text"
            value={note}
            maxLength={300}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => note.trim() !== (fav.note ?? '') && onSave({ note: note.trim() })}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            placeholder="The last hour, the soundtrack, playing it with my brother…"
            className="field text-sm"
          />
        </label>
      </div>
    </li>
  )
}
