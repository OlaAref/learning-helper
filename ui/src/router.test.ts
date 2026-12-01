import {describe, expect, it} from 'vitest'
import {areaOf} from './router'

describe('areaOf', () => {
  it('opens the home screen by default', () => {
    expect(areaOf('')).toBe('home')
    expect(areaOf('#/')).toBe('home')
    expect(areaOf('#/nonsense')).toBe('home')
  })

  it('sends each prefix to its project', () => {
    expect(areaOf('#/notion')).toBe('notion')
    expect(areaOf('#/notion/page/abc')).toBe('notion')
    expect(areaOf('#/db')).toBe('db')
    expect(areaOf('#/db/task/acid/l10/t1')).toBe('db')
    expect(areaOf('#/arch')).toBe('arch')
    expect(areaOf('#/arch/lecture/s03/l08')).toBe('arch')
    expect(areaOf('#/db-visual')).toBe('db-visual')
    expect(areaOf('#/db-visual/isolation/3')).toBe('db-visual')
    expect(areaOf('#/visual')).toBe('home')
    expect(areaOf('#/arch-visual')).toBe('arch-visual')
    expect(areaOf('#/arch-visual/l08-performance/2')).toBe('arch-visual')
  })
})
