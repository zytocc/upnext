import { useEffect, useRef, type RefObject } from 'react'

const CONTROLS =
  'a, button, input, select, textarea, label, summary, [data-opens-game], [role="button"], [role="dialog"], [role="menu"], [role="status"], [role="alert"]'

/** Focus and closing for a sheet beside a page that stays usable. Focus
 *  starts on Close and goes back after. Esc or a click on empty page closes.
 *  The sheet `onTop` takes Esc before one under it. */
export function useSideSheet({
  panelRef,
  closeRef,
  onClose,
  onTop = false,
  closeOnHeaderLinks = false,
}: {
  panelRef: RefObject<HTMLElement | null>
  closeRef: RefObject<HTMLElement | null>
  onClose: () => void
  onTop?: boolean
  closeOnHeaderLinks?: boolean
}) {
  // A new onClose must not run the focus effect again.
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      if (onTop) e.stopPropagation()
      onCloseRef.current()
    }
    const onClick = (e: MouseEvent) => {
      const t = e.target as Element | null
      if (!t || !t.isConnected || panelRef.current?.contains(t)) return
      if (closeOnHeaderLinks && t.closest('header a')) return onCloseRef.current()
      if (!t.closest(CONTROLS)) onCloseRef.current()
    }
    document.addEventListener('keydown', onKey, onTop)
    document.addEventListener('click', onClick)
    return () => {
      document.removeEventListener('keydown', onKey, onTop)
      document.removeEventListener('click', onClick)
      before?.focus?.()
    }
  }, [panelRef, closeRef, onTop, closeOnHeaderLinks])
}
