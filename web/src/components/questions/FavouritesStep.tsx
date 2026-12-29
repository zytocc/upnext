import { useState } from 'react'
import type { GameView, TasteFavourite } from '../../types'
import { cx, minutesToText } from '../../lib/format'
import { Cover } from '../Cover'
import { TextButton } from '../settings/parts'
import { FindGame } from '../profile/Favourites'
import { CHIP, CHIP_ON } from '../profile/words'
import { Heading, Buttons } from './parts'

export function FavouritesStep({
  mostPlayed,
  fewPlayed,
  favourites,
  busy,
  onToggle,
  onNext,
  onBack,
  onSkip,
}: {
  mostPlayed: GameView[]
  fewPlayed: boolean
  favourites: TasteFavourite[]
  busy: Set<string>
  onToggle: (g: GameView) => void
  onNext: () => void
  onBack?: () => void
  onSkip?: () => void
}) {
  const [searching, setSearching] = useState(fewPlayed)
  const chosen = new Set(favourites.map((f) => f.game.id))
  const others = favourites.filter((f) => !mostPlayed.some((g) => g.id === f.game.id))
  return (
    <section aria-labelledby="q-fav" className="flex flex-col gap-6">
      <Heading
        id="q-fav"
        title={fewPlayed ? 'Which games do you love?' : 'Which of these do you love?'}
        desc={
          fewPlayed
            ? 'Your stores report little playtime (Epic and Amazon games through Heroic report none), so search your library for games you love. Choose as many as you like; a vague request like “anything” leans on them most.'
            : 'Your most-played games, recent play weighted up. Choose your favourites, as many as you like; a vague request like “anything” leans on them most.'
        }
      />
      {mostPlayed.length > 0 && (
        <ul aria-label="Your most played" className="m-0 grid list-none grid-cols-3 gap-4 p-0 sm:grid-cols-4 md:grid-cols-6">
          {mostPlayed.map((g) => {
            const on = chosen.has(g.id)
            return (
              <li key={g.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  disabled={busy.has(`fav:${g.id}`)}
                  onClick={() => onToggle(g)}
                  className="group flex w-full flex-col gap-1.5 text-left"
                  aria-label={`${g.name}: ${on ? 'a favourite' : 'make it a favourite'}`}
                >
                  <span className={cx('relative block rounded-[10px] p-[3px] transition', on ? 'bg-accent' : 'bg-transparent')}>
                    <Cover game={g} className={cx('w-full rounded-[8px] transition', !on && 'group-hover:opacity-80')} titleSize="text-[11px]" />
                    {on && (
                      <span aria-hidden className="absolute top-2 right-2 grid h-7 w-7 place-items-center rounded-full bg-accent text-accent-ink">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                      </span>
                    )}
                  </span>
                  <span className={cx('truncate text-[13px]', on ? 'font-semibold text-ink' : 'text-ink')}>{g.name}</span>
                  <span className="mono -mt-1">{minutesToText(g.playtime_minutes)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {others.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-dim">Also chosen:</span>
          {others.map((f) => (
            <button
              key={f.id}
              type="button"
              disabled={busy.has(`fav:${f.game.id}`)}
              onClick={() => onToggle(f.game)}
              className={cx(CHIP, CHIP_ON)}
              aria-label={`${f.game.name}: take it off your favourites`}
            >
              {f.game.name} ×
            </button>
          ))}
        </div>
      )}
      {searching ? (
        <FindGame exclude={chosen} onPick={onToggle} onClose={() => setSearching(false)} />
      ) : (
        <TextButton className="self-start" onClick={() => setSearching(true)}>
          Find another game
        </TextButton>
      )}
      {/* With "Skip this step" beside it, Next stays Next: two skips would read as one. */}
      <Buttons onNext={onNext} onBack={onBack} onSkip={onSkip} next={favourites.length || onSkip ? 'Next' : 'Skip this'} />
    </section>
  )
}
