import { useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '../../api'
import type { LlmTestResult, Settings } from '../../types'
import { durationText } from '../../lib/format'
import { usageText } from '../../lib/jobs'
import { BACKEND_LABEL, summaryBackendOf } from '../../lib/ai'
import { CodeText } from '../CodeText'
import { Money } from '../Money'
import { InlineField, Segmented, TextButton } from './parts'
import type { SaveFn } from './useSettingsSave'
import { useToast } from '../useToast'
import { possessive, usePlayers } from '../../lib/players'
import { errorText } from '../../lib/errors'
import { CodexFields } from './CodexFields'
import { CopilotFields } from './CopilotFields'
import { OpenAiKeyFields } from './OpenAiKeyFields'

/** Services that speak the OpenAI chat API: picking one fills in the address. */
const PROVIDERS: { id: string; label: string; url: string; key: boolean }[] = [
  { id: 'ollama', label: 'Ollama (this computer)', url: 'http://localhost:11434/v1', key: false },
  { id: 'lmstudio', label: 'LM Studio (this computer)', url: 'http://localhost:1234/v1', key: false },
  { id: 'gemini', label: 'Google Gemini', url: 'https://generativelanguage.googleapis.com/v1beta/openai', key: true },
  { id: 'openrouter', label: 'OpenRouter', url: 'https://openrouter.ai/api/v1', key: true },
  { id: 'groq', label: 'Groq', url: 'https://api.groq.com/openai/v1', key: true },
  { id: 'mistral', label: 'Mistral', url: 'https://api.mistral.ai/v1', key: true },
  { id: 'deepseek', label: 'DeepSeek', url: 'https://api.deepseek.com/v1', key: true },
  { id: 'xai', label: 'xAI', url: 'https://api.x.ai/v1', key: true },
]

function providerOf(url: string | null | undefined) {
  const u = (url ?? '').replace(/\/+$/, '')
  return PROVIDERS.find((p) => p.url === u)?.id ?? 'custom'
}

/** The AI backend and its fields, with Test: Settings › Picks, and the setup
 *  wizard's AI step. With `purpose` "summaries", the backend that writes
 *  review summaries, second chances and hidden gems: "Same as picks",
 *  or another with its own fields, of which only the summaries' model. */
export function AiChooser({ s, save, purpose = 'picks' }: { s: Settings; save: SaveFn; purpose?: 'picks' | 'summaries' }) {
  const toast = useToast()
  const forSummaries = purpose === 'summaries'
  const summaryBackend = summaryBackendOf(s)
  const apart = summaryBackend !== s.llm_backend
  // The summaries' chooser shows a backend's fields only when it isn't the
  // picks' one; the picks' fields leave out a summaries model that isn't used.
  const fields = !forSummaries || apart
  const showPicks = !forSummaries
  const showSummaries = forSummaries || !apart
  const [test, setTest] = useState<LlmTestResult | { ok: false; error: string } | null>(null)
  const llmTest = useMutation({
    mutationFn: () => api.llmTest(forSummaries ? 'summaries' : undefined),
    onMutate: () => setTest(null),
    onSuccess: (r) => {
      setTest(r)
      if (!r.ok) toast.error("The AI didn't answer", r.error ?? undefined)
    },
    onError: (e) => {
      const error = errorText(e)
      setTest({ ok: false, error })
      toast.error("The AI didn't answer", error)
    },
  })
  const backend = forSummaries ? summaryBackend : s.llm_backend
  const local = fields && backend === 'openai'
  const codex = fields && backend === 'codex-cli'
  const copilot = fields && backend === 'copilot-cli'
  const openaiKey = fields && backend === 'openai-key'
  // Set in the fields for the backend, not in the model rows.
  const ownModels = local || codex || copilot || openaiKey
  // "Your own server" chosen, before its address is typed: the saved
  // address still names a preset until then.
  const [ownServer, setOwnServer] = useState(false)
  const addressRef = useRef<HTMLInputElement>(null)
  const provider = ownServer ? 'custom' : providerOf(s.openai_base_url)
  const hosted = PROVIDERS.find((p) => p.id === provider)?.key ?? true
  // Suggestions for the model fields, straight from the server.
  const models = useQuery({
    queryKey: ['llm-models', s.openai_base_url, s.openai_api_key_set],
    queryFn: api.llmModels,
    enabled: local,
    staleTime: 300_000,
  })
  const modelList = models.data?.models ?? []
  // OpenAI has a choice of its own, which holds replies to their format.
  const openaiAddress = /^https:\/\/api\.openai\.com(\/|$)/.test(s.openai_base_url ?? '')
  const backends = s.llm_backends.length ? s.llm_backends : Object.keys(BACKEND_LABEL)

  const testControl = (
    <div className="flex min-h-11 min-w-0 items-center gap-3">
      <TextButton
        disabled={llmTest.isPending}
        title="Makes one real AI call, a few hundred tokens from your plan or API key"
        onClick={() => llmTest.mutate()}
      >
        {llmTest.isPending ? 'Testing…' : 'Test'}
      </TextButton>
      <span aria-live="polite" className="min-w-0 text-sm">
        {test?.ok && (
          <span className="text-good">
            Works{'model' in test && test.model ? ` · ${test.model}` : ''}
            {'duration_ms' in test && test.duration_ms != null ? ` · ${durationText(test.duration_ms)}` : ''}
            {'usage' in test && test.usage ? ` · ${usageText(test.usage)}` : ''}
            {'usage' in test && <Money cost={test} link prefix=" · " />}
          </span>
        )}
        {test && !test.ok && (
          <span className="break-words text-bad">
            <CodeText text={test.error ?? "Didn't work"} />
          </span>
        )}
      </span>
    </div>
  )

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-line py-3.5">
      <span className="w-[120px] shrink-0 text-[15.5px] font-bold">{forSummaries ? 'Summaries' : 'AI'}</span>
      {forSummaries ? (
        <Segmented
          label="AI for summaries"
          className="max-w-full flex-wrap"
          value={apart ? summaryBackend : 'same'}
          options={['same', ...backends.filter((b) => b !== s.llm_backend)].map((b) => ({
            value: b,
            label: b === 'same' ? 'Same as picks' : (BACKEND_LABEL[b] ?? b),
          }))}
          onChange={(b) => {
            setTest(null)
            void save({ digest_backend: b }, b === 'same' ? 'Summaries: the same AI as picks' : `Summaries: ${BACKEND_LABEL[b] ?? b}`)
          }}
        />
      ) : (
        <Segmented
          label="AI backend"
          className="max-w-full flex-wrap"
          value={backend}
          options={backends.map((b) => ({ value: b, label: BACKEND_LABEL[b] ?? b }))}
          onChange={(b) => {
            setTest(null)
            void save({ llm_backend: b }, `AI: ${BACKEND_LABEL[b] ?? b}`)
          }}
        />
      )}
      {forSummaries && (
        <p className="m-0 basis-full text-[13px] text-dim lg:pl-[140px]">
          Writes the "People say" lines, review tags, second chances and hidden gems. A model at home or a cheaper key can
          do this bulk work while picks stay on the AI above.
        </p>
      )}
      {fields && backend === 'api-key' && (
        <InlineField
          key="anthropic"
          label="Key"
          secret
          value=""
          placeholder={
            s.anthropic_api_key_set
              ? `Saved${s.anthropic_api_key_source === 'env' ? ' in .env' : ''}. Paste to replace`
              : 'sk-ant-…'
          }
          className="w-[260px] font-mono text-xs"
          onCommit={(v) => save({ anthropic_api_key: v }, 'Anthropic API key', { inline: true })}
        />
      )}

      {local && (
        <div className="flex min-w-0 basis-full flex-wrap items-start gap-x-5 gap-y-3 lg:pl-[140px]">
          <label className="flex min-h-11 max-w-full min-w-0 items-center gap-2 text-[13.5px] text-dim">
            Provider
            <select
              className="field w-[210px] min-w-0 text-sm"
              value={provider}
              onChange={(e) => {
                const p = PROVIDERS.find((x) => x.id === e.target.value)
                setOwnServer(!p)
                if (p) void save({ openai_base_url: p.url }, `AI provider: ${p.label}`)
                else requestAnimationFrame(() => addressRef.current?.focus())
              }}
            >
              <option value="custom">Your own server (vLLM, llama.cpp, any OpenAI-compatible)</option>
              {PROVIDERS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <InlineField
            key={ownServer ? 'own-server' : 'server'}
            ref={addressRef}
            label="Address"
            // Your own server starts empty, for its address to be typed.
            value={ownServer && providerOf(s.openai_base_url) !== 'custom' ? '' : (s.openai_base_url ?? '')}
            placeholder={provider === 'custom' ? 'http://192.168.0.42:8000/v1' : 'http://localhost:11434/v1'}
            inputMode="url"
            className="w-[260px] font-mono text-xs"
            onCommit={async (v) => {
              const err = await save({ openai_base_url: v }, 'AI server', { inline: true })
              if (!err) setOwnServer(false)
              return err
            }}
          />
          <InlineField
            key="okey"
            label="Key"
            secret
            value=""
            placeholder={s.openai_api_key_set ? 'Saved. Paste to replace' : hosted ? 'Needed for this provider' : 'Optional'}
            className="w-[190px] font-mono text-xs"
            onCommit={(v) => save({ openai_api_key: v }, 'AI provider key', { inline: true })}
          />
          {!s.listen.this_computer && s.openai_api_key_set && (
            <p className="m-0 basis-full text-[13.5px] text-dim">
              A new address set from this device clears the saved key, so it can't be sent somewhere new. Paste the key
              again after changing it.
            </p>
          )}
          <datalist id="llm-models">
            {modelList.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
          {showPicks && (
            <InlineField
              key="model"
              label="Picks model"
              list="llm-models"
              value={s.openai_model ?? ''}
              placeholder={modelList.length ? `${modelList.length} available` : 'Model id'}
              className="w-[230px]"
              onCommit={(v) => save({ openai_model: v }, 'AI model', { inline: true })}
            />
          )}
          {showSummaries && (
            <InlineField
              key="dmodel"
              label="Summaries model"
              list="llm-models"
              value={s.openai_digest_model ?? ''}
              placeholder={
                !forSummaries
                  ? 'Same as picks (a smaller one saves money)'
                  : s.openai_model
                    ? `The server's model, ${s.openai_model}`
                    : 'Model id'
              }
              className="w-[270px]"
              onCommit={(v) => save({ openai_digest_model: v }, 'Summaries model', { inline: true })}
            />
          )}
          <label className="flex min-h-11 max-w-full min-w-0 items-center gap-2 text-[13.5px] text-dim">
            Thinking
            <select
              className="field w-[230px] min-w-0 text-sm"
              value={s.openai_thinking ?? 'auto'}
              onChange={(e) => void save({ openai_thinking: e.target.value }, `Thinking: ${THINKING_LABEL[e.target.value] ?? e.target.value}`)}
            >
              {Object.entries(THINKING_LABEL).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {testControl}
          {models.data && !models.data.ok && !ownServer && (
            <p className="m-0 basis-full text-[13px] text-dim" title={models.data.error ?? undefined}>
              {models.data.error?.startsWith('cannot reach')
                ? `Nothing answering at ${s.openai_base_url} yet: start the server there, or choose another.`
                : `Couldn't list models: ${models.data.error}`}
            </p>
          )}
          {openaiAddress && (
            <p className="m-0 basis-full text-[13px] text-dim">
              For OpenAI, choose {BACKEND_LABEL['openai-key']} above instead: it holds every reply to the format UpNext asks
              for, uses the newest Luna, and runs summaries at half price.
            </p>
          )}
        </div>
      )}
      {codex && <CodexFields s={s} save={save} testControl={testControl} showPicks={showPicks} showSummaries={showSummaries} />}
      {copilot && (
        <CopilotFields s={s} save={save} testControl={testControl} showPicks={showPicks} showSummaries={showSummaries} />
      )}
      {openaiKey && (
        <OpenAiKeyFields s={s} save={save} testControl={testControl} showPicks={showPicks} showSummaries={showSummaries} />
      )}
      {fields && !ownModels && testControl}
    </div>
  )
}

/** `openai_thinking`: a model that reasons before it answers (Qwen) can take
 *  minutes a pick on a computer at home, so "auto" turns it off there. */
const THINKING_LABEL: Record<string, string> = {
  auto: 'Off on a home server',
  off: 'Off',
  on: "The model's default",
}

/** With two or more players: whose AI your picks use, when it's
 *  someone else's, since changing these settings then makes one of your own. */
export function SharedAiNote() {
  const { multi } = usePlayers()
  const ai = useQuery({ queryKey: ['ai-accounts'], queryFn: api.aiAccounts, enabled: multi })
  const used = ai.data?.find((a) => a.in_use)
  if (!multi || !used || used.mine) return null
  return (
    <p className="m-0 border-b border-line py-3 text-[14px] text-muted">
      Your picks use {possessive(used.owner)} AI, shared with you. Changing the AI here sets up one of your own instead; Sharing lists the
      ones offered to you.
    </p>
  )
}
