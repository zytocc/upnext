import type { Settings } from '../../types'
import { plural } from '../../lib/format'
import { summaryBackendOf } from '../../lib/ai'
import { InlineField, Row, RowGrid, Section, Segmented } from './parts'
import type { SaveFn } from './useSettingsSave'
import { everyones, usePlayers } from '../../lib/players'
import { ModelRow } from './ModelRow'
import { modelLabel } from '../../lib/ai'
import { AiChooser, SharedAiNote } from './AiChooser'

export function PicksSection({ s, save }: { s: Settings; save: SaveFn }) {
  const { multi } = usePlayers()
  // Set in the fields for the backend, not in the model rows.
  const ownModels = (b: string) => b === 'openai' || b === 'codex-cli' || b === 'copilot-cli' || b === 'openai-key'
  // Summaries may have a backend of their own.
  const summaryBackend = summaryBackendOf(s)
  // An Anthropic API key's own defaults: Sonnet 5.5 for picks, Haiku 5.5
  // for summaries.
  const labelAs = (backend: string, fallback: string) => (m: string) =>
    backend === 'api-key' && m === 'default' ? fallback : modelLabel(m)
  const pickLabel = labelAs(s.llm_backend, 'Sonnet 5.5')
  const summaryLabel = labelAs(summaryBackend, 'Haiku 5.5')
  return (
    <Section id="picks" title="Picks" desc="Which AI chooses your lineup and writes the summaries, and how.">
      <SharedAiNote />
      <AiChooser s={s} save={save} />
      <AiChooser s={s} save={save} purpose="summaries" />
      <RowGrid>
        <ModelRow
          name="Model for picks"
          desc={
            ownModels(s.llm_backend)
              ? 'Set above for this provider'
              : 'Sonnet is a good balance; Opus is sharper and costs about 2.5x more'
          }
          value={s.model}
          models={s.models}
          label={pickLabel}
          disabled={ownModels(s.llm_backend)}
          onChange={(m) => save({ model: m }, `Model for picks: ${pickLabel(m)}`)}
        />
        <ModelRow
          name="Model for review summaries"
          desc={
            ownModels(summaryBackend)
              ? 'Set above for this provider'
              : summaryBackend === 'api-key'
                ? 'Writes the "People say" lines and the review tags; Haiku costs about a twentieth of Sonnet'
                : 'Writes the "People say" lines and the review tags'
          }
          value={s.digest_model}
          models={s.digest_models ?? s.models}
          label={summaryLabel}
          disabled={ownModels(summaryBackend)}
          onChange={(m) => save({ digest_model: m }, `Model for review summaries: ${summaryLabel(m)}`)}
        />
        <Row
          name="When is a game played?"
          desc="Shorter than this counts as sampled"
          right={
            <InlineField
              label="After"
              value={String(s.sampled_minutes)}
              inputMode="numeric"
              className="w-20 text-right tabular-nums"
              wrapClassName="items-end"
              after={<span className="text-sm text-muted">min</span>}
              onCommit={(v) => save({ sampled_minutes: v }, `Played after ${plural(Number(v), 'minute')}`, { inline: true })}
            />
          }
        />
        <Row
          name="When is a game shelved?"
          desc="Started, unfinished and untouched this long"
          right={
            <InlineField
              label="After"
              value={String(s.shelve_after_days)}
              inputMode="numeric"
              className="w-20 text-right tabular-nums"
              wrapClassName="items-end"
              after={<span className="text-sm text-muted">days</span>}
              onCommit={(v) => save({ shelve_after_days: v }, `Shelved after ${plural(Number(v), 'day')}`, { inline: true })}
            />
          }
        />
        <Row
          name="When is it abandoned?"
          desc="Shelved and untouched this long"
          right={
            <InlineField
              label="After"
              value={String(s.abandon_after_days)}
              inputMode="numeric"
              className="w-20 text-right tabular-nums"
              wrapClassName="items-end"
              after={<span className="text-sm text-muted">days</span>}
              onCommit={(v) => save({ abandon_after_days: v }, `Abandoned after ${plural(Number(v), 'day')}`, { inline: true })}
            />
          }
        />
        <Row
          name="Staples"
          desc="Games you've played this long are your staples, never shelved"
          right={
            <InlineField
              label="At"
              value={String(s.staple_hours)}
              inputMode="numeric"
              className="w-20 text-right tabular-nums"
              wrapClassName="items-end"
              after={<span className="text-sm text-muted">hours</span>}
              onCommit={(v) => save({ staple_hours: v }, `Staples at ${plural(Number(v), 'hour')}`, { inline: true })}
            />
          }
        />
        <Row
          name="Burnt out lasts"
          desc="Then the game comes back to picks by itself"
          right={
            <InlineField
              label="For"
              value={String(s.burnout_days)}
              inputMode="numeric"
              className="w-20 text-right tabular-nums"
              wrapClassName="items-end"
              after={<span className="text-sm text-muted">days</span>}
              onCommit={(v) => save({ burnout_days: v }, `Burnt out for ${plural(Number(v), 'day')}`, { inline: true })}
            />
          }
        />
        <Row
          name="Wishlist and suggestions"
          desc="Games you don't own from your series, and your Steam wishlist, in Lists"
          right={
            <Segmented
              label="Wishlist and suggestions"
              value={s.wishlist ? 'on' : 'off'}
              options={[
                { value: 'on', label: 'On' },
                { value: 'off', label: 'Off' },
              ]}
              onChange={(v) => void save({ wishlist: v === 'on' }, v === 'on' ? 'Wishlist and suggestions on' : 'Wishlist and suggestions off')}
            />
          }
        />
        <Row
          name="Games the AI looks at"
          tag={everyones(multi)}
          desc="More gives the AI wider choice but costs more per pick (default 120)"
          right={
            <InlineField
              label="Up to"
              value={String(s.max_candidates)}
              inputMode="numeric"
              className="w-20 text-right tabular-nums"
              wrapClassName="items-end"
              after={<span className="text-sm whitespace-nowrap text-muted">per pick</span>}
              onCommit={(v) => save({ max_candidates: v }, `Up to ${v} games per pick`, { inline: true })}
            />
          }
        />
      </RowGrid>
    </Section>
  )
}
