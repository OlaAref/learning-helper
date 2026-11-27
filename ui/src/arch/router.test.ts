import { describe, expect, it } from 'vitest'
import { hrefFor, parseHash } from './router'

describe('arch router', () => {
  it('shows the overview by default', () => {
    expect(parseHash('#/arch')).toEqual({ name: 'home' })
    expect(parseHash('#/arch/nonsense')).toEqual({ name: 'home' })
  })

  it('round-trips lecture and task routes', () => {
    const lecture = { name: 'lecture', section: 's03-x', lecture: 'l08-performance' } as const
    expect(hrefFor(lecture)).toBe('#/arch/lecture/s03-x/l08-performance')
    expect(parseHash(hrefFor(lecture))).toEqual(lecture)
    const task = { name: 'task', section: 's03-x', lecture: 'l08-performance', task: 'downtime budget' } as const
    expect(hrefFor(task)).toBe('#/arch/task/s03-x/l08-performance/downtime%20budget')
    expect(parseHash(hrefFor(task))).toEqual(task)
  })
})
