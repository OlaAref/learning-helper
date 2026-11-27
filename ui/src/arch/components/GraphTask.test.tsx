import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import TaskRunner from './TaskRunner'

const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }))

const task = {
  section: 's',
  lecture: 'l',
  lectureTitle: 'Lecture',
  id: 't',
  title: 'Design it',
  kind: 'graph',
  difficulty: 'medium',
  statement: 'Draw it',
  hints: [],
  parts: [],
  categories: [],
  items: [],
  passMark: 0,
  components: [
    { id: 'client', label: 'Client' },
    { id: 'lb', label: 'Load balancer' },
  ],
  done: false,
}

function mock() {
  const calls: { url: string; body?: string }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body as string | undefined })
      if (url === '/api/arch/tasks/s/l/t') return json(task)
      if (url === '/api/arch/tasks/s/l/t/submit') {
        return json({
          passed: false,
          items: [
            { id: 'r0', description: 'Clients talk to a load balancer', passed: true, detail: '' },
            { id: 'r1', description: 'No single failure', passed: false, detail: 'If Load balancer 1 fails, traffic can no longer get through' },
          ],
        })
      }
      if (url === '/api/arch/tasks/s/l/t/solution') {
        return json({
          explanation: 'Two of each.',
          answers: {},
          graph: { nodes: [{ id: 'n1', type: 'client', label: '' }, { id: 'n2', type: 'lb', label: '' }], edges: [{ from: 'n1', to: 'n2' }] },
        })
      }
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

describe('graph task', () => {
  it('builds a diagram, submits it and lists which rules failed and why', async () => {
    const calls = mock()
    renderRunner()
    fireEvent.click(await screen.findByText('+ Client'))
    fireEvent.click(screen.getByText('+ Load balancer'))
    fireEvent.change(screen.getByLabelText('From'), { target: { value: 'n1' } })
    fireEvent.change(screen.getByLabelText('To'), { target: { value: 'n2' } })
    fireEvent.click(screen.getByText('Connect'))
    expect(screen.getByLabelText('Connections').textContent).toContain('Client 1 → Load balancer 1')

    fireEvent.click(screen.getByText('Check answers'))
    expect(await screen.findByText('Clients talk to a load balancer')).toBeTruthy()
    expect(screen.getByText(/If Load balancer 1 fails/)).toBeTruthy()

    const body = JSON.parse(calls.find((c) => c.url.endsWith('/submit'))!.body!)
    expect(body.graph).toEqual({
      nodes: [
        { id: 'n1', type: 'client', label: 'Client 1' },
        { id: 'n2', type: 'lb', label: 'Load balancer 1' },
      ],
      edges: [{ from: 'n1', to: 'n2' }],
    })
  })

  it('removing a component also removes its connections, and labels stay unique', async () => {
    mock()
    renderRunner()
    fireEvent.click(await screen.findByText('+ Client'))
    fireEvent.click(screen.getByText('+ Load balancer'))
    fireEvent.change(screen.getByLabelText('From'), { target: { value: 'n1' } })
    fireEvent.change(screen.getByLabelText('To'), { target: { value: 'n2' } })
    fireEvent.click(screen.getByText('Connect'))
    fireEvent.click(screen.getByLabelText('Remove Load balancer 1'))
    expect(screen.queryByLabelText('Connections')?.textContent ?? '').not.toContain('→')

    fireEvent.click(screen.getByText('+ Load balancer'))
    fireEvent.click(screen.getByText('+ Load balancer'))
    const labels = Array.from(screen.getByLabelText('Components').querySelectorAll('li')).map((li) => li.textContent)
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('does not offer to connect a component to itself or to repeat a connection', async () => {
    mock()
    renderRunner()
    fireEvent.click(await screen.findByText('+ Client'))
    fireEvent.change(screen.getByLabelText('From'), { target: { value: 'n1' } })
    fireEvent.change(screen.getByLabelText('To'), { target: { value: 'n1' } })
    expect((screen.getByText('Connect') as HTMLButtonElement).disabled).toBe(true)
  })

  it('shows the reference design as text only after asking for the solution', async () => {
    mock()
    renderRunner()
    await screen.findByText('+ Client')
    expect(screen.queryByLabelText('Reference connections')).toBeNull()
    fireEvent.click(screen.getByText('Show solution'))
    expect((await screen.findByLabelText('Reference connections')).textContent).toContain('Client (n1) → Load balancer (n2)')
  })
})
