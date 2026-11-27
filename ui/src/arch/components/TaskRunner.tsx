import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type Answers, type CheckResponse, type Diagram, type TaskView } from '../api'
import { hrefFor } from '../router'
import { renderMarkdown } from '../../shared/markdown'
import GraphEditor from './GraphEditor'

const KIND_LABEL = { calc: 'Calculate', classify: 'Classify', checklist: 'Self-check', graph: 'Design' } as const

export default function TaskRunner({ section, lecture, task }: { section: string; lecture: string; task: string }) {
  const qc = useQueryClient()
  const view = useQuery({ queryKey: ['task', section, lecture, task], queryFn: () => api.task(section, lecture, task) })
  const [answers, setAnswers] = useState<Answers>({})
  const [diagram, setDiagram] = useState<Diagram>({ nodes: [], edges: [] })
  const [result, setResult] = useState<CheckResponse | null>(null)
  const [hints, setHints] = useState(0)
  const [showSolution, setShowSolution] = useState(false)
  const solution = useQuery({
    queryKey: ['solution', section, lecture, task],
    queryFn: () => api.solution(section, lecture, task),
    enabled: showSolution,
  })

  const submit = useMutation({
    mutationFn: () => api.submit(section, lecture, task, answers, view.data?.kind === 'graph' ? diagram : undefined),
    onSuccess: (r) => {
      setResult(r)
      qc.invalidateQueries({ queryKey: ['overview'] })
      qc.invalidateQueries({ queryKey: ['task', section, lecture, task] })
    },
  })

  if (view.isLoading) return <div className="page"><p className="muted">Loading task…</p></div>
  if (view.isError || !view.data) {
    return <div className="page"><p className="error">{(view.error as Error)?.message ?? 'Task not found'}</p></div>
  }
  const t = view.data
  const set = (key: string, value: string) => {
    setAnswers((a) => ({ ...a, [key]: value }))
    setResult(null)
  }
  const verdict = (id: string) => result?.items.find((i) => i.id === id)
  const changeDiagram = (d: Diagram) => {
    setDiagram(d)
    setResult(null)
  }

  return (
    <div className="page">
      <a className="link" href={hrefFor({ name: 'lecture', section, lecture })}>← {t.lectureTitle}</a>
      <h1 className="pagetitle">{t.title}</h1>
      <div className="metaline">
        <span className="chip neutral">{KIND_LABEL[t.kind]}</span>
        <span className="muted small">{t.difficulty}</span>
        {t.done && <span className="chip ok">done</span>}
      </div>

      <div className="card">
        <div className="prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(t.statement) }} />
      </div>

      <div className="card">
        {t.kind === 'graph' ? (
          <GraphEditor components={t.components} diagram={diagram} onChange={changeDiagram} />
        ) : (
          <TaskForm task={t} answers={answers} onChange={set} verdict={verdict} />
        )}
        {t.kind === 'graph' && result && (
          <ul className="checks" aria-label="Rules">
            {result.items.map((i) => (
              <li key={i.id} className={i.passed ? 'pass' : 'fail'}>
                <span className="mark">{i.passed ? '✓' : '✗'}</span>
                <span>
                  {i.description}
                  {!i.passed && i.detail && <span className="muted small"> — {i.detail}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {result && (
          <div className={`banner ${result.passed ? 'okbanner' : 'warnbanner'}`}>
            <strong>{result.passed ? 'Passed.' : 'Not yet.'}</strong>{' '}
            {t.kind === 'checklist' && !result.passed && `Tick at least ${t.passMark} of ${t.items.length}, honestly.`}
          </div>
        )}
        {submit.isError && <p className="error">{(submit.error as Error).message}</p>}
        <div className="actions">
          <button className="btn primary" disabled={submit.isPending} onClick={() => submit.mutate()}>
            {t.kind === 'checklist' ? 'Record' : 'Check answers'}
          </button>
        </div>
      </div>

      {t.hints.length > 0 && (
        <div className="hints">
          {t.hints.slice(0, hints).map((h, i) => (
            <div key={i} className="banner warnbanner">Hint {i + 1}: {h}</div>
          ))}
          {hints < t.hints.length && (
            <button className="btn" onClick={() => setHints(hints + 1)}>
              Show hint {hints + 1} of {t.hints.length}
            </button>
          )}
        </div>
      )}

      <div className="actions">
        <button className="btn" onClick={() => setShowSolution(!showSolution)}>
          {showSolution ? 'Hide solution' : 'Show solution'}
        </button>
      </div>
      {showSolution && solution.data && (
        <div className="card">
          <h3 className="cardtitle">Solution</h3>
          <ul className="solution">
            {t.kind === 'calc' &&
              t.parts.map((p) => (
                <li key={p.id}>{p.label}: <strong>{solution.data.answers[p.id]}</strong> {p.unit}</li>
              ))}
            {t.kind === 'classify' &&
              t.items.map((i) => (
                <li key={i.id}>{i.text}: <strong>{solution.data.answers[i.id]}</strong></li>
              ))}
          </ul>
          {solution.data.graph && <SolutionDiagram task={t} graph={solution.data.graph} />}
          <div className="prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(solution.data.explanation) }} />
        </div>
      )}
      {showSolution && solution.isError && <p className="error">{(solution.error as Error).message}</p>}
    </div>
  )
}

/** The reference diagram as text: the components used and the connections between them. */
function SolutionDiagram({ task, graph }: { task: TaskView; graph: Diagram }) {
  const label = (type: string) => task.components.find((c) => c.id === type)?.label ?? type
  const name = (id: string) => {
    const n = graph.nodes.find((m) => m.id === id)
    return n ? n.label || `${label(n.type)} (${n.id})` : id
  }
  return (
    <>
      <ul className="solution" aria-label="Reference components">
        {graph.nodes.map((n) => <li key={n.id}>{name(n.id)}</li>)}
      </ul>
      <ul className="solution" aria-label="Reference connections">
        {graph.edges.map((e, i) => <li key={i}>{name(e.from)} → {name(e.to)}</li>)}
      </ul>
    </>
  )
}

type FormProps = {
  task: TaskView
  answers: Answers
  onChange: (key: string, value: string) => void
  verdict: (id: string) => CheckResponse['items'][number] | undefined
}

function Mark({ v }: { v: CheckResponse['items'][number] | undefined }) {
  if (!v) return null
  return <span className={`mark ${v.passed ? 'pass' : 'fail'}`}>{v.passed ? '✓' : `✗ ${v.detail}`}</span>
}

function TaskForm({ task, answers, onChange, verdict }: FormProps) {
  if (task.kind === 'calc') {
    return (
      <div className="formrows">
        {task.parts.map((p) => (
          <label key={p.id} className="formrow">
            <span className="rowlabel">{p.label}</span>
            <input
              className="field"
              inputMode="decimal"
              aria-label={p.label}
              value={answers[p.id] ?? ''}
              onChange={(e) => onChange(p.id, e.target.value)}
            />
            <span className="muted small unit">{p.unit}</span>
            <Mark v={verdict(p.id)} />
          </label>
        ))}
      </div>
    )
  }
  if (task.kind === 'classify') {
    return (
      <div className="formrows">
        {task.items.map((i) => (
          <label key={i.id} className="formrow">
            <span className="rowlabel">{i.text}</span>
            <select className="field" aria-label={i.text} value={answers[i.id] ?? ''} onChange={(e) => onChange(i.id, e.target.value)}>
              <option value="">Choose…</option>
              {task.categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <Mark v={verdict(i.id)} />
          </label>
        ))}
      </div>
    )
  }
  return (
    <div className="formrows">
      {task.items.map((i) => (
        <label key={i.id} className="formrow">
          <input
            type="checkbox"
            aria-label={i.text}
            checked={answers[i.id] === 'true'}
            onChange={(e) => onChange(i.id, e.target.checked ? 'true' : 'false')}
          />
          <span className="rowlabel">{i.text}</span>
        </label>
      ))}
    </div>
  )
}
