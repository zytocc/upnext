import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api'
import type { Settings } from '../../types'
import { useToast } from '../useToast'
import { plural } from '../../lib/format'
import { InlineField, Row, Status, TextButton } from './parts'
import type { SaveFn } from './useSettingsSave'
import { keys } from '../../lib/queries'
import { errorText } from '../../lib/errors'

/** GOG Galaxy's database: its path on this computer, or a copy uploaded
 *  from a Windows PC (`POST /api/galaxy/upload`), kept beside UpNext's own. */
export function GalaxyRow({ s, save }: { s: Settings; save: SaveFn }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  // On Windows Galaxy is on this PC, and UpNext finds its database on its own.
  const windows = s.os === 'windows'
  // A path names a file on the computer UpNext runs on, so only it can set one.
  const here = s.listen.this_computer
  const upload = useMutation({
    mutationFn: api.galaxyUpload,
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: keys.settings })
      qc.invalidateQueries({ queryKey: ['setup'] })
      toast.success('Galaxy database taken in', `${plural(r.games, 'game')} in it; the next sync reads ${r.games === 1 ? 'it' : 'them'}`)
    },
    onError: (e) => toast.error("Couldn't take that file", errorText(e)),
  })
  return (
    <Row
      name="GOG Galaxy database"
      tag="optional"
      desc={
        s.galaxy_db ? (
          <span className="font-mono text-[11.5px]" title={s.galaxy_db}>
            {s.galaxy_db}
          </span>
        ) : windows ? (
          "GOG Galaxy isn't installed on this PC"
        ) : (
          'A galaxy-2.0.db copy from Windows'
        )
      }
      right={
        <>
          {!s.galaxy_db ? (
            // On Windows the path is found by itself when Galaxy is installed.
            <Status tone="dim">{windows ? 'Not installed' : 'Not set up'}</Status>
          ) : s.galaxy_db_exists ? (
            <Status tone="good">Found</Status>
          ) : (
            <Status tone="warn">File not found</Status>
          )}
          <TextButton aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            {open ? 'Done' : s.galaxy_db ? 'Change' : windows ? 'Set path' : 'Add'}
          </TextButton>
        </>
      }
    >
      {open && (
        <div className="space-y-2 pb-1">
          {here && (
            <InlineField
              label={<span className="w-16 shrink-0">Path</span>}
              value={s.galaxy_db ?? ''}
              placeholder={windows ? 'C:\\ProgramData\\GOG.com\\Galaxy\\storage\\galaxy-2.0.db' : '/path/to/galaxy-2.0.db'}
              className="font-mono text-xs"
              onCommit={(v) => save({ galaxy_db: v }, v ? 'Galaxy database' : 'Galaxy database removed', { inline: true })}
            />
          )}
          {!windows && (
            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={fileInput}
                type="file"
                accept=".db,.sqlite,application/vnd.sqlite3,application/x-sqlite3"
                className="sr-only"
                tabIndex={-1}
                aria-hidden
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) upload.mutate(f)
                  e.target.value = ''
                }}
              />
              <button type="button" className="btn-outline" disabled={upload.isPending} onClick={() => fileInput.current?.click()}>
                {upload.isPending ? 'Uploading…' : 'Upload a copy…'}
              </button>
              <span className="text-[13px] text-dim">UpNext keeps it beside its own database and reads it on each sync.</span>
            </div>
          )}
          {windows ? (
            <p className="m-0 text-[13px] leading-relaxed text-dim">
              UpNext reads it from <span className="font-mono text-[11.5px]">C:\ProgramData\GOG.com\Galaxy\storage</span>, where
              Galaxy keeps it, and reads a copy, so Galaxy can stay open. Set a path only if yours is somewhere else.
            </p>
          ) : (
            <p className="m-0 text-[13px] leading-relaxed text-dim">
              On Windows it lives in <span className="font-mono text-[11.5px]">C:\ProgramData\GOG.com\Galaxy\storage</span>. Upload a
              copy{here ? ', or copy it somewhere this computer can read and give its path. Clear the path to stop using it' : ''}.
            </p>
          )}
        </div>
      )}
    </Row>
  )
}
