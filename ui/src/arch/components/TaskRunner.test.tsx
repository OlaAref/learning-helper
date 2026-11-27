import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import TaskRunner from './TaskRunner'

const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }))
const base = {
  section: 's',
  lecture: 'l',
  lectureTitle: 'Lecture',
  difficulty: 'easy',
  hints: ['first hint'],
  parts: [],
  categories: [],
  items: [],
  passMark: 0,
  done: false,
}

function mock(task: object, submitBody: object) {
  const calls: { url: string; body?: string }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body as string | undefined })
      if (url === '/api/arch/tasks/s/l/t') return json({ ...base, id: 't', title: 'A task', statement: 'Do **it**', ...task })
      if (url === '/api/arch/tasks/s/l/t/submit') return json(submitBody)
      if (url === '/api/arch/tasks/s/l/t/solution') return json({ explanation: 'Because.', answers: { p1: '525.6', i1: 'A' } })
      if (url === '/api/arch/overview') return json([])
      return Promise.resolve(new Response('{}', { status: 404 }))
    }),
  )
  return calls
}

function renderRunner() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <TaskRunner section="s" lecture="l" task="t" />
    </QueryClientProvider>,
  )
}

beforeEach(() => vi.unstubAllGlobals())
afterEach(() => cleanup())

describe('TaskRunner', () => {
  it('submits calc answers keyed by part id and shows the per-part verdict', async () => {
    const calls = mock(
      { kind: 'calc', parts: [{ id: 'p1', label: 'Downtime', unit: 'min' }] },
      { passed: false, items: [{ id: 'p1', description: 'Downtime', passed: false, detail: 'Too high' }] },
    )
    renderRunner()
    fireEvent.change(await screen.findByLabelText('Downtime'), { target: { value: '900' } })
    fireEvent.click(screen.getByText('Check answers'))
    expect(await screen.findByText('✗ Too high')).toBeTruthy()
    expect(screen.getByText('Not yet.')).toBeTruthy()
    expect(calls.find((c) => c.url.endsWith('/submit'))?.body).toBe(JSON.stringify({ answers: { p1: '900' } }))
  })

  it('classifies with a select per item and reports a pass', async () => {
    mock(
      { kind: 'classify', categories: ['A', 'B'], items: [{ id: 'i1', text: 'First item' }] },
      { passed: true, items: [{ id: 'i1', description: 'First item', passed: true, detail: '' }] },
    )
    renderRunner()
    fireEvent.change(await screen.findByLabelText('First item'), { target: { value: 'A' } })
    fireEvent.click(screen.getByText('Check answers'))
    expect(await screen.findByText('Passed.')).toBeTruthy()
  })

  it('records a checklist as ticked items', async () => {
    const calls = mock(
      { kind: 'checklist', passMark: 1, items: [{ id: 'c1', text: 'Covered it' }] },
      { passed: true, items: [{ id: 'c1', description: 'Covered it', passed: true, detail: '' }] },
    )
    renderRunner()
    fireEvent.click(await screen.findByLabelText('Covered it'))
    fireEvent.click(screen.getByText('Record'))
    await waitFor(() => expect(screen.getByText('Passed.')).toBeTruthy())
    expect(calls.find((c) => c.url.endsWith('/submit'))?.body).toBe(JSON.stringify({ answers: { c1: 'true' } }))
  })

  it('reveals hints one at a time and the solution only on request', async () => {
    const calls = mock({ kind: 'calc', parts: [{ id: 'p1', label: 'Downtime', unit: 'min' }] }, {})
    renderRunner()
    await screen.findByLabelText('Downtime')
    expect(screen.queryByText(/first hint/)).toBeNull()
    expect(calls.some((c) => c.url.endsWith('/solution'))).toBe(false)
    fireEvent.click(screen.getByText('Show hint 1 of 1'))
    expect(screen.getByText(/first hint/)).toBeTruthy()
    fireEvent.click(screen.getByText('Show solution'))
    expect(await screen.findByText('525.6')).toBeTruthy()
    expect(screen.getByText('Because.')).toBeTruthy()
  })
})
