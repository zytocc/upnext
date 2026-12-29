import { useState } from 'react'
import type { Settings } from '../../types'
import { Ext, InlineField, Row, Status, TextButton } from './parts'
import { everyones, usePlayers } from '../../lib/players'
import type { SaveFn } from './useSettingsSave'

export function RawgRow({ s, save }: { s: Settings; save: SaveFn }) {
  const [open, setOpen] = useState(false)
  const { multi } = usePlayers()
  return (
    <Row
      name="RAWG"
      tag={everyones(multi, 'optional')}
      desc="Tags and ratings Steam lacks"
      right={
        <>
          {s.rawg_api_key_set ? <Status tone="good">Key saved</Status> : <Status tone="dim">No key</Status>}
          <TextButton aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            {open ? 'Done' : s.rawg_api_key_set ? 'Replace' : 'Add key'}
          </TextButton>
        </>
      }
    >
      {open && (
        <div className="space-y-2 pb-1">
          <InlineField
            label={<span className="w-16 shrink-0">API key</span>}
            secret
            value=""
            placeholder={s.rawg_api_key_set ? 'Saved. Paste a new one to replace it' : 'Paste your RAWG key'}
            className="font-mono text-xs"
            onCommit={(v) => save({ rawg_api_key: v }, 'RAWG key', { inline: true })}
          />
          <p className="m-0 text-[13px] leading-relaxed text-dim">
            Free at <Ext href="https://rawg.io/apidocs">rawg.io/apidocs</Ext>. It asks for your site's address:{' '}
            <span className="font-mono text-[11.5px]">https://localhost</span> is fine. The free tier covers 20,000 lookups a
            month and a full pass uses about 2,000.
          </p>
        </div>
      )}
    </Row>
  )
}

export function IgdbRow({ s, save }: { s: Settings; save: SaveFn }) {
  const [open, setOpen] = useState(false)
  const ready = !!s.igdb_client_id && s.igdb_secret_set
  const half = !ready && (!!s.igdb_client_id || s.igdb_secret_set)
  const { multi } = usePlayers()
  return (
    <Row
      name="IGDB"
      tag={everyones(multi, 'optional')}
      desc="Extra keywords and trailer links"
      right={
        <>
          {ready ? (
            <Status tone="good">Connected</Status>
          ) : half ? (
            <Status tone="warn">{s.igdb_client_id ? 'Needs the secret' : 'Needs the client ID'}</Status>
          ) : (
            <Status tone="dim">Not set up</Status>
          )}
          <TextButton aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            {open ? 'Done' : ready || half ? 'Change' : 'Set up'}
          </TextButton>
        </>
      }
    >
      {open && (
        <div className="space-y-2 pb-1">
          <p className="m-0 text-[13px] leading-relaxed text-dim">
            Fiddly to set up and fine to skip. Make a Twitch app at{' '}
            <Ext href="https://dev.twitch.tv/console/apps">dev.twitch.tv/console/apps</Ext> (Twitch wants two-factor on first):
            redirect URL <span className="font-mono text-[11.5px]">https://localhost</span>, category Application Integration,
            client type Confidential. Then copy the client ID and make a new secret.
          </p>
          <InlineField
            label={<span className="w-16 shrink-0">Client ID</span>}
            value={s.igdb_client_id ?? ''}
            placeholder="Twitch app client ID"
            className="font-mono text-xs"
            onCommit={(v) => save({ igdb_client_id: v }, 'IGDB client ID', { inline: true })}
          />
          <InlineField
            label={<span className="w-16 shrink-0">Secret</span>}
            secret
            value=""
            placeholder={s.igdb_secret_set ? 'Saved. Paste a new one to replace it' : 'Paste the client secret'}
            className="font-mono text-xs"
            onCommit={(v) => save({ igdb_client_secret: v }, 'IGDB secret', { inline: true })}
          />
        </div>
      )}
    </Row>
  )
}
