import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '../../api'
import { useToast } from '../useToast'
import { cx } from '../../lib/format'
import { Ext, Row, Status, TextButton } from './parts'
import { GogBookmark } from '../setup/GogBookmark'
import { keys, useGog } from '../../lib/queries'
import { errorText } from '../../lib/errors'

/** Connect opens a native GOG login window on this computer (GOG only redirects
 *  to its own page, so a browser tab can't hand the code back). Pasting the
 *  address it ends on is the fallback, and the only way when `noWindow`
 *  (no desktop, or another device; the setup wizard knows). */
/** GOG's sign-in: its window on the server's desktop, or, where none can
 *  open (`noWindow`: Docker, another device), the "Send to UpNext" bookmark,
 *  which comes back to `back`; pasting the address is the
 *  way round for both. */
export function GogRow({ noWindow: noWindowHere = false, back = '/settings' }: { noWindow?: boolean; back?: string }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [manual, setManual] = useState(false)
  // The window was refused (no desktop where UpNext runs): the bookmark from then on.
  const [refused, setRefused] = useState(false)
  const noWindow = noWindowHere || refused
  // Where no window can open: the paste form rather than the bookmark.
  const [paste, setPaste] = useState(false)
  const [code, setCode] = useState('')
  const gog = useGog({
    refetchInterval: (q) => (q.state.data?.login_pending ? 1500 : false),
  })
  const connected = gog.data?.connected === true
  const pending = gog.data?.login_pending === true

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: keys.profile })
    qc.invalidateQueries({ queryKey: keys.settings })
    qc.invalidateQueries({ queryKey: keys.config })
  }

  // Report how the login window ended (once per pending -> done transition).
  const wasPending = useRef(false)
  useEffect(() => {
    if (pending) {
      wasPending.current = true
      return
    }
    if (!wasPending.current || !gog.data) return
    wasPending.current = false
    if (gog.data.connected) {
      invalidate()
      toast.success('GOG connected', gog.data.username ? `Signed in as ${gog.data.username}` : undefined)
    } else if (gog.data.login_error) {
      toast.error("GOG login didn't finish", gog.data.login_error)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, gog.data])

  const login = useMutation({
    mutationFn: (c: string) => api.gogLogin(c),
    onSuccess: (st) => {
      qc.setQueryData(keys.gog, st)
      invalidate()
      setCode('')
      setManual(false)
      toast.success('GOG connected', st.username ? `Signed in as ${st.username}` : undefined)
    },
  })
  const openWindow = useMutation({
    mutationFn: api.gogWindow,
    onSuccess: (st) => qc.setQueryData(keys.gog, st),
    onError: (e) => {
      toast.error("Couldn't open the GOG login", errorText(e))
      if (e instanceof ApiError && e.status === 409) setRefused(true)
      setManual(true)
    },
  })
  const logout = useMutation({
    mutationFn: api.gogLogout,
    onSuccess: (st) => {
      qc.setQueryData(keys.gog, st)
      invalidate()
      toast.info('GOG disconnected')
    },
    onError: (e) => toast.error("Couldn't disconnect", errorText(e)),
  })

  let right
  if (gog.isLoading) right = <Status tone="dim">Checking…</Status>
  else if (gog.isError) right = <Status tone="dim">Status unavailable</Status>
  else if (connected)
    right = (
      <>
        <Status tone="good">{gog.data?.username ?? 'Connected'}</Status>
        <TextButton disabled={logout.isPending} onClick={() => logout.mutate()}>
          Disconnect
        </TextButton>
      </>
    )
  else
    right = (
      <>
        {pending ? (
          <Status tone="dim">
            <span className="animate-pulse">Waiting for the GOG window…</span>
          </Status>
        ) : (
          <Status tone={gog.data?.login_error ? 'bad' : 'dim'} title={gog.data?.login_error ?? undefined}>
            {gog.data?.login_error ? "Login didn't finish" : 'Not connected'}
          </Status>
        )}
        {pending || manual || noWindow ? (
          <TextButton aria-expanded={manual} onClick={() => setManual((m) => !m)}>
            {manual ? 'Hide' : noWindow ? 'Connect' : 'Paste instead'}
          </TextButton>
        ) : (
          <TextButton disabled={openWindow.isPending} onClick={() => openWindow.mutate()}>
            Connect
          </TextButton>
        )}
      </>
    )

  return (
    <Row name="GOG" desc={pending ? 'Finish signing in in the window that opened on this computer' : 'Playtime from GOG and Galaxy'} right={right}>
      {!connected && !pending && !manual && !noWindow && !gog.isLoading && (
        <p className="m-0 pb-1 text-[13px] leading-relaxed text-dim">
          Connect opens GOG’s sign-in in a window of its own on this computer, which may open behind this one. Google doesn’t allow
          signing in inside an app’s window: if you sign in to GOG with Google, or another account’s sign-in doesn’t finish there,{' '}
          <button
            type="button"
            className="text-muted underline decoration-underline underline-offset-4 hover:text-ink hover:decoration-accent"
            onClick={() => setManual(true)}
          >
            paste instead
          </button>
          .
        </p>
      )}
      {!connected && manual && noWindow && !paste && <GogBookmark back={back} onPaste={() => setPaste(true)} />}
      {!connected && (manual || pending) && (!noWindow || paste) && (
        <div className="space-y-2 pb-1">
          <p className="m-0 text-[13px] leading-relaxed text-dim">
            {pending ? 'No window? ' : ''}Sign in on GOG's own{' '}
            {gog.data?.auth_url ? <Ext href={gog.data.auth_url}>login page</Ext> : 'login page'}. It ends on a blank page: paste
            that page's address here within a few minutes.
          </p>
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (code.trim()) login.mutate(code.trim())
            }}
          >
            <input
              className={cx('field min-w-0 flex-1 font-mono text-xs', login.isError && 'border-bad')}
              placeholder="Paste the address or code"
              aria-label="GOG login address or code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              autoComplete="off"
            />
            <button type="submit" className="btn-outline" disabled={!code.trim() || login.isPending}>
              {login.isPending ? 'Connecting…' : 'Connect'}
            </button>
          </form>
          {login.isError && (
            <p role="alert" className="m-0 text-[12.5px] text-bad">
              {errorText(login.error)}
            </p>
          )}
          {!pending && !noWindow && (
            <TextButton disabled={openWindow.isPending} onClick={() => openWindow.mutate()}>
              {openWindow.isIdle && !gog.data?.login_error ? 'Use the login window instead' : 'Try the login window again'}
            </TextButton>
          )}
        </div>
      )}
    </Row>
  )
}
