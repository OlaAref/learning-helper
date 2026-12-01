import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {cleanup, render, screen} from '@testing-library/react'
import App from './App'

const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }))

/** Answers the calls each screen makes on load, and records every URL so tests can check which service was used. */
function mockBackend(): string[] {
  const calls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      calls.push(url)
      if (url === '/api/services') {
        return json([
          { id: 'notion', name: 'Notion Sync', up: true },
          { id: 'db', name: 'DB Practice Lab', up: false },
          { id: 'arch', name: 'Architecture Lab', up: true },
        ])
      }
      if (url === '/api/notion/status') {
        return json({ connected: true, localFolder: 'D:/x', mode: 'auto', intervalSeconds: 60, pushEnabled: true })
      }
      if (url === '/api/notion/pages') return json([])
      if (url === '/api/db/overview') {
        return json([{ id: 'acid', course: 'Course', title: 'ACID', notes: '', lectures: [{ id: 'l08', number: 8, title: 'Transactions', quizTotal: 3, quizCorrect: 1, tasks: [] }] }])
      }
      if (url === '/api/arch/overview') {
        return json([{ id: 's03', course: 'Course', title: 'Quality Attributes', notes: '', lectures: [{ id: 'l08', number: 8, title: 'Performance', quizTotal: 0, quizCorrect: 0, tasks: [] }] }])
      }
      return Promise.resolve(new Response('{}', { status: 404 }))
    }),
  )
  vi.stubGlobal('EventSource', class { addEventListener() {} close() {} })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  return calls
}

beforeEach(() => vi.unstubAllGlobals())
afterEach(() => {
  cleanup()
  window.location.hash = ''
})

describe('App', () => {
  it('lists all projects on the home screen with their service status', async () => {
    mockBackend()
    window.location.hash = '#/'
    render(<App />)
    expect((screen.getByText('Open Notion Sync').closest('a') as HTMLAnchorElement).getAttribute('href')).toBe('#/notion')
    expect((screen.getByText('Open DB Practice Lab').closest('a') as HTMLAnchorElement).getAttribute('href')).toBe('#/db')
    expect((screen.getByText('Open Architecture Lab').closest('a') as HTMLAnchorElement).getAttribute('href')).toBe('#/arch')
    expect((screen.getByText('Open DB Visual Lab').closest('a') as HTMLAnchorElement).getAttribute('href')).toBe('#/db-visual')
    expect((screen.getByText('Open Architecture Visual Lab').closest('a') as HTMLAnchorElement).getAttribute('href')).toBe('#/arch-visual')
    expect(screen.getAllByText('Runs in the browser').length).toBe(2)
    expect((await screen.findAllByText('Running')).length).toBe(2)
    expect(screen.getByText('Service not running')).toBeTruthy()
  })

  it('opens the Notion project against notion-service only, with a way back', async () => {
    const calls = mockBackend()
    window.location.hash = '#/notion'
    render(<App />)
    expect(await screen.findByText('Connected workspace')).toBeTruthy()
    expect((screen.getByText('All projects').closest('a') as HTMLAnchorElement).getAttribute('href')).toBe('#/')
    expect(calls.some((u) => u.startsWith('/api/db/'))).toBe(false)
  })

  it('opens the DB lab against db-lab-service only, with a way back', async () => {
    const calls = mockBackend()
    window.location.hash = '#/db'
    render(<App />)
    expect(await screen.findByText('8. Transactions', { selector: '.ellipsis' })).toBeTruthy()
    expect((screen.getByText('All projects').closest('a') as HTMLAnchorElement).getAttribute('href')).toBe('#/')
    expect(calls.some((u) => u.startsWith('/api/notion/'))).toBe(false)
  })

  it('opens the architecture lab against architecture-lab-service only, with a way back', async () => {
    const calls = mockBackend()
    window.location.hash = '#/arch'
    render(<App />)
    expect(await screen.findByText('8. Performance', { selector: '.ellipsis' })).toBeTruthy()
    expect((screen.getByText('All projects').closest('a') as HTMLAnchorElement).getAttribute('href')).toBe('#/')
    expect(calls.some((u) => u.startsWith('/api/notion/') || u.startsWith('/api/db/'))).toBe(false)
  })

  it('opens DB Visual Lab without calling any service, with a way back', async () => {
    const calls = mockBackend()
    vi.stubGlobal('requestAnimationFrame', () => 0)
    window.location.hash = '#/db-visual'
    render(<App/>)
    expect(await screen.findByText('Isolation & read phenomena')).toBeTruthy()
    expect(window.location.hash).toBe('#/db-visual/isolation/1')
    expect(screen.getByText('Two sessions, one table')).toBeTruthy()
    expect(document.querySelector('svg.iso-stage')).toBeTruthy()
    expect((screen.getByText('All projects').closest('a') as HTMLAnchorElement).getAttribute('href')).toBe('#/')
    expect(calls).toEqual([])
  })

  it('opens a DB Visual Lab step from its URL and draws that step', async () => {
    mockBackend()
    vi.stubGlobal('requestAnimationFrame', () => 0)
    window.location.hash = '#/db-visual/isolation/14'
    render(<App/>)
    expect(await screen.findByText('Isolation levels at a glance')).toBeTruthy()
    expect(document.querySelectorAll('.matrix tbody tr').length).toBe(4)
  })

  it('opens the Architecture Visual Lab without calling any service, with a way back', async () => {
    const calls = mockBackend()
    vi.stubGlobal('requestAnimationFrame', () => 0)
    window.location.hash = '#/arch-visual'
    render(<App/>)
    expect(await screen.findByText('Architectural drivers')).toBeTruthy()
    expect(window.location.hash).toBe('#/arch-visual/l03-introduction-to-system-design-and-architectural-drivers/1')
    expect((screen.getByText('All projects').closest('a') as HTMLAnchorElement).getAttribute('href')).toBe('#/')
    expect(
        (screen.getByText('Practise in Architecture Lab').closest('a') as HTMLAnchorElement).getAttribute('href'),
    ).toBe('#/arch/lecture/s02-requirements-and-drivers/l03-introduction-to-system-design-and-architectural-drivers')
    expect(calls).toEqual([])
  })

  it('draws each kind of Architecture Visual Lab diagram from its URL', async () => {
    mockBackend()
    vi.stubGlobal('requestAnimationFrame', () => 0)
    const cases: [string, string][] = [
      ['l03-introduction-to-system-design-and-architectural-drivers/2', '.bin'],
      ['l04-feature-requirements-step-by-step-process/4', '.life'],
      ['l09-scalability/3', '.node'],
      ['l08-performance/3', '.av-stage.chart'],
    ]
    for (const [path, sel] of cases) {
      window.location.hash = `#/arch-visual/${path}`
      const {unmount} = render(<App/>)
      await screen.findAllByText(/Step/)
      expect(document.querySelector(sel), path).toBeTruthy()
      unmount()
    }
  })
})
