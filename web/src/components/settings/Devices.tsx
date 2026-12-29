import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api'
import type { NewToken, Settings, TokenScope } from '../../types'
import { useToast } from '../useToast'
import { absoluteTime, relativeTime } from '../../lib/format'
import { Checkbox, InlineField, Row, Section, Segmented, Status, TextButton } from './parts'
import type { SaveFn } from './useSettingsSave'
import { pinOk, possessive, usePlayers } from '../../lib/players'
import { PinField } from '../players/PinField'
import { SignInRows } from './SignIn'
import { errorText } from '../../lib/errors'
import { OnlyHere, AddDevice } from './AddDevice'
import { Made } from './NewTokenRow'
import { Found, ThisWindow } from './NetworkRows'

const SCOPES: { value: TokenScope; label: string }[] = [
  { value: 'read', label: 'Read' },
  { value: 'full', label: 'Full' },
]

const SCOPE_TEXT: Record<TokenScope, string> = {
  read: 'Read: looks, changes nothing',
  full: 'Full: everything, picks and settings too',
}

/** Settings › Devices and API: the address other devices use, and
 *  the tokens that let a script or another device use the API. */
export function DevicesSection({ s, save }: { s: Settings; save: SaveFn }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [name, setName] = useState('')
  const [scope, setScope] = useState<TokenScope>('read')
  const [made, setMade] = useState<NewToken | null>(null)
  const [revoking, setRevoking] = useState<number | null>(null)
  // With two or more players, a token can act for one of them alone.
  const { players, current, bound, multi } = usePlayers()
  // Who gets in is the household's first player's to set.
  const first = !bound && current != null && players.every((p) => p.id >= current.id)
  const [forPlayer, setForPlayer] = useState('anyone')
  const playerName = (id: number | null | undefined) => players.find((p) => p.id === id)?.name
  // Bound to a player with a PIN, the token acts as them without one, so it takes theirs.
  const pinned = players.find((p) => String(p.id) === forPlayer && p.has_pin)
  const [tokenPin, setTokenPin] = useState('')

  const tokens = useQuery({ queryKey: ['tokens'], queryFn: api.tokens })
  const create = useMutation({
    mutationFn: () => api.createToken(name.trim(), scope, forPlayer === 'anyone' ? null : Number(forPlayer), pinned ? tokenPin : null),
    onSuccess: (t) => {
      setMade(t)
      setName('')
      setTokenPin('')
      qc.invalidateQueries({ queryKey: ['tokens'] })
    },
    onError: (e) => toast.error("Couldn't make the token", errorText(e)),
  })
  const revoke = useMutation({
    mutationFn: api.revokeToken,
    onSuccess: (_, id) => {
      setRevoking(null)
      if (made?.id === id) setMade(null)
      qc.invalidateQueries({ queryKey: ['tokens'] })
      toast.success('Revoked', 'It stopped working at once')
    },
    onError: (e) => toast.error("Couldn't revoke it", errorText(e)),
  })

  // A browser signed in with the identity provider signs itself out: its
  // token goes, and the app asks to pair or sign in again.
  const signOut = useMutation({
    mutationFn: api.oidcLogout,
    onSuccess: () => window.dispatchEvent(new Event('upnext:unpaired')),
    onError: (e) => toast.error("Couldn't sign out", errorText(e)),
  })

  const list = tokens.data?.tokens ?? []
  const listen = `${s.listen.host}:${s.listen.port}`

  return (
    <Section id="devices" title="Devices and API" desc="This computer needs nothing. A phone pairs; scripts use a token.">
      <Row
        name="Allow other devices"
        desc={
          s.listen.other_devices
            ? `Listening on ${listen}: your network too`
            : `Listening on ${listen}: only this computer, or a proxy in front`
        }
      >
        <Checkbox
          checked={s.listen.other_devices}
          disabled={s.listen.forced}
          onChange={(v) => void save({ allow_other_devices: v }, v ? 'Other devices can reach UpNext' : 'Only this computer now')}
          note={s.listen.forced ? 'Set by UPNEXT_HOST, so it stays on.' : undefined}
        >
          Listen on the network, not just this computer
        </Checkbox>
        {s.listen.error && (
          <p className="m-0 mt-1.5 max-w-[760px] text-[13.5px] text-bad" role="alert">
            {s.listen.error}
          </p>
        )}
        <p className="m-0 mt-1.5 max-w-[760px] text-[13.5px] text-dim">
          Nothing from another device works until it's paired or has a token. Over plain HTTP, UpNext takes them only from your own network.
        </p>
      </Row>

      <Found s={s} save={save} />

      <ThisWindow here={s.listen.this_computer} />

      <AddDevice here={s.listen.this_computer} container={s.listen.container} />

      <Row
        name="Address for other devices"
        desc="Optional: the name and port they type, or your proxy's https:// address"
      >
        <InlineField
          label={<span className="sr-only">Address for other devices</span>}
          wrapClassName="max-w-[460px]"
          className="w-full"
          value={s.public_url ?? ''}
          placeholder="http://upnext.lan:8787"
          disabled={s.public_url_source === 'env'}
          onCommit={(v) => save({ public_url: v || null }, v ? `Other devices use ${v}` : 'Address cleared', { inline: true })}
        />
        <p className="m-0 mt-1.5 max-w-[760px] text-[13.5px] text-dim">
          {s.public_url_source === 'env' && 'Set by UPNEXT_PUBLIC_URL. '}
          UpNext answers requests addressed to it, Steam sign-in comes back to it, and Add a device shows it. Left empty, a device with a
          token can use whatever address reaches UpNext.
        </p>
      </Row>

      <Row
        name="HTTPS"
        desc={
          s.listen.https ? (
            <Status tone="good">On, on the same port as plain HTTP</Status>
          ) : (
            'Off: plain HTTP, for your own network only'
          )
        }
      >
        <div className="flex max-w-[760px] flex-col gap-1">
          <div className="text-[13.5px] text-dim">Certificate (PEM, with its chain)</div>
          <InlineField
            label={<span className="sr-only">Certificate (PEM, with its chain)</span>}
            wrapClassName="max-w-[560px]"
            className="w-full font-mono text-[12.5px]"
            value={s.tls_cert ?? ''}
            placeholder="/etc/ssl/upnext/fullchain.pem"
            onCommit={(v) => save({ tls_cert: v || null }, v ? 'Certificate saved' : 'Certificate cleared', { inline: true })}
          />
          <div className="text-[13.5px] text-dim">Private key</div>
          <InlineField
            label={<span className="sr-only">Private key</span>}
            wrapClassName="max-w-[560px]"
            className="w-full font-mono text-[12.5px]"
            value={s.tls_key ?? ''}
            placeholder="/etc/ssl/upnext/privkey.pem"
            onCommit={(v) => save({ tls_key: v || null }, v ? 'Key saved' : 'Key cleared', { inline: true })}
          />
        </div>
        <p className="m-0 mt-1.5 max-w-[760px] text-[13.5px] text-dim">
          Files on the computer UpNext runs on, set only there. Or skip this and put a proxy in front:{' '}
          <span className="font-mono text-[12px]">tailscale serve</span> gives a trusted certificate with no setup (docs/other-devices.md, "HTTPS and
          proxies").
        </p>
      </Row>

      {first && <SignInRows s={s} save={save} />}

      <div className="border-b border-line py-3.5">
        <div className="text-[15.5px] font-bold">Make a token</div>
        <div className="mt-0.5 text-[13.5px] text-dim">
          For a script, a dashboard or another device: it sends <span className="font-mono text-[12px]">Authorization: Bearer upnext_…</span>.
        </div>
        {!s.listen.this_computer && (
          <div className="mt-2">
            <OnlyHere container={s.listen.container} what="token create --name NAME --scope read|full" />
          </div>
        )}
        <form
          className={`mt-3 flex-wrap items-end gap-x-3 gap-y-2 ${s.listen.this_computer ? 'flex' : 'hidden'}`}
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim() && !create.isPending && (!pinned || pinOk(tokenPin))) create.mutate()
          }}
        >
          <label className="flex min-w-0 flex-1 basis-[220px] flex-col gap-1 text-[13.5px] text-dim">
            What it's for
            <input className="field text-sm" value={name} maxLength={60} placeholder="phone, Home Assistant" onChange={(e) => setName(e.target.value)} />
          </label>
          <Segmented label="Scope" options={SCOPES} value={scope} onChange={setScope} />
          {multi && (
            <label className="flex flex-col gap-1 text-[13.5px] text-dim">
              Acts for
              <select
                className="field text-sm"
                value={forPlayer}
                onChange={(e) => {
                  setForPlayer(e.target.value)
                  setTokenPin('')
                }}
              >
                <option value="anyone">Whoever it names, else the default player</option>
                {players.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name} alone
                  </option>
                ))}
              </select>
            </label>
          )}
          {pinned && <PinField name={pinned.name} value={tokenPin} onChange={setTokenPin} />}
          <button type="submit" className="btn-outline" disabled={!name.trim() || create.isPending || (!!pinned && !pinOk(tokenPin))}>
            {create.isPending ? 'Making…' : 'Make token'}
          </button>
          <p className="m-0 w-full text-[13.5px] text-dim">{SCOPE_TEXT[scope]}. Picks need Full: each one is an AI call.</p>
        </form>
        {made && <Made token={made} onDone={() => setMade(null)} />}
      </div>

      {tokens.isError && <p className="py-3 text-sm text-bad">Couldn't load the tokens: {errorText(tokens.error)}</p>}
      {tokens.data && list.length === 0 && <p className="m-0 border-b border-line py-3 text-sm text-dim">No tokens yet.</p>}
      {list.length > 0 && (
        <ul className="m-0 list-none p-0" aria-label="Tokens">
          {list.map((t) => (
            <li key={t.id} className="border-b border-line py-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <div className="min-w-0 flex-1 basis-[300px]">
                  <div className="text-[15px]">
                    <span className="font-semibold">{t.name}</span>
                    <span className="text-muted"> · {t.scope === 'full' ? 'Full' : 'Read'}</span>
                    {t.kind === 'device' && <span className="text-muted"> · paired device</span>}
                    {t.kind === 'oidc' && <span className="text-muted"> · signed in with the identity provider</span>}
                    {t.player_id != null && playerName(t.player_id) && (
                      <span className="text-muted"> · {possessive(playerName(t.player_id) ?? '')}</span>
                    )}
                    {tokens.data?.current === t.id && <span className="text-accent"> · this device</span>}
                  </div>
                  <div className="text-[13.5px] text-dim">
                    <span className="font-mono text-[12px]">{t.hint}…</span>
                    {' · made '}
                    <span title={absoluteTime(t.created_at)}>{relativeTime(t.created_at)}</span>
                    {' · '}
                    {t.last_used_at ? (
                      <span title={absoluteTime(t.last_used_at)}>used {relativeTime(t.last_used_at)}</span>
                    ) : (
                      'never used'
                    )}
                  </div>
                </div>
                {t.kind === 'oidc' && tokens.data?.current === t.id ? (
                  <TextButton onClick={() => signOut.mutate()} disabled={signOut.isPending}>
                    Sign out
                  </TextButton>
                ) : (
                  <TextButton aria-expanded={revoking === t.id} aria-label={`Revoke ${t.name}`} onClick={() => setRevoking((r) => (r === t.id ? null : t.id))}>
                    Revoke
                  </TextButton>
                )}
              </div>
              {revoking === t.id && (
                <div className="flex flex-col gap-2.5 pt-3">
                  <p className="m-0 max-w-[760px] text-[14px] text-muted">
                    Revoke {t.name}? Whatever uses it stops working at once{tokens.data?.current === t.id ? ', this device included' : ''}.
                  </p>
                  <div className="flex items-center gap-2">
                    <button type="button" className="btn-outline text-bad" disabled={revoke.isPending} onClick={() => revoke.mutate(t.id)}>
                      {revoke.isPending ? 'Revoking…' : 'Revoke'}
                    </button>
                    <TextButton onClick={() => setRevoking(null)}>Cancel</TextButton>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="m-0 pt-3 text-[13.5px] text-dim">
        Tokens work from the terminal too: <span className="font-mono text-[12px]">upnext token create --name phone --scope read</span>,{' '}
        <span className="font-mono text-[12px]">upnext token list</span> and <span className="font-mono text-[12px]">upnext token revoke</span>.
      </p>
    </Section>
  )
}
