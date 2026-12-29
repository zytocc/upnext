import { Link } from 'react-router'
import type { Settings } from '../../types'
import { Checkbox, InlineField, Row } from './parts'
import type { SaveFn } from './useSettingsSave'
import { canSwitch, openComputer, remoteName } from '../../lib/connect'

/** Add a device: a six-digit code for five minutes, with a QR code of the
 *  address the phone opens. It notices when the code has been used. */
/** Found on the network: whether UpNext announces
 *  itself, so a phone or another computer finds it without an address, and
 *  the name it goes by there. */
export function Found({ s, save }: { s: Settings; save: SaveFn }) {
  const desc = !s.announce
    ? 'Off: other devices need the address or the QR code'
    : s.listen.other_devices
      ? `Announced as “${s.network_name_shown}”`
      : 'Once other devices are allowed'
  return (
    <Row name="Found on your network" desc={desc}>
      <Checkbox checked={s.announce} onChange={(v) => void save({ announce: v }, v ? 'Announced on your network' : 'No longer announced')}>
        Announce UpNext on the network, so phones and other computers find it
      </Checkbox>
      <div className="mt-2 flex max-w-[760px] flex-col gap-1">
        <div className="text-[13.5px] text-dim">Name on the network</div>
        <InlineField
          label={<span className="sr-only">Name on the network</span>}
          wrapClassName="max-w-[360px]"
          className="w-full"
          value={s.network_name ?? ''}
          placeholder={s.network_name_shown}
          maxLength={63}
          onCommit={(v) => save({ network_name: v || null }, v ? `Called “${v}” on the network` : 'Called by its host name again', { inline: true })}
        />
      </div>
      <p className="m-0 mt-1.5 max-w-[760px] text-[13.5px] text-dim">
        A device that finds it asks to be allowed, and this computer shows Allow and Deny. Only the name, the port and UpNext's version are
        announced, nothing about your library.
      </p>
    </Row>
  )
}

/** In the app window: the library it shows, this computer's or another
 *  computer's, and the way to the other. */
export function ThisWindow({ here }: { here: boolean }) {
  const remote = remoteName()
  if (remote) {
    return (
      <Row name="This window" desc={`Shows the library on ${remote}`}>
        <button type="button" className="btn-outline" onClick={() => openComputer(null)}>
          Use this computer's library
        </button>
        <p className="m-0 mt-1.5 max-w-[760px] text-[13.5px] text-dim">Games still start on the computer this window is on.</p>
      </Row>
    )
  }
  if (!canSwitch() || !here) return null
  return (
    <Row name="This window" desc="Shows this computer's library">
      <Link to="/connect" className="btn-outline">
        Use the library on another computer
      </Link>
      <p className="m-0 mt-1.5 max-w-[760px] text-[13.5px] text-dim">
        A handheld or a second PC can show the library on your main computer instead of its own.
      </p>
    </Row>
  )
}
