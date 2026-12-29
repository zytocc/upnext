import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api'
import { relativeTime } from '../../lib/format'
import { pricesSource, setShowUsd, useShowUsd } from '../../lib/money'
import { useAiPrices } from '../../lib/useAiPrices'
import { Checkbox, Ext, TextButton } from './parts'
import { errorText } from '../../lib/errors'

/** "Show costs in US dollars", and with it on, where the prices come from. */
export function Dollars() {
  const show = useShowUsd()
  const prices = useAiPrices()
  const client = useQueryClient()
  const refresh = useMutation({
    mutationFn: api.aiPricesRefresh,
    onSuccess: (v) => {
      client.setQueryData(['aiPrices'], v)
      void client.invalidateQueries({ queryKey: ['aiUsage'] })
    },
  })
  const v = refresh.data ?? prices.data
  const p = v?.prices
  return (
    <div className="border-b border-line py-3">
      <Checkbox checked={show} onChange={setShowUsd} note={show ? undefined : 'Off, everything is in tokens, which mean the same everywhere.'}>
        Show costs in US dollars
      </Checkbox>
      {show && (
        <div className="mt-1 space-y-1 text-[13.5px] text-muted">
          {prices.isError && <p className="m-0 text-bad">Couldn't load the prices: {errorText(prices.error)}</p>}
          {v && !p && <p className="m-0">UpNext can't read prices for the AI you use, so it shows no dollars for it. A model on this computer costs nothing per call.</p>}
          {p && (
            <>
              <p className="m-0">
                At {pricesSource(p)}. They may be out of date: <Ext href={p.page_url}>{p.label}'s pricing page</Ext> has the current ones.
                <TextButton className="ml-2 h-auto py-0" onClick={() => refresh.mutate()} disabled={refresh.isPending}>
                  {refresh.isPending ? 'Reading…' : 'Read them again'}
                </TextButton>
              </p>
              {p.error && (
                <p className="m-0 text-warn">
                  The last read{p.tried_at ? `, ${relativeTime(p.tried_at)},` : ''} failed: {p.error}. The prices above are still in use.
                </p>
              )}
              {!v.charged && (
                <p className="m-0">
                  Your {v.backend === 'codex-cli' ? 'ChatGPT' : v.backend === 'copilot-cli' ? 'Copilot' : 'Claude'} plan isn't charged per call: the dollars are what the same calls would cost
                  on the API, to compare, not money spent.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
