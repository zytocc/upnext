/** What "Hide this game" does, as docs/players.md's "Hiding games" says it:
 *  shown under Lists › Hidden by me with several players. */
const HIDING_HELP = [
  'Just from me takes a game out of your library, search and picks. From everyone else keeps your copy out of every other player’s UpNext, unless they own the game too. From everyone does both.',
  'Hiding says nothing about your taste; Not for me does. Hidden games are listed here, behind your PIN if you have one.',
  'Anyone who can open this computer’s files can still find a hidden game. To keep a game out of UpNext completely, hide it in Steam.',
]

export function HidingHelp() {
  return (
    <details className="mt-6 max-w-[760px] text-[14.5px] text-muted">
      <summary className="min-h-10 cursor-pointer py-2 text-ink">What hiding does</summary>
      <div className="flex flex-col gap-2 pb-2">
        {HIDING_HELP.map((p) => (
          <p key={p.slice(0, 20)} className="m-0 leading-[1.6]">
            {p}
          </p>
        ))}
      </div>
    </details>
  )
}
