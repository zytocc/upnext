import { useRef, useState } from 'react'
import type { NewToken } from '../../types'
import { cx } from '../../lib/format'
import { TextButton } from './parts'

/** A token just made, shown this once, with Copy. */
export function Made({ token, onDone }: { token: NewToken; onDone: () => void }) {
  const field = useRef<HTMLInputElement>(null)
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(token.token)
      setCopied(true)
    } catch {
      // No clipboard (an http:// address that isn't localhost): select it to copy by hand.
      field.current?.select()
    }
  }
  return (
    <div className="mt-3 flex flex-col gap-2 rounded-sm border border-line p-3" role="status">
      <p className="m-0 text-[14px]">
        <b className="font-semibold">{token.name}</b>
        <span className="text-muted">: copy it now. UpNext keeps only a fingerprint of it, so it can't show it again.</span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={field}
          readOnly
          aria-label={`Token for ${token.name}`}
          className="field min-w-0 flex-1 basis-[320px] font-mono text-[12.5px]"
          value={token.token}
          onFocus={(e) => e.target.select()}
        />
        <button type="button" className={cx('btn-outline', copied && 'text-good')} onClick={() => void copy()}>
          {copied ? 'Copied' : 'Copy'}
        </button>
        <TextButton onClick={onDone}>Done</TextButton>
      </div>
    </div>
  )
}
