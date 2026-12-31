import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { api } from '../api'
import type { PickBatch } from '../types'
import { MOCK_GAME } from '../test/mockGame'
import { ToastProvider } from '../components/Toast'
import { HistoryPage } from './HistoryPage'
import { PickPage } from './PickPage'
import { BigCuratePage } from './big/BigCuratePage'
import { BigDecidePage } from './big/BigDecidePage'

const pick = { appid: null, reason: 'Fits.', feedback: null, rating: null, owned: true }
const BATCH = {
  batch_id: 'b1',
  prompt: 'something calm',
  created_at: 1_800_000_000,
  model: 'fake',
  shown: 2,
  picks: [
    { ...pick, id: 7, name: 'Hades', slot: 0, game: null },
    { ...pick, id: MOCK_GAME.id, name: MOCK_GAME.name, slot: 1, game: MOCK_GAME },
  ],
  spares: [],
  removed: [{ ...pick, id: 8, name: 'Portal 2', slot: null, game: null, feedback: { action: 'not_tonight', text: null, at: 1 } }],
} as unknown as PickBatch

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 500 })))
  vi.spyOn(api, 'history').mockResolvedValue([BATCH])
  vi.spyOn(api, 'playLater').mockResolvedValue([])
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function show(page: ReactNode) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ToastProvider>{page}</ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

it.each([
  ['the Pick page', PickPage],
  ['big screen', BigCuratePage],
])("%s shows a lineup's other picks when a game has left the library", async (_, Page) => {
  show(<Page />)
  expect(await screen.findByRole('heading', { name: 'Hades' })).toBeTruthy()
  expect(screen.getByText('No longer in your library.')).toBeTruthy()
  expect(screen.getByRole('article', { name: new RegExp(MOCK_GAME.name) })).toBeTruthy()
})

it('History names games that have left the library', async () => {
  show(<HistoryPage />)
  await screen.findByText(/something calm/)
  if (!screen.queryByText('No longer in your library.')) fireEvent.click(screen.getByRole('button', { name: /something calm/ }))
  expect(await screen.findByText('No longer in your library.')).toBeTruthy()
  expect(screen.getByText('Portal 2').closest('button')).toBeNull()
})

it("Help me decide leaves them out of its choices", async () => {
  show(<BigDecidePage />)
  expect(await screen.findByRole('button', { name: new RegExp(MOCK_GAME.name) })).toBeTruthy()
  expect(screen.queryByText('Hades')).toBeNull()
})
