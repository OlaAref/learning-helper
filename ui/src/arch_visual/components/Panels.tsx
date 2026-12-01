import {useState} from 'react'
import type {Diagram} from '../types'

type TableD = Extract<Diagram, { kind: 'table' }>
type QuizD = Extract<Diagram, { kind: 'quiz' }>

/** A static comparison table. Cells are plain text; a leading "✓"/"✗" colours the cell. */
export function TablePanel({d}: { d: TableD }) {
    const cls = (c: string) => (c.startsWith('✓') ? 'cell--good' : c.startsWith('✗') ? 'cell--bad' : '')
    return (
        <div className="matrix">
            <div className="matrix__scroll">
                <table>
                    <thead>
                    <tr>
                        {d.head.map((h) => (
                            <th key={h}>{h}</th>
                        ))}
                    </tr>
                    </thead>
                    <tbody>
                    {d.rows.map((r, i) => (
                        <tr key={i}>
                            {r.map((c, j) =>
                                j === 0 ? (
                                    <th key={j} scope="row">
                                        {c}
                                    </th>
                                ) : (
                                    <td key={j} className={cls(c)}>
                                        {c}
                                    </td>
                                ),
                            )}
                        </tr>
                    ))}
                    </tbody>
                </table>
            </div>
            {d.note && <p className="matrix__note">{d.note}</p>}
        </div>
    )
}

export function QuizPanel({d}: { d: QuizD }) {
    const [picked, setPicked] = useState<number | null>(null)
    const answer = picked === null ? null : d.options[picked]
    return (
        <div className="quiz">
            <p className="quiz__q">{d.question}</p>
            <div className="quiz__options">
                {d.options.map((o, i) => {
                    const state = picked === null ? '' : o.correct ? 'is-correct' : i === picked ? 'is-wrong' : 'is-dim'
                    return (
                        <button key={o.text} className={`quiz__opt ${state}`} disabled={picked !== null}
                                onClick={() => setPicked(i)}>
                            {o.text}
                        </button>
                    )
                })}
            </div>
            {answer && (
                <>
                    <p className={`quiz__why ${answer.correct ? 'is-correct' : 'is-wrong'}`}>{answer.why}</p>
                    {!answer.correct && (
                        <button className="quiz__retry" onClick={() => setPicked(null)}>
                            Try again
                        </button>
                    )}
                </>
            )}
        </div>
    )
}
