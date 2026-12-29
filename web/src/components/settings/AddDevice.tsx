import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api'
import type { Pairing } from '../../types'
import { useToast } from '../useToast'
import { Segmented, TextButton } from './parts'
import { pinOk, usePlayers } from '../../lib/players'
import { PinField } from '../players/PinField'
import { errorText } from '../../lib/errors'

/** Tokens and pairing codes are made only on the computer UpNext runs on,
 *  so a token or a paired device can't hand out more access. */
const ONLY_HERE = 'Only on the computer UpNext runs on.'

/** In UpNext's container nobody is that computer: a terminal on
 *  the host makes codes and tokens. */
export function OnlyHere({ container, what }: { container: boolean; what: 'pair' | 'token create --name NAME --scope read|full' }) {
  if (!container) return <p className="m-0 text-[13.5px] text-dim">{ONLY_HERE}</p>
  return (
    <p className="m-0 text-[13.5px] text-dim">
      UpNext runs in a container, so a terminal on its host makes {what === 'pair' ? 'codes' : 'tokens'}:{' '}
      <span className="font-mono text-[12px] break-all">docker exec upnext upnext {what}</span>
    </p>
  )
}

/** Seconds left until `at` (Unix seconds), ticking. */
function useSecondsLeft(at: number | null) {
  const [now, setNow] = useState(() => Date.now() / 1000)
  useEffect(() => {
    if (at == null) return
    const t = window.setInterval(() => setNow(Date.now() / 1000), 1000)
    return () => window.clearInterval(t)
  }, [at])
  return at == null ? 0 : Math.max(0, Math.round(at - now))
}

export function AddDevice({ here, container }: { here: boolean; container: boolean }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [shown, setShown] = useState<Pairing | null>(null)
  const left = useSecondsLeft(shown?.expires_at ?? null)
  // Whose device: one player's, preselected as whoever is playing
  // here, or everyone's, which asks who's playing like this computer.
  const { players, current, multi } = usePlayers()
  const [owner, setOwner] = useState<string | null>(null)
  const whose = owner ?? (current ? String(current.id) : 'shared')
  // A device that will be a PIN player's takes their PIN, as switching to them does.
  const pinned = multi ? players.find((p) => String(p.id) === whose && p.has_pin) : undefined
  const [pin, setPin] = useState('')
  const start = useMutation({
    mutationFn: () => api.startPairing(undefined, multi ? (whose === 'shared' ? 'shared' : Number(whose)) : undefined, pinned ? pin : null),
    onSuccess: (p) => {
      setShown(p)
      setPin('')
    },
    onError: (e) => toast.error("Couldn't make a code", errorText(e)),
  })
  const end = useMutation({ mutationFn: api.endPairing, onSettled: () => setShown(null) })
  // While a code is up, look every few seconds whether it was used: gone
  // before it ran out means a device paired.
  const code = shown?.code ?? null
  const expiresAt = shown?.expires_at ?? 0
  useEffect(() => {
    if (code == null) return
    const look = window.setInterval(() => {
      if (Date.now() / 1000 > expiresAt - 1) return
      api
        .pairing()
        .then((now) => {
          if (now?.code === code) return
          setShown(null)
          if (now === null) {
            qc.invalidateQueries({ queryKey: ['tokens'] })
            toast.success('Paired', 'The new device is in the list below')
          }
        })
        .catch(() => {})
    }, 3000)
    return () => window.clearInterval(look)
  }, [code, expiresAt, qc, toast])
  const expired = shown != null && left === 0

  return (
    <div className="border-b border-line py-3.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-[300px]">
          <div className="text-[15.5px] font-bold">Add a device</div>
          <div className="mt-0.5 text-[13.5px] text-dim">A phone or another computer's browser: open the address on it, then type the code.</div>
        </div>
        {!here && <OnlyHere container={container} what="pair" />}
        {here && !shown && (
          <button type="button" className="btn-outline" disabled={start.isPending || (!!pinned && !pinOk(pin))} onClick={() => start.mutate()}>
            {start.isPending ? 'Making a code…' : 'Add a device'}
          </button>
        )}
      </div>
      {here && !shown && multi && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <Segmented
            label="Whose device is it?"
            options={[...players.map((p) => ({ value: String(p.id), label: p.name })), { value: 'shared', label: 'Everyone’s' }]}
            value={whose}
            onChange={(o) => {
              setOwner(o)
              setPin('')
            }}
          />
          <span className="text-[13.5px] text-dim">
            {whose === 'shared' ? 'Everyone’s: it asks who’s playing, like this computer.' : 'It acts for them alone and can’t switch.'}
          </span>
          {pinned && <PinField className="w-full" name={pinned.name} value={pin} onChange={setPin} />}
        </div>
      )}
      {shown && (
        <div className="mt-3 flex flex-wrap items-start gap-5 rounded-sm border border-line p-4" role="status">
          {shown.qr_svg && !expired && (
            <img
              className="h-[168px] w-[168px] shrink-0 rounded-sm bg-white p-1.5"
              alt={`QR code for ${shown.address}`}
              src={`data:image/svg+xml;utf8,${encodeURIComponent(shown.qr_svg)}`}
            />
          )}
          <div className="flex min-w-0 flex-1 basis-[240px] flex-col gap-2">
            {shown.address ? (
              <p className="m-0 text-[14px]">
                <span className="text-muted">On the device, open </span>
                <span className="font-mono text-[13px] break-all">{shown.address}</span>
              </p>
            ) : (
              <p className="m-0 text-[14px] text-warn">
                UpNext only listens on this computer: turn on Allow other devices above, or set the address other devices use.
              </p>
            )}
            {expired ? (
              <p className="m-0 text-[14px] text-dim">The code ran out.</p>
            ) : (
              <>
                <div className="font-mono text-[34px] font-bold tracking-[0.3em]" aria-label={`Code ${shown.code.split('').join(' ')}`}>
                  {shown.code}
                </div>
                <p className="m-0 text-[13.5px] text-dim">
                  Works once, for {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')} more. Five wrong tries end it.
                </p>
              </>
            )}
            <div className="flex items-center gap-2">
              {expired ? (
                <button type="button" className="btn-outline" onClick={() => start.mutate()}>
                  New code
                </button>
              ) : (
                <TextButton onClick={() => end.mutate()}>Cancel</TextButton>
              )}
              {expired && <TextButton onClick={() => setShown(null)}>Done</TextButton>}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
