import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../../api'
import type { AccountUsage, AiKind, AiTotals } from '../../types'
import { cx } from '../../lib/format'
import { tokensText, tookText, usageText } from '../../lib/jobs'
import { aiName, BACKEND_LABEL, KIND_LABEL } from '../../lib/ai'
import { costText, useShowUsd } from '../../lib/money'
import { Money } from '../Money'
import { SentenceSelect } from '../library/SentenceSelect'
import { Section, TextButton } from './parts'
import { PlanUsage } from './PlanUsage'
import { possessive, usePlayers } from '../../lib/players'
import { errorText } from '../../lib/errors'
import { callsText, dayText, total } from './aiUsageText'
import { DayChart } from './AiUsageChart'
import { Dollars } from './DollarsRow'

/** What each kind counts: a title of summaries, a series of guides. */
const ITEM: Partial<Record<AiKind, [string, string]>> = {
  review_summaries: ['title', 'titles'],
  series_guides: ['series', 'series'],
  second_chances: ['game', 'games'],
  hidden_gems: ['game', 'games'],
}

const PERIODS = [7, 30, 90]

const TH = 'py-2.5 pr-4 text-[12.5px] font-normal text-dim'

const TD = 'py-2.5 pr-4 align-top tabular-nums'

/** One headline figure: the tokens, then what they were. */
function Figure({ label, t }: { label: string; t: AiTotals }) {
  return (
    <div className="min-w-0">
      <div className="text-[13.5px] text-dim">{label}</div>
      <div className="mt-0.5 text-[26px] leading-tight font-semibold">{t.calls === 0 ? 'None' : `${tokensText(total(t))} tokens`}</div>
      {t.calls > 0 && (
        <div className="mt-0.5 text-[13.5px] text-muted">
          {tokensText(t.input_tokens)} in, {tokensText(t.output_tokens)} out · {callsText(t)}
          <Money cost={t} prefix=" · " />
        </div>
      )}
    </div>
  )
}

/** Settings › AI usage: what the AI used, in tokens, by day, kind and model. */
export function AiUsageSection() {
  const [days, setDays] = useState(30)
  const [asTable, setAsTable] = useState(false)
  const show = useShowUsd()
  const usage = useQuery({ queryKey: ['aiUsage', days], queryFn: () => api.aiUsage(days), placeholderData: keepPreviousData })
  const u = usage.data
  const { multi, current } = usePlayers()
  const withCalls = u?.by_day.filter((d) => d.calls > 0) ?? []

  return (
    <Section id="ai-usage" title="AI usage" desc="What the AI used for picks, summaries and guides, in tokens, as the AI reports them.">
      {usage.isError && <p className="m-0 border-b border-line py-3 text-sm text-bad">Couldn't load it: {errorText(usage.error)}</p>}
      {u && (
        <>
          <div className="grid grid-cols-1 gap-x-10 gap-y-4 border-b border-line py-4 sm:grid-cols-3">
            <Figure label="Today" t={u.today} />
            <Figure label="Last 7 days" t={u.last_7_days} />
            <Figure label={`Last ${u.days} days`} t={u.total} />
          </div>

          <PlanUsage />
          <Dollars />

          <div className="flex flex-wrap items-baseline justify-between gap-x-6 border-b border-line py-3">
            <p className="m-0 text-[15px] text-muted">
              By day, what for and which model, over the last{' '}
              <SentenceSelect
                label="Period"
                display={`${days} days`}
                value={String(days)}
                options={PERIODS.map((n) => ({ value: String(n), label: `${n} days` }))}
                onChange={(v) => setDays(Number(v))}
              />
            </p>
            {u.total.calls > 0 && (
              <TextButton aria-expanded={asTable} onClick={() => setAsTable((t) => !t)}>
                {asTable ? 'Show as a chart' : 'Show as a table'}
              </TextButton>
            )}
          </div>

          {u.total.calls === 0 ? (
            <p className="m-0 border-b border-line py-3 text-sm text-dim">No AI calls in the last {u.days} days.</p>
          ) : (
            <>
              {asTable ? (
                <div className="overflow-x-auto border-b border-line">
                  <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                    <caption className="sr-only">Tokens a day, days with calls</caption>
                    <thead>
                      <tr className="border-b border-line">
                        <th scope="col" className={TH}>Day</th>
                        <th scope="col" className={TH}>Calls</th>
                        <th scope="col" className={TH}>Tokens in</th>
                        <th scope="col" className={TH}>Tokens out</th>
                        {show && <th scope="col" className={TH}>Cost</th>}
                        <th scope="col" className={TH}>What for</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...withCalls].reverse().map((d) => (
                        <tr key={d.day} className="border-b border-line-soft last:border-b-0">
                          <th scope="row" className={cx(TD, 'font-normal whitespace-nowrap')}>{dayText(d.day)}</th>
                          <td className={TD}>{callsText(d)}</td>
                          <td className={TD}>{tokensText(d.input_tokens)}</td>
                          <td className={TD}>{tokensText(d.output_tokens)}</td>
                          {show && <td className={TD}>{costText(d) ?? '–'}</td>}
                          <td className={cx(TD, 'text-muted')}>{d.by_kind.map((k) => KIND_LABEL[k.kind]).join(', ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="m-0 pb-3 text-[12.5px] text-dim">Days without calls are left out.</p>
                </div>
              ) : (
                <div className="border-b border-line pb-3">
                  <DayChart days={u.by_day} loading={usage.isPlaceholderData} />
                </div>
              )}

              <div className="grid grid-cols-1 gap-x-14 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] border-collapse text-left text-sm">
                    <caption className="sr-only">By what it was for</caption>
                    <thead>
                      <tr className="border-b border-line">
                        <th scope="col" className={TH}>What for</th>
                        <th scope="col" className={TH}>Calls</th>
                        <th scope="col" className={TH}>Tokens in</th>
                        <th scope="col" className={TH}>Tokens out</th>
                        {show && <th scope="col" className={TH}>Cost</th>}
                        <th scope="col" className={TH}>Took</th>
                      </tr>
                    </thead>
                    <tbody>
                      {u.by_kind.map((k) => {
                        const item = ITEM[k.kind]
                        return (
                          <tr key={k.kind} className="border-b border-line">
                            <th scope="row" className={cx(TD, 'font-semibold')}>
                              {KIND_LABEL[k.kind]}
                              {item && k.items > 0 && (
                                <span className="block text-[12.5px] font-normal text-dim">
                                  {k.items.toLocaleString()} {k.items === 1 ? item[0] : item[1]}
                                </span>
                              )}
                            </th>
                            <td className={TD}>{callsText(k)}</td>
                            <td className={TD}>{tokensText(k.input_tokens)}</td>
                            <td className={TD}>{tokensText(k.output_tokens)}</td>
                            {show && <td className={TD}>{costText(k) ?? '–'}</td>}
                            <td className={cx(TD, 'whitespace-nowrap text-muted')}>{tookText(k.duration_ms / 1000)}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[320px] border-collapse text-left text-sm">
                    <caption className="sr-only">By model</caption>
                    <thead>
                      <tr className="border-b border-line">
                        <th scope="col" className={TH}>Model</th>
                        <th scope="col" className={TH}>Calls</th>
                        <th scope="col" className={TH}>Tokens</th>
                        {show && <th scope="col" className={TH}>Cost</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {u.by_model.map((m) => (
                        <tr key={`${m.backend} ${m.model}`} className="border-b border-line">
                          <th scope="row" className={cx(TD, 'font-mono text-[12px] font-normal break-all')}>
                            {m.model ?? 'unknown'}
                            {m.backend !== u.backend && <span className="block font-sans text-[12.5px] text-dim">{BACKEND_LABEL[m.backend] ?? m.backend}</span>}
                          </th>
                          <td className={TD}>{m.calls.toLocaleString()}</td>
                          <td className={cx(TD, 'whitespace-nowrap')}>{usageText(m)}</td>
                          {show && <td className={TD}>{costText(m) ?? '–'}</td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              {multi && (u.by_player?.length ?? 0) > 0 && (
                <div className="overflow-x-auto pt-2">
                  <table className="w-full min-w-[320px] border-collapse text-left text-sm">
                    <caption className="py-2 text-left text-[13.5px] text-dim">
                      By who asked: your own requests, and everyone’s on the AI accounts you own.
                    </caption>
                    <thead>
                      <tr className="border-b border-line">
                        <th scope="col" className={TH}>Who</th>
                        <th scope="col" className={TH}>Calls</th>
                        <th scope="col" className={TH}>Tokens</th>
                        {show && <th scope="col" className={TH}>Cost</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {u.by_player?.map((p) => (
                        <tr key={p.player_id ?? 'library'} className="border-b border-line">
                          <th scope="row" className={cx(TD, 'font-semibold')}>
                            {p.name}
                            {p.player_id === current?.id && <span className="font-normal text-dim"> (you)</span>}
                          </th>
                          <td className={TD}>{callsText(p)}</td>
                          <td className={cx(TD, 'whitespace-nowrap')}>{usageText(p)}</td>
                          {show && <td className={TD}>{costText(p) ?? '–'}</td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {(multi || (u.by_account?.length ?? 0) > 1) && (u.by_account?.length ?? 0) > 0 && (
                <div className="overflow-x-auto pt-2">
                  <table className="w-full min-w-[320px] border-collapse text-left text-sm">
                    <caption className="py-2 text-left text-[13.5px] text-dim">
                      By AI account: every call on the ones you own, and your own on the ones shared with you.
                    </caption>
                    <thead>
                      <tr className="border-b border-line">
                        <th scope="col" className={TH}>AI account</th>
                        <th scope="col" className={TH}>Calls</th>
                        <th scope="col" className={TH}>Tokens</th>
                        {show && <th scope="col" className={TH}>Cost</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {u.by_account?.map((a) => (
                        <tr key={a.ai_account_id ?? 'none'} className="border-b border-line">
                          <th scope="row" className={cx(TD, 'font-semibold')}>
                            {accountName(a)}
                            <span className="block text-[12.5px] font-normal text-dim">{whoseAccount(a)}</span>
                          </th>
                          <td className={TD}>{callsText(a)}</td>
                          <td className={cx(TD, 'whitespace-nowrap')}>{usageText(a)}</td>
                          {show && <td className={TD}>{costText(a) ?? '–'}</td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </>
      )}
    </Section>
  )
}

/** An AI account's row in Usage: what it runs on. */
function accountName(a: AccountUsage): string {
  if (a.ai_account_id != null && a.owner == null) return 'A removed AI account'
  return aiName(a)
}

/** Whose an AI account is, beside its name in Usage. */
function whoseAccount(a: AccountUsage): string {
  if (a.mine) return 'Yours'
  if (a.owner) return `${possessive(a.owner)}, shared with you`
  return 'No longer here'
}
