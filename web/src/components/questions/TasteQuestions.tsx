import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api'
import type { GameView, HabitKey, StatementKind, TasteSubject } from '../../types'
import { cx, andList } from '../../lib/format'
import { SentenceChoice } from '../SentenceMenu'
import { Skeleton } from '../Skeleton'
import { useToast } from '../useToast'
import { CHIP, CHIP_OFF, CHIP_ON, DIARY_SENTENCE, HABIT_CHOICES, SESSION_BLANK, SESSION_MINUTES } from '../profile/words'
import { keys } from '../../lib/queries'
import { errorText } from '../../lib/errors'
import { LoadError } from '../LoadError'
import { PersonalPill, Heading, Buttons } from './parts'
import { FavouritesStep } from './FavouritesStep'
import { WhyStep } from './WhyStep'
import { ChipQuestion } from './ChipQuestion'

type Step = 'favourites' | 'why' | 'quick' | 'done'

/** The first-run questions: favourites from your most played, why
 *  you love them, then quick questions, every one skippable. Each answer is
 *  saved as it's given, as the same statements the profile page writes, so
 *  leaving halfway keeps what was said. "Tune your profile" shows it on a
 *  page of its own, where `onFinish` is where it goes at the end; the setup
 *  wizard shows it as a step and passes `onEnd`, which takes the
 *  last question's Next instead of the summary. */
export function TasteQuestions({
  onFinish,
  onEnd,
  onBack,
  onSkip,
}: {
  onFinish: (to: 'pick' | 'profile') => void
  onEnd?: () => void
  /** Back from the first page: the wizard's step before. */
  onBack?: () => void
  /** "Skip this step", on the pages before the last, whose Next already ends the step. */
  onSkip?: () => void
}) {
  const qc = useQueryClient()
  const toast = useToast()
  const taste = useQuery({ queryKey: ['taste'], queryFn: api.taste })
  const questions = useQuery({ queryKey: ['taste-questions'], queryFn: api.tasteQuestions })
  const [step, setStep] = useState<Step>('favourites')
  const [busy, setBusy] = useState<Set<string>>(new Set())

  const refresh = () =>
    Promise.all(['taste', 'taste-questions', 'taste-sources'].map((k) => qc.invalidateQueries({ queryKey: [k] })))

  /** Run a save under `key` (so its button waits), then read the profile again. */
  const save = async (key: string, what: string, f: () => Promise<unknown>) => {
    if (busy.has(key)) return
    setBusy((b) => new Set(b).add(key))
    try {
      await f()
    } catch (e) {
      toast.error(what, errorText(e))
    } finally {
      await refresh()
      setBusy((b) => {
        const n = new Set(b)
        n.delete(key)
        return n
      })
    }
  }

  const t = taste.data
  const q = questions.data
  if (taste.isError || questions.isError) {
    return (
      <LoadError error={(taste.error ?? questions.error)} onRetry={() => void refresh()}>
        Couldn't load the questions.
      </LoadError>
    )
  }
  if (!t || !q) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  const favouriteOf = (id: number) => t.favourites.find((f) => f.game.id === id)
  const toggleFavourite = (g: GameView) => {
    const f = favouriteOf(g.id)
    void save(`fav:${g.id}`, f ? `Couldn't take ${g.name} off` : `Couldn't add ${g.name}`, () =>
      f ? api.tasteDelete(f.id) : api.tasteState({ kind: 'favourite', title_id: g.id }),
    )
  }
  const statementOf = (about: string) => t.statements.find((s) => s.about === about)
  const toggleStatement = (kind: StatementKind, s: TasteSubject) => {
    const cur = statementOf(s.about)
    void save(`st:${s.about}`, `Couldn't save ${s.label}`, () =>
      cur && cur.kind === kind ? api.tasteDelete(cur.id) : api.tasteState({ kind, about: s.about }),
    )
  }
  const habit = (k: HabitKey) => t.habits.find((h) => h.about === k)
  const setHabit = (k: HabitKey, value: number | string[] | null) => {
    const h = habit(k)
    void save(`habit:${k}`, "Couldn't save that", () =>
      value == null ? (h ? api.tasteDelete(h.id) : Promise.resolve()) : api.tasteState({ kind: 'context', about: k, why: value, note: h?.note ?? null }),
    )
  }
  const setDiary = (on: boolean) =>
    void save('diary', on ? "Couldn't turn the play diary on" : "Couldn't turn it off", async () => {
      const r = await api.tasteDiary(on)
      qc.invalidateQueries({ queryKey: keys.settings })
      if (on && r.diary.error) toast.error('The play diary is on, but Steam didn’t answer', r.diary.error)
    })

  const steps: Step[] = ['favourites', 'why', 'quick']
  const at = steps.indexOf(step)
  const go = (s: Step) => {
    setStep(s)
    window.scrollTo({ top: 0 })
  }

  return (
    <div className="flex max-w-[960px] flex-col gap-8">
      {step !== 'done' && (
        <p className="m-0 text-sm text-dim" aria-live="polite">
          {at + 1} of {steps.length}
        </p>
      )}
      {step === 'favourites' && (
        <FavouritesStep
          mostPlayed={q.most_played.map((m) => m.game)}
          fewPlayed={q.few_played}
          favourites={t.favourites}
          busy={busy}
          onToggle={toggleFavourite}
          onNext={() => go(t.favourites.length ? 'why' : 'quick')}
          onBack={onBack}
          onSkip={onSkip}
        />
      )}
      {step === 'why' && (
        <WhyStep
          favourites={t.favourites}
          busy={busy}
          onSave={(f, edit) =>
            void save(`${edit.note == null ? 'why' : 'note'}:${f.id}`, `Couldn't save why you love ${f.game.name}`, () =>
              api.tasteEdit(f.id, edit),
            )
          }
          onBack={() => go('favourites')}
          onNext={() => go('quick')}
          onSkip={onSkip}
        />
      )}
      {step === 'quick' && (
        <section aria-labelledby="q-quick" className="flex flex-col gap-8">
          <Heading id="q-quick" title="A few quick questions" desc="Answer any, skip the rest. You can change every answer on your profile." />
          <ChipQuestion
            title="Genres or moods you love"
            desc="Picks rank games like these higher."
            subjects={q.loves}
            chosen={(s) => statementOf(s.about)?.kind === 'like'}
            busy={busy}
            onToggle={(s) => toggleStatement('like', s)}
          />
          <ChipQuestion
            title="Hard nos"
            desc="Never picked, whatever you ask for. The count is the games in your library each one leaves out."
            subjects={q.hard_nos}
            chosen={(s) => statementOf(s.about)?.kind === 'hard_no'}
            busy={busy}
            withCount
            onToggle={(s) => toggleStatement('hard_no', s)}
          />
          <div className="flex flex-col gap-2">
            <h3 className="m-0 text-[16px] font-bold">How long you usually play</h3>
            <p className="m-0 text-[14.5px] text-muted">Picks use this when you don’t say how long.</p>
            <p className="m-0 text-[15.5px] leading-[1.6] text-muted">
              On a weeknight, for{' '}
              <SentenceChoice
                label="How long on a weeknight"
                value={typeof habit('weeknight')?.value === 'number' ? String(habit('weeknight')?.value) : ''}
                options={SESSION_MINUTES}
                placeholder={SESSION_BLANK}
                onChange={(v) => setHabit('weeknight', v ? Number(v) : null)}
              />
              , and on a weekend for{' '}
              <SentenceChoice
                label="How long on a weekend"
                value={typeof habit('weekend')?.value === 'number' ? String(habit('weekend')?.value) : ''}
                options={SESSION_MINUTES}
                placeholder={SESSION_BLANK}
                onChange={(v) => setHabit('weekend', v ? Number(v) : null)}
              />
              .
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <h3 className="m-0 flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-[16px] font-bold">
                When, where and who with <PersonalPill />
              </h3>
              <p className="m-0 text-[14.5px] text-muted">
                Only what you choose here. Picks use it to fit the time you have, and it goes to your AI with each pick.
              </p>
            </div>
            {HABIT_ROWS.map(([k, question]) => {
              const options = HABIT_CHOICES[k] ?? []
              const cur = Array.isArray(habit(k)?.value) ? (habit(k)?.value as string[]) : []
              return (
                <div key={k} className="flex flex-col gap-1.5">
                  <span className="text-[14.5px] text-muted">{question}</span>
                  <div role="group" aria-label={question} className="flex flex-wrap gap-2">
                    {options.map((o) => {
                      const on = cur.includes(o.value)
                      const next = on ? cur.filter((x) => x !== o.value) : [...cur, o.value]
                      return (
                        <button
                          key={o.value}
                          type="button"
                          aria-pressed={on}
                          disabled={busy.has(`habit:${k}`)}
                          onClick={() => setHabit(k, next.length ? options.map((c) => c.value).filter((v) => next.includes(v)) : null)}
                          className={cx(CHIP, on ? CHIP_ON : CHIP_OFF)}
                        >
                          {o.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="m-0 flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-[16px] font-bold">
              The play diary <PersonalPill />
            </h3>
            <p className="m-0 max-w-[760px] text-[15px] leading-[1.6] text-muted">
              Off unless you turn it on. {DIARY_SENTENCE} The diary itself stays on this computer; the habits it finds go to your AI
              with your picks. You can turn it off or delete it any time on your profile.
              {!q.diary.steam && ' It needs your Steam Web API key and Steam ID (Settings › Accounts) to read anything.'}
            </p>
            <div role="group" aria-label="Keep a play diary" className="flex flex-wrap gap-2">
              {[
                [true, 'Keep a diary'],
                [false, 'No thanks'],
              ].map(([on, label]) => (
                <button
                  key={String(on)}
                  type="button"
                  aria-pressed={q.diary.on === on}
                  disabled={busy.has('diary')}
                  onClick={() => q.diary.on !== on && setDiary(on as boolean)}
                  className={cx(CHIP, q.diary.on === on ? CHIP_ON : CHIP_OFF)}
                >
                  {label as string}
                </button>
              ))}
            </div>
          </div>
          <Buttons
            onBack={() => go(t.favourites.length ? 'why' : 'favourites')}
            onNext={() => (onEnd ? onEnd() : go('done'))}
            next={onEnd ? 'Next' : 'Done'}
          />
        </section>
      )}
      {step === 'done' && (
        <section aria-labelledby="q-done" className="flex flex-col gap-5">
          <Heading id="q-done" title="That’s your profile" desc={doneText(t.favourites.length, t.statements, t.habits.length, q.diary.on)} />
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn-accent h-11" onClick={() => onFinish('pick')}>
              Pick something to play
            </button>
            <button type="button" className="btn-outline h-11" onClick={() => onFinish('profile')}>
              See your profile
            </button>
          </div>
        </section>
      )}
    </div>
  )
}

/** The habits the quick questions ask, as the profile's Habits section does. */
const HABIT_ROWS: [HabitKey, string][] = [
  ['times', 'When you usually play'],
  ['where', 'Where you play'],
  ['who', 'Who you play with'],
]

function doneText(favourites: number, statements: { kind: StatementKind }[], habits: number, diary: boolean): string {
  const n = (k: StatementKind) => statements.filter((s) => s.kind === k).length
  const parts = [
    favourites ? `${favourites} ${favourites === 1 ? 'favourite' : 'favourites'}` : '',
    n('like') ? `${n('like')} ${n('like') === 1 ? 'like' : 'likes'}` : '',
    n('dislike') ? `${n('dislike')} ${n('dislike') === 1 ? 'dislike' : 'dislikes'}` : '',
    n('hard_no') ? `${n('hard_no')} ${n('hard_no') === 1 ? 'hard no' : 'hard nos'}` : '',
    habits ? `${habits} ${habits === 1 ? 'habit' : 'habits'}` : '',
  ].filter(Boolean)
  const said = parts.length ? `It holds ${andList(parts)}, and picks read it from now on.` : 'You skipped everything, which is fine: picks lean on how you play.'
  return `${said} The play diary is ${diary ? 'on' : 'off'}.`
}
