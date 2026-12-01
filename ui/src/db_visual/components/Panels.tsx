import {useState} from 'react'
import type {Quiz} from '../types'

type Cell = 'yes' | 'no'
const MATRIX: { level: string; cells: [Cell, Cell, Cell] }[] = [
    {level: 'READ UNCOMMITTED', cells: ['yes', 'yes', 'yes']},
    {level: 'READ COMMITTED', cells: ['no', 'yes', 'yes']},
    {level: 'REPEATABLE READ', cells: ['no', 'no', 'yes']},
    {level: 'SERIALIZABLE', cells: ['no', 'no', 'no']},
]

export function Matrix() {
    return (
        <div className="matrix">
            <div className="matrix__scroll">
                <table>
                    <thead>
                    <tr>
                        <th>Isolation level</th>
                        <th>Dirty read</th>
                        <th>Non-repeatable read</th>
                        <th>Phantom read</th>
                    </tr>
                    </thead>
                    <tbody>
                    {MATRIX.map((r) => (
                        <tr key={r.level}>
                            <th scope="row">
                                <code>{r.level}</code>
                            </th>
                            {r.cells.map((c, i) =>
                                c === 'yes' ? (
                                    <td key={i} className="cell cell--yes">
                                        <span aria-hidden="true">●</span> possible
                                    </td>
                                ) : (
                                    <td key={i} className="cell cell--no">
                                        <span aria-hidden="true">○</span> prevented
                                    </td>
                                ),
                            )}
                        </tr>
                    ))}
                    </tbody>
                </table>
            </div>
            <p className="matrix__note">
                The standard doesn’t define <strong>lost update</strong>. Whether it’s prevented depends on the engine
                and on how
                you write the update.
            </p>
        </div>
    )
}

export function QuizPanel({quiz}: { quiz: Quiz }) {
    const [picked, setPicked] = useState<number | null>(null)
    const answer = picked === null ? null : quiz.options[picked]
    return (
        <div className="quiz">
            <p className="quiz__q">{quiz.question}</p>
            <div className="quiz__options">
                {quiz.options.map((o, i) => {
                    const state = picked === null ? '' : o.correct ? 'is-correct' : i === picked ? 'is-wrong' : 'is-dim'
                    return (
                        <button key={o.text} className={`quiz__opt ${state}`} disabled={picked !== null}
                                onClick={() => setPicked(i)}>
                            <code>{o.text}</code>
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
