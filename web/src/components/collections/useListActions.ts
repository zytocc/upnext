import { useCallback, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '../../api'
import type { GameView, OverrideStatus, SecondChanceAnswer, TaskId, WishlistEntry, WishlistResponse } from '../../types'
import { errorText } from '../../lib/errors'
import { setRunningJob } from '../../lib/queries'
import { overrideMeta } from '../../lib/statuses'
import { useOfferNextInSeries } from '../nextInSeries'
import { PLAY_LATER_KEY } from '../pick/useGameActions'
import type { Reasons } from '../StatusMenu'
import { useToast } from '../useToast'
import type { WishAnswer } from './Wishlist'

const WISH_DONE: Record<WishAnswer, string> = {
  suggested: 'back with the suggestions',
  wishlisted: 'on your wishlist',
  dismissed: 'not suggested again',
  owned_elsewhere: 'noted that you own it, so not suggested again',
}

const SECOND_CHANCE_DONE: Record<SecondChanceAnswer, string> = {
  willing: 'back on your shelf, for one more try',
  still_no: 'out of picks for good',
  not_for_me: 'never recommended again',
}

/** What the rows and buttons on the Lists page do. */
export function useListActions() {
  const qc = useQueryClient()
  const toast = useToast()
  const offerNext = useOfferNextInSeries()
  const [busy, setBusy] = useState<Set<number>>(() => new Set())

  // Resolves once the lists on screen have been fetched again.
  const refresh = useCallback(
    () =>
      Promise.all(
        [PLAY_LATER_KEY[0], 'games', 'stats', 'collections', 'history', 'game', 'second-chances'].map((key) =>
          qc.invalidateQueries({ queryKey: [key] }),
        ),
      ),
    [qc],
  )

  const undo = (name: string, back: () => Promise<unknown>) => ({
    label: 'Undo',
    onClick: () => void back().catch((e) => toast.error(`Couldn't undo ${name}`, errorText(e))),
  })

  // The row stays busy until the refreshed list is on screen, so its buttons
  // can't be pressed again in the moment between the answer and the refresh.
  const withBusy = async (id: number, f: () => Promise<void>) => {
    setBusy((s) => new Set(s).add(id))
    try {
      await f()
    } finally {
      await refresh()
      setBusy((s) => {
        const next = new Set(s)
        next.delete(id)
        return next
      })
    }
  }

  const removeLater = (g: GameView) =>
    withBusy(g.id, async () => {
      try {
        await api.removeFromLater(g.id)
        qc.setQueryData<GameView[]>(PLAY_LATER_KEY, (cur) => cur?.filter((x) => x.id !== g.id))
        toast.success(`Removed ${g.name}`, undefined, undo(g.name, () => api.saveForLater(g.id).then(refresh)))
      } catch (e) {
        toast.error(`Couldn't remove ${g.name}`, errorText(e))
      }
    })

  const setStatus = (g: GameView, next: OverrideStatus | null, reasons?: Reasons) =>
    withBusy(g.id, async () => {
      const prev = g.override
      try {
        await api.setOverride(g.id, next, reasons)
        const word = overrideMeta(next)?.label
        toast.success(next ? `${g.name}: ${word}` : `${g.name}: status cleared`, undefined, undo(g.name, () => api.setOverride(g.id, prev).then(refresh)))
        offerNext(g.id, next)
      } catch (e) {
        toast.error(`Couldn't update ${g.name}`, errorText(e))
      }
    })

  const answer = (g: GameView, a: SecondChanceAnswer) =>
    withBusy(g.id, async () => {
      try {
        await api.secondChance(g.id, { answer: a })
        toast.success(`${g.name}: ${SECOND_CHANCE_DONE[a]}`, undefined, undo(g.name, () => api.secondChance(g.id, { undo: true }).then(refresh)))
      } catch (e) {
        toast.error(`Couldn't answer for ${g.name}`, errorText(e))
      }
    })

  const saveReasons = async (g: GameView, codes: string[], note: string | null) => {
    let ok = false
    await withBusy(g.id, async () => {
      try {
        await api.secondChance(g.id, { reasons: { codes, note } })
        ok = true
      } catch (e) {
        toast.error(`Couldn't save that for ${g.name}`, errorText(e))
      }
    })
    return ok
  }

  const startTask = async (task: TaskId, title: string, detail: string, failed: string) => {
    try {
      setRunningJob(qc, await api.runTask(task))
      toast.info(title, detail)
    } catch (e) {
      toast.error(failed, errorText(e))
    }
  }
  const checkNow = () =>
    startTask('second_chances', 'Checking second chances', 'Reading recent reviews first; Activity shows how far it is.', "Couldn't start the check")
  const findGems = () =>
    startTask('hidden_gems', 'Finding hidden gems', 'The AI rates the games not rated yet; Activity shows how far it is.', "Couldn't start finding hidden gems")
  const updateWishlist = () =>
    startTask('wishlist', 'Updating the wishlist', 'Reading your Steam wishlist and your series; Activity shows how far it is.', "Couldn't start the update")

  const wishBusy = useMemo(() => new Set([...busy].filter((id) => id < 0).map((id) => -id)), [busy])

  const answerWish = (e: WishlistEntry, a: WishAnswer) =>
    // Wishlist rows aren't games, so their busy marks are negative.
    withBusy(-e.id, async () => {
      try {
        qc.setQueryData(['wishlist'], await api.wishlistSet(e.id, a))
        const prev = e.state
        toast.success(`${e.name}: ${WISH_DONE[a]}`, undefined, undo(e.name, () => api.wishlistSet(e.id, prev === 'in_library' ? 'suggested' : prev).then((d) => qc.setQueryData(['wishlist'], d))))
      } catch (err) {
        toast.error(`Couldn't update ${e.name}`, errorText(err))
      }
    })

  const addWish = async (name: string) => {
    try {
      const before = new Set(qc.getQueryData<WishlistResponse>(['wishlist'])?.wishlist.map((e) => e.id))
      const d = await api.wishlistAdd({ name })
      qc.setQueryData<WishlistResponse>(['wishlist'], d)
      const added = d.wishlist.find((e) => !before.has(e.id))
      toast.success(added ? `${added.name} is on your wishlist` : 'It was on your wishlist already')
      return true
    } catch (e) {
      toast.error(`Couldn't add ${name}`, errorText(e))
      return false
    }
  }

  return { busy, wishBusy, refresh, removeLater, setStatus, answer, saveReasons, checkNow, findGems, updateWishlist, answerWish, addWish }
}
