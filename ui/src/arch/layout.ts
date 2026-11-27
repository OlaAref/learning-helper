import type { Diagram } from './api'

export const NODE_W = 150
export const NODE_H = 40
const GAP_X = 70
const GAP_Y = 24
const PAD = 16

export type Layout = { positions: Record<string, { x: number; y: number }>; width: number; height: number }

/**
 * Left-to-right layers: a node sits one column right of its furthest predecessor, so traffic reads from the clients
 * on the left to the data on the right. Cycles cannot push a node past the last column.
 */
export function layoutDiagram(d: Diagram): Layout {
  const n = d.nodes.length
  const layer: Record<string, number> = {}
  d.nodes.forEach((node) => (layer[node.id] = 0))
  for (let pass = 0; pass < n; pass++) {
    let changed = false
    for (const e of d.edges) {
      if (!(e.from in layer) || !(e.to in layer)) continue
      const next = Math.min(layer[e.from] + 1, n - 1)
      if (next > layer[e.to]) {
        layer[e.to] = next
        changed = true
      }
    }
    if (!changed) break
  }
  const rows: Record<number, number> = {}
  const positions: Layout['positions'] = {}
  let maxLayer = 0
  let maxRows = 0
  for (const node of d.nodes) {
    const l = layer[node.id]
    const row = rows[l] ?? 0
    rows[l] = row + 1
    positions[node.id] = { x: PAD + l * (NODE_W + GAP_X), y: PAD + row * (NODE_H + GAP_Y) }
    maxLayer = Math.max(maxLayer, l)
    maxRows = Math.max(maxRows, row + 1)
  }
  return {
    positions,
    width: PAD * 2 + (maxLayer + 1) * NODE_W + maxLayer * GAP_X,
    height: PAD * 2 + Math.max(maxRows, 1) * NODE_H + Math.max(maxRows - 1, 0) * GAP_Y,
  }
}
