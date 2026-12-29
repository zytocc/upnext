import { useQuery } from '@tanstack/react-query'
import { api } from '../../api'
import type { Settings, SetupInfo } from '../../types'
import { Row, Status } from './parts'
import { OtherUsersFolders } from '../setup/OtherUsersFolders'

/** `setup`: the wizard's, which it already holds. Settings holds none, so
 *  the row asks for it there, and only at the computer UpNext runs on, the
 *  one place the server lists other users' folders. */
export function HeroicRow({ s, setup }: { s: Settings; setup?: SetupInfo }) {
  const own = useQuery({
    queryKey: ['setup'],
    queryFn: api.setup,
    staleTime: 30_000,
    enabled: !setup && s.listen.this_computer && !s.listen.container,
  })
  const info = setup ?? own.data
  return (
    <Row
      name="Heroic"
      desc={
        s.heroic_dir ? (
          <span title={s.heroic_dir}>
            Epic, GOG and Amazon installs · <span className="font-mono text-[11.5px]">{s.heroic_dir}</span>
          </span>
        ) : (
          'Epic, GOG and Amazon installs'
        )
      }
      right={s.heroic_dir ? <Status tone="good">Found automatically</Status> : <Status tone="dim">Not found</Status>}
    >
      {info && <OtherUsersFolders setup={info} />}
    </Row>
  )
}
