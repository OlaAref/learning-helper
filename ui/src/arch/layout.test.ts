import { describe, expect, it } from 'vitest'
import { layoutDiagram, NODE_H } from './layout'

const node = (id: string) => ({ id, type: 't', label: id })

describe('layoutDiagram', () => {
  it('puts each node one column right of its predecessor', () => {
    const l = layoutDiagram({
      nodes: [node('c'), node('lb'), node('app')],
      edges: [{ from: 'c', to: 'lb' }, { from: 'lb', to: 'app' }],
    })
    expect(l.positions.c.x).toBeLessThan(l.positions.lb.x)
    expect(l.positions.lb.x).toBeLessThan(l.positions.app.x)
  })

  it('stacks nodes of the same column without overlapping', () => {
    const l = layoutDiagram({ nodes: [node('a'), node('b')], edges: [] })
    expect(l.positions.a.x).toBe(l.positions.b.x)
    expect(Math.abs(l.positions.a.y - l.positions.b.y)).toBeGreaterThan(NODE_H)
  })

  it('terminates on cycles and ignores edges to missing nodes', () => {
    const l = layoutDiagram({
      nodes: [node('a'), node('b')],
      edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'a' }, { from: 'a', to: 'ghost' }],
    })
    expect(Object.keys(l.positions).sort()).toEqual(['a', 'b'])
    expect(l.width).toBeGreaterThan(0)
  })

  it('has a size for an empty diagram', () => {
    const l = layoutDiagram({ nodes: [], edges: [] })
    expect(l.width).toBeGreaterThan(0)
    expect(l.height).toBeGreaterThan(0)
  })
})
