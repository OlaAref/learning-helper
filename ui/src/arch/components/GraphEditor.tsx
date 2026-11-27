import { useState } from 'react'
import type { Diagram, TaskView } from '../api'
import { layoutDiagram, NODE_H, NODE_W } from '../layout'

type Props = { components: TaskView['components']; diagram: Diagram; onChange: (d: Diagram) => void }

/** The next unused node id and "<Component> <n>" label. */
function nextNode(d: Diagram, type: string, label: string) {
  const idNum = d.nodes.reduce((max, n) => Math.max(max, Number(n.id.replace(/^n/, '')) || 0), 0) + 1
  const used = d.nodes
    .filter((n) => n.type === type)
    .map((n) => Number(n.label.slice(label.length + 1)) || 0)
  return { id: `n${idNum}`, type, label: `${label} ${Math.max(0, ...used) + 1}` }
}

export default function GraphEditor({ components, diagram, onChange }: Props) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const layout = layoutDiagram(diagram)
  const nameOf = (id: string) => diagram.nodes.find((n) => n.id === id)?.label ?? id
  const exists = diagram.edges.some((e) => e.from === from && e.to === to)
  const canConnect = from !== '' && to !== '' && from !== to && !exists

  return (
    <div className="grapheditor">
      <div className="label">Add components</div>
      <div className="palette">
        {components.map((c) => (
          <button
            key={c.id}
            className="btn small"
            onClick={() => onChange({ ...diagram, nodes: [...diagram.nodes, nextNode(diagram, c.id, c.label)] })}
          >
            + {c.label}
          </button>
        ))}
      </div>

      <div className="label">Connect (traffic flows from → to)</div>
      <div className="connect">
        <select className="field" aria-label="From" value={from} onChange={(e) => setFrom(e.target.value)}>
          <option value="">From…</option>
          {diagram.nodes.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}
        </select>
        <span aria-hidden="true">→</span>
        <select className="field" aria-label="To" value={to} onChange={(e) => setTo(e.target.value)}>
          <option value="">To…</option>
          {diagram.nodes.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}
        </select>
        <button
          className="btn small"
          disabled={!canConnect}
          onClick={() => onChange({ ...diagram, edges: [...diagram.edges, { from, to }] })}
        >
          Connect
        </button>
      </div>

      <div className="diagramwrap">
        <svg
          role="img"
          aria-label="Your diagram"
          width={layout.width}
          height={layout.height}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
        >
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" className="arrowhead" />
            </marker>
          </defs>
          {diagram.edges.map((e, i) => {
            const a = layout.positions[e.from]
            const b = layout.positions[e.to]
            if (!a || !b) return null
            const forward = b.x > a.x
            const x1 = forward ? a.x + NODE_W : a.x
            const x2 = forward ? b.x : b.x + NODE_W
            return (
              <line key={i} className="edgeline" x1={x1} y1={a.y + NODE_H / 2} x2={x2} y2={b.y + NODE_H / 2} markerEnd="url(#arrow)" />
            )
          })}
          {diagram.nodes.map((n) => {
            const p = layout.positions[n.id]
            return (
              <g key={n.id} transform={`translate(${p.x},${p.y})`}>
                <rect className="nodebox" width={NODE_W} height={NODE_H} rx="8" />
                <text className="nodetext" x={NODE_W / 2} y={NODE_H / 2 + 4} textAnchor="middle">{n.label}</text>
              </g>
            )
          })}
        </svg>
        {diagram.nodes.length === 0 && <p className="muted small">Add components to start your diagram.</p>}
      </div>

      {diagram.nodes.length > 0 && (
        <div className="diagramlists">
          <ul className="chiplist" aria-label="Components">
            {diagram.nodes.map((n) => (
              <li key={n.id} className="chip neutral">
                {n.label}
                <button
                  className="x"
                  aria-label={`Remove ${n.label}`}
                  onClick={() =>
                    onChange({
                      nodes: diagram.nodes.filter((m) => m.id !== n.id),
                      edges: diagram.edges.filter((e) => e.from !== n.id && e.to !== n.id),
                    })
                  }
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          <ul className="chiplist" aria-label="Connections">
            {diagram.edges.map((e, i) => (
              <li key={i} className="chip neutral">
                {nameOf(e.from)} → {nameOf(e.to)}
                <button
                  className="x"
                  aria-label={`Remove ${nameOf(e.from)} to ${nameOf(e.to)}`}
                  onClick={() => onChange({ ...diagram, edges: diagram.edges.filter((_, j) => j !== i) })}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
