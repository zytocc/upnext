import { type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../api'
import type { Settings } from '../../types'
import { CodeText } from '../CodeText'
import { InlineField } from './parts'
import type { SaveFn } from './useSettingsSave'
import { BackendStatus, EffortSelect, ModelSelect, type FieldsFor } from './BackendFields'

/** The OpenAI API with the user's key: the two models from the key's own
 *  list, the reasoning effort, and how the calls are billed. */
export function OpenAiKeyFields({
  s,
  save,
  testControl,
  showPicks,
  showSummaries,
}: { s: Settings; save: SaveFn; testControl: ReactNode } & FieldsFor) {
  const status = useQuery({ queryKey: ['llm-openai', s.openai_key_set], queryFn: api.llmOpenAi, staleTime: 300_000 })
  const o = status.data
  const models = o?.models ?? []
  const families = o?.families ?? []
  // A family ("luna") stands for its newest model.
  const modelLabel = (id: string) => {
    const f = families.find((x) => x.id === id)
    return f ? `Newest ${id[0].toUpperCase() + id.slice(1)} (${f.model})` : id
  }

  let state: ReactNode
  if (!s.openai_key_set)
    state = (
      <span className="text-dim">
        Paste a key from <span className="font-mono text-[0.85em]">platform.openai.com/api-keys</span>. The account needs
        prepaid credit.
      </span>
    )
  else if (status.isPending) state = <span className="text-dim">Checking the key…</span>
  else if (status.isError) state = <span className="text-bad">Couldn't check the key: {String(status.error)}</span>
  else if (o?.models_from === 'built_in')
    state = (
      <span className="text-bad">
        <CodeText text={o.models_error ?? "Couldn't read the key's models"} />
      </span>
    )
  else if (o) state = <span className="text-good">OpenAI accepts the key · {models.length} GPT models</span>

  const modelSelect = (label: string, value: string | null, onChange: (m: string) => void) => (
    <ModelSelect label={label} value={value} known={(id) => families.some((f) => f.id === id) || models.includes(id)} onChange={onChange}>
      {families.map((f) => (
        <option key={f.id} value={f.id} title="Moves to a newer model of the family as soon as OpenAI lists one">
          {modelLabel(f.id)}
        </option>
      ))}
      <optgroup label="Exactly this model">
        {models.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </optgroup>
    </ModelSelect>
  )

  return (
    <div className="flex min-w-0 basis-full flex-wrap items-start gap-x-5 gap-y-3 lg:pl-[140px]">
      <InlineField
        key="openai-key"
        label="Key"
        secret
        value=""
        placeholder={s.openai_key_set ? `Saved${s.openai_key_source === 'env' ? ' in .env' : ''}. Paste to replace` : 'sk-…'}
        className="w-[260px] font-mono text-xs"
        onCommit={(v) => save({ openai_key: v }, 'OpenAI API key', { inline: true })}
      />
      <BackendStatus query={status} canCheck={s.openai_key_set}>{state}</BackendStatus>
      {showPicks &&
        modelSelect('Picks model', s.openai_key_model, (m) => void save({ openai_key_model: m }, `Picks model: ${modelLabel(m)}`))}
      {showSummaries &&
        modelSelect(
          'Summaries model',
          s.openai_key_digest_model,
          (m) => void save({ openai_key_digest_model: m }, `Summaries model: ${modelLabel(m)}`),
        )}
      <EffortSelect
        value={s.openai_key_effort}
        efforts={s.openai_key_efforts}
        service="OpenAI"
        onChange={(effort, note) => void save({ openai_key_effort: effort }, note)}
      />
      {testControl}
      <p className="m-0 basis-full text-[13px] text-dim">
        Every call is billed to the key at OpenAI's prices. Review summaries and series guides wait for OpenAI's spare
        capacity (Flex), at half price; picks go straight away at the full price.
      </p>
    </div>
  )
}
