import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { api } from '../../api'
import type { Settings, SteamTestResult } from '../../types'
import { cx, plural } from '../../lib/format'
import { Ext, InlineField, Row, Status, TextButton } from './parts'
import { steamIdText } from './accountText'
import type { SaveFn } from './useSettingsSave'
import { errorText } from '../../lib/errors'

/** Steam's sign-in, Web API key and SteamID. `inWizard`: open from the
 *  start, and the sign-in comes back to the setup wizard, or with
 *  `then="player"` to a player's own setup. */
export function SteamRow({
  s,
  save,
  inWizard = false,
  then = 'setup',
}: {
  s: Settings
  save: SaveFn
  inWizard?: boolean
  then?: 'setup' | 'player'
}) {
  const [open, setOpen] = useState(inWizard)
  const [test, setTest] = useState<{ ok: SteamTestResult } | { error: string } | null>(null)
  const steamTest = useMutation({
    mutationFn: api.steamTest,
    onSuccess: (r) => setTest({ ok: r }),
    onError: (e) => setTest({ error: errorText(e) }),
  })
  const tested = test && 'ok' in test
  const keyText = tested ? 'API key works' : s.steam_api_key_set ? 'key saved' : 'no API key'

  // Who the account is goes on a line of its own under the row, the row's
  // full width: beside Change it ran over the name, since a persona can be
  // any length (Windows retest). The right side keeps the short key status.
  const who = steamIdText(s)
  const status = s.steam_id ? (
    <Status
      tone={s.steam_api_key_set ? 'good' : 'warn'}
      title={`${who} · ${keyText}${s.steam_api_key_set ? '' : '. Without a Web API key, games come from the Steam client’s files only'}`}
    >
      {tested ? 'API key works' : s.steam_api_key_set ? 'Key saved' : 'No API key'}
    </Status>
  ) : (
    <Status tone="dim">Not signed in</Status>
  )

  return (
    <Row
      name="Steam"
      desc="Library, playtime and installs"
      right={
        <>
          {status}
          <TextButton aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            {open ? 'Done' : s.steam_id ? 'Change' : 'Set up'}
          </TextButton>
        </>
      }
    >
      {s.steam_id && (
        <div className={cx('-mt-2 flex min-w-0 items-center gap-2 text-[13.5px] text-muted', open && 'mb-3')} title={who}>
          {s.steam_avatar && <img src={s.steam_avatar} alt="" className="h-[18px] w-[18px] shrink-0 rounded-full object-cover" />}
          <span className="truncate">{who}</span>
        </div>
      )}
      {open && (
        <div className="space-y-3 pb-1">
          <div className="flex flex-wrap items-center gap-3">
            <a href={inWizard ? `/api/v1/steam/login?then=${then}` : '/api/v1/steam/login'} className="btn-outline">
              {s.steam_id ? 'Sign in with a different account' : 'Sign in with Steam'}
            </a>
            <button
              type="button"
              className="btn-outline"
              disabled={steamTest.isPending || !s.steam_id || !s.steam_api_key_set}
              title={!s.steam_api_key_set ? 'Paste a Web API key below first' : undefined}
              onClick={() => steamTest.mutate()}
            >
              {steamTest.isPending ? 'Testing…' : 'Test API key'}
            </button>
            {!s.steam_api_key_set && <span className="text-sm text-dim">Paste a key below to test it.</span>}
            {test && 'ok' in test && (
              <span className="text-sm text-good">
                Works · {test.ok.persona_name ?? 'signed in'} · {plural(test.ok.game_count, 'game')}
              </span>
            )}
            {test && 'error' in test && (
              <span className="text-sm text-bad">
                {test.error}
                {s.steam_api_key_set && (
                  <>
                    . If the key is right, your profile's game details may be private:{' '}
                    <Ext href="https://steamcommunity.com/my/edit/settings">Steam privacy settings</Ext>.
                  </>
                )}
              </span>
            )}
          </div>
          <InlineField
            label={<span className="w-16 shrink-0">API key</span>}
            secret
            value=""
            placeholder={s.steam_api_key_set ? 'Saved. Paste a new one to replace it' : 'Paste your Steam Web API key'}
            className="font-mono text-xs"
            onCommit={(v) => save({ steam_api_key: v }, 'Steam API key', { inline: true })}
          />
          <InlineField
            label={<span className="w-16 shrink-0">SteamID</span>}
            value={s.steam_id ?? ''}
            placeholder="17-digit SteamID64"
            inputMode="numeric"
            className="font-mono text-xs"
            onCommit={(v) => save({ steam_id: v }, v ? 'SteamID' : 'SteamID cleared, back to auto-detect', { inline: true })}
          />
          <p className="m-0 text-[13px] leading-relaxed text-dim">
            The key is free at <Ext href="https://steamcommunity.com/dev/apikey">steamcommunity.com/dev/apikey</Ext>; use{' '}
            <span className="font-mono text-[11.5px]">localhost</span> as the domain. Your Steam game details need to be public.
            Clear the SteamID to go back to auto-detect.
          </p>
        </div>
      )}
    </Row>
  )
}
