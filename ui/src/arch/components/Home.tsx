import type { SectionView } from '../api'
import { hrefFor } from '../router'

export default function Home({ sections }: { sections: SectionView[] }) {
  return (
    <div className="page">
      <h1 className="pagetitle">Architecture lab</h1>
      <p className="muted lead">
        Practice for the course Software Architecture &amp; Design of Modern Large Scale Systems. Pick a lecture to open
        its quiz and practical tasks. Progress is stored locally in <code>data/architecture-lab/progress.yml</code>.
      </p>
      {sections.map((s) => {
        const quizTotal = s.lectures.reduce((n, l) => n + l.quizTotal, 0)
        const quizCorrect = s.lectures.reduce((n, l) => n + l.quizCorrect, 0)
        const tasks = s.lectures.flatMap((l) => l.tasks)
        return (
          <section key={s.id} className="card">
            <h2 className="cardtitle">{s.title}</h2>
            <div className="metaline">
              <span className="chip neutral">{s.lectures.length} lectures</span>
              {quizTotal > 0 && (
                <span className="chip ok">
                  Quiz {quizCorrect}/{quizTotal}
                </span>
              )}
              {tasks.length > 0 && (
                <span className="chip ok">
                  Tasks {tasks.filter((t) => t.done).length}/{tasks.length}
                </span>
              )}
            </div>
            <ul className="lecturelist">
              {s.lectures.map((l) => (
                <li key={l.id}>
                  <a href={hrefFor({ name: 'lecture', section: s.id, lecture: l.id })}>
                    {l.number}. {l.title}
                  </a>
                  <span className="muted small">
                    {l.quizTotal > 0 ? `quiz ${l.quizCorrect}/${l.quizTotal}` : ''}
                    {l.quizTotal > 0 && l.tasks.length > 0 ? ' · ' : ''}
                    {l.tasks.length > 0 ? `tasks ${l.tasks.filter((t) => t.done).length}/${l.tasks.length}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      {sections.length === 0 && <p className="muted">No content found in the content-architecture/ folder.</p>}
    </div>
  )
}
