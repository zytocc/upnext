import { type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../api'
import type { CopilotModel, Settings } from '../../types'
import type { SaveFn } from './useSettingsSave'
import { BackendStatus, ModelSelect, type FieldsFor } from './BackendFields'

/** A GitHub Copilot plan through the Copilot CLI: whether it's installed,
 *  and the two models from UpNext's list. Copilot says whether it's signed
 *  in only on a call, so Test is how to find out. */
export function CopilotFields({
  s,
  save,
  testControl,
  showPicks,
  showSummaries,
}: { s: Settings; save: SaveFn; testControl: ReactNode } & FieldsFor) {
  const status = useQuery({ queryKey: ['llm-copilot'], queryFn: api.llmCopilot, staleTime: 60_000 })
  const c = status.data
  const models: CopilotModel[] = c?.models ?? []
  const nameOf = (id: string) => models.find((m) => m.id === id)?.name ?? id
  const code = 'font-mono text-[0.85em]'

  let state: ReactNode
  if (status.isPending) state = <span className="text-dim">Checking Copilot…</span>
  else if (status.isError) state = <span className="text-bad">Couldn't check Copilot: {String(status.error)}</span>
  else if (c && !c.installed)
    state = (
      <span className="text-bad">
        GitHub's Copilot CLI isn't installed here. Install it with <code className={code}>winget install GitHub.Copilot</code> on
        Windows or <code className={code}>npm install -g @github/copilot</code>, then sign in with{' '}
        <code className={code}>copilot login</code> in a terminal.
      </span>
    )
  else if (c)
    state = (
      <span className="text-good">
        {c.version ?? 'Copilot CLI'} is installed. Sign in once with <code className={code}>copilot login</code> in a terminal, then
        Test.
      </span>
    )

  const modelSelect = (label: string, value: string | null, onChange: (m: string) => void) => (
    <ModelSelect label={label} value={value} known={(id) => models.some((m) => m.id === id)} onChange={onChange}>
      {models.map((m) => (
        <option key={m.id} value={m.id} title={m.description}>
          {m.name}
        </option>
      ))}
    </ModelSelect>
  )

  return (
    <div className="flex min-w-0 basis-full flex-wrap items-start gap-x-5 gap-y-3 lg:pl-[140px]">
      <BackendStatus query={status}>{state}</BackendStatus>
      {showPicks &&
        modelSelect('Picks model', s.copilot_model, (m) => void save({ copilot_model: m }, `Picks model: ${nameOf(m)}`))}
      {showSummaries &&
        modelSelect(
          'Summaries model',
          s.copilot_digest_model,
          (m) => void save({ copilot_digest_model: m }, `Summaries model: ${nameOf(m)}`),
        )}
      {testControl}
      <p className="m-0 basis-full text-[13px] text-dim">
        Every AI call counts against your Copilot plan's allowance, as any Copilot request does. Copilot Free allows only Auto.
        UpNext turns off Copilot's tools for its calls and removes the session Copilot keeps for each one.
      </p>
    </div>
  )
}
