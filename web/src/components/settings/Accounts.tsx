import type { Settings } from '../../types'
import { RowGrid, Section } from './parts'
import { GalaxyStoresRow } from './GalaxyStores'
import { ByHandRow } from './ByHand'
import { EpicRow } from './Epic'
import type { SaveFn } from './useSettingsSave'
import { SteamRow } from './SteamRow'
import { GogRow } from './GogRow'
import { HeroicRow } from './HeroicRow'
import { RawgRow, IgdbRow } from './KeyRows'
import { GalaxyRow } from './GalaxyRow'

export function AccountsSection({ s, save }: { s: Settings; save: SaveFn }) {
  return (
    <Section id="accounts" title="Accounts" desc="Steam or Heroic is enough to start. The rest make picks better.">
      <RowGrid>
        <SteamRow s={s} save={save} />
        <GogRow noWindow={s.listen.container || !s.listen.this_computer} back="/settings" />
        <HeroicRow s={s} />
        <EpicRow launcherDir={s.epic_launcher_dir} />
        <RawgRow s={s} save={save} />
        <IgdbRow s={s} save={save} />
        <GalaxyRow s={s} save={save} />
        <GalaxyStoresRow s={s} save={save} />
        <ByHandRow />
      </RowGrid>
    </Section>
  )
}
