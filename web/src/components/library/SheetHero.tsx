import { useState } from 'react'
import type { GameView, Screenshot } from '../../types'
import { cx, toneVar } from '../../lib/format'
import { FullImage } from '../Gallery'

const HERO_BTN =
  'flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition hover:bg-black/75 disabled:pointer-events-none disabled:opacity-0'

/** The top of the sheet: the game's wide art, or the screenshot picked below
 *  it. ‹ › step through every screenshot in place; the corner button opens the
 *  full-screen viewer. */
export function Hero({
  game,
  shots,
  selected,
  onSelect,
  onExpand,
}: {
  game: GameView
  shots: Screenshot[]
  /** Screenshot index, or -1 for the game's art. */
  selected: number
  onSelect: (index: number) => void
  onExpand: (index: number) => void
}) {
  const sources = [
    game.hero_url,
    game.appid ? `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${game.appid}/library_hero.jpg` : null,
    game.header_image,
  ].filter((s): s is string => !!s)
  const [idx, setIdx] = useState(0)
  const src = sources[idx]
  // With no art of its own, the first screenshot stands in for it.
  const min = src ? -1 : 0
  const cur = Math.max(selected, shots.length ? min : -1)
  const shot = cur >= 0 ? shots[cur] : null
  // One frame for the art and the screenshots, so picking a screenshot moves
  // nothing below it. The store's header, the last fallback, carries
  // the title in it, so it's shown whole over a blurred copy of itself.
  const whole = src === game.header_image && shots.length > 0
  return (
    <div
      className={cx('relative w-full shrink-0 overflow-hidden', shots.length ? 'aspect-video' : 'h-[200px] sm:h-[260px]')}
      style={{ background: toneVar(game.id) }}
    >
      {shot ? (
        <FullImage key={shot.full} shot={shot} className="h-full w-full object-cover" />
      ) : whole ? (
        <>
          <img src={src} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-xl" />
          <img src={src} alt="" className="relative h-full w-full object-contain" onError={() => setIdx((i) => i + 1)} />
        </>
      ) : (
        src && <img src={src} alt="" className="h-full w-full object-cover" onError={() => setIdx((i) => i + 1)} />
      )}
      {shots.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => onSelect(cur - 1)}
            disabled={cur <= min}
            aria-label="Previous screenshot"
            className={cx(HERO_BTN, 'absolute left-3 top-1/2 -translate-y-1/2')}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => onSelect(cur + 1)}
            disabled={cur >= shots.length - 1}
            aria-label="Next screenshot"
            className={cx(HERO_BTN, 'absolute right-3 top-1/2 -translate-y-1/2')}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => onExpand(Math.max(0, cur))}
            aria-label="View screenshots full screen"
            title="Full screen"
            className={cx(HERO_BTN, 'absolute right-[68px] top-3.5 h-11 w-11')}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
            </svg>
          </button>
          {shot && (
            <span className="absolute bottom-3 left-3 rounded-full bg-black/55 px-2.5 py-0.5 font-mono text-[11px] text-white">
              {cur + 1} / {shots.length}
            </span>
          )}
        </>
      )}
    </div>
  )
}
