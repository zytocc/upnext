import { type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../api'
import type { CodexModel, Settings } from '../../types'
import type { SaveFn } from './useSettingsSave'
import { BackendStatus, EffortSelect, ModelSelect, type FieldsFor } from './BackendFields'

/** The ChatGPT subscription through the Codex CLI: whether it's signed in,
 *  the two models from the account's own list, and the reasoning effort. */
export function CodexFields({
  s,
  save,
  testControl,
  showPicks,
  showSummaries,
}: { s: Settings; save: SaveFn; testControl: ReactNode } & FieldsFor) {
  const status = useQuery({ queryKey: ['llm-codex'], queryFn: api.llmCodex, staleTime: 60_000 })
  const c = status.data
  const models: CodexModel[] = c?.models ?? []
  const families = c?.families ?? []
  // A family ("luna") stands for its newest model.
  const byId = (id: string | null) => models.find((m) => m.id === (families.find((f) => f.id === id)?.model ?? id))
  const modelLabel = (id: string) => {
    const f = families.find((x) => x.id === id)
    const m = byId(id)
    return f ? `Newest ${id[0].toUpperCase() + id.slice(1)}${m ? ` (${m.name})` : ''}` : (m?.name ?? id)
  }
  const pickModel = showPicks ? byId(s.codex_model) : undefined
  const summaryModel = showSummaries ? byId(s.codex_digest_model) : undefined
  // The efforts the chosen models shown take; all of them while the list is unknown.
  const efforts = s.codex_efforts.filter(
    (e) => (!pickModel || pickModel.efforts.includes(e)) && (!summaryModel || summaryModel.efforts.includes(e)),
  )
  if (s.codex_effort && !efforts.includes(s.codex_effort)) efforts.push(s.codex_effort)

  let state: ReactNode
  if (status.isPending) state = <span className="text-dim">Checking Codex…</span>
  else if (status.isError) state = <span className="text-bad">Couldn't check Codex: {String(status.error)}</span>
  else if (c && !c.installed)
    state = (
      <span className="text-bad">
        Codex isn't installed here. Install it with <code className="font-mono text-[0.85em]">npm i -g @openai/codex</code>, then sign in with <code className="font-mono text-[0.85em]">codex login</code>{' '}
        in a terminal.
      </span>
    )
  else if (c && !c.login?.signed_in)
    state = (
      <span className="text-bad">
        Codex isn't signed in. Run <code className="font-mono text-[0.85em]">codex login</code> in a terminal, then check again.
      </span>
    )
  else if (c?.login?.per_call)
    state = (
      <span className="text-bad">
        Codex is signed in with an API key, which bills each call to that key. Sign in with ChatGPT (<code className="font-mono text-[0.85em]">codex login</code>), or
        use Another provider for an OpenAI key.
      </span>
    )
  else if (c) state = <span className="text-good">Signed in with ChatGPT{c.version ? ` · ${c.version}` : ''}</span>

  const modelSelect = (label: string, value: string | null, onChange: (m: string) => void) => (
    <ModelSelect label={label} value={value} known={(id) => byId(id) !== undefined} onChange={onChange}>
      {families.map((f) => (
        <option key={f.id} value={f.id} title="Moves to a newer model of the family as soon as Codex lists one">
          {modelLabel(f.id)}
        </option>
      ))}
      <optgroup label="Exactly this model">
        {models.map((m) => (
          <option key={m.id} value={m.id} title={m.description}>
            {m.name}
          </option>
        ))}
      </optgroup>
    </ModelSelect>
  )

  return (
    <div className="flex min-w-0 basis-full flex-wrap items-start gap-x-5 gap-y-3 lg:pl-[140px]">
      <BackendStatus query={status}>{state}</BackendStatus>
      {showPicks &&
        modelSelect('Picks model', s.codex_model, (m) => void save({ codex_model: m }, `Picks model: ${modelLabel(m)}`))}
      {showSummaries &&
        modelSelect(
          'Summaries model',
          s.codex_digest_model,
          (m) => void save({ codex_digest_model: m }, `Summaries model: ${modelLabel(m)}`),
        )}
      <EffortSelect
        value={s.codex_effort}
        efforts={efforts}
        service="Codex"
        onChange={(effort, note) => void save({ codex_effort: effort }, note)}
      />
      {testControl}
      <p className="m-0 basis-full text-[13px] text-dim">
        Every AI call uses part of your ChatGPT plan's limits, shared with Codex wherever you use it. Bigger models and more
        reasoning allow fewer calls per 5 hours.
        {c?.models_from === 'built_in' && ` Codex's own model list couldn't be read, so these are UpNext's: ${c.models_error}`}
      </p>
    </div>
  )
}
