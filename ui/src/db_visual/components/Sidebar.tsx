import {sections} from '../lessons'
import {hrefFor} from '../router'
import type {Lesson} from '../types'
import {BackIcon} from '../../shared/Icons'
import type {Theme} from '../../shared/theme'

type Props = { lesson: Lesson; step: number; seen: Record<string, number>; theme: Theme; onToggleTheme: () => void }

/** Consecutive steps that share a `part` become one sub-chapter link. */
export function partsOf(lesson: Lesson): { name: string; first: number; last: number }[] {
    const out: { name: string; first: number; last: number }[] = []
    lesson.steps.forEach((s, i) => {
        const cur = out[out.length - 1]
        if (cur && cur.name === s.part) cur.last = i + 1
        else out.push({name: s.part, first: i + 1, last: i + 1})
    })
    return out
}

export default function Sidebar({lesson, step, seen, theme, onToggleTheme}: Props) {
    return (
        <aside className="sidebar">
            <a className="brand" href={hrefFor(lesson.id)}>
                <span className="logo">DV</span>
                <span className="brandtext">
          <span className="brandname">DB Visual Lab</span>
          <span className="muted small">Animated database lessons</span>
        </span>
            </a>
            <nav className="tree" aria-label="Lessons">
                {sections.map((sec) => (
                    <div key={sec.title}>
                        <div className="label sectionlabel">{sec.title}</div>
                        {sec.entries.map((e) => {
                            if (!e.lesson) {
                                return (
                                    <div key={e.id} className="navrow soon">
                                        <span className="dot"/>
                                        <span className="ellipsis">{e.title}</span>
                                        <em>soon</em>
                                    </div>
                                )
                            }
                            const l = e.lesson
                            const active = l.id === lesson.id
                            const max = seen[l.id] ?? 0
                            return (
                                <div key={e.id}>
                                    <a className={`navrow ${active ? 'selected' : ''}`} href={hrefFor(l.id)}>
                                        <span className={`dot ${max >= l.steps.length ? 'ok' : ''}`}/>
                                        <span className="ellipsis">{e.title}</span>
                                        <span className="muted small">
                      {max}/{l.steps.length}
                    </span>
                                    </a>
                                    {active && (
                                        <ul className="parts">
                                            {partsOf(l).map((p) => (
                                                <li key={p.first}>
                                                    <a
                                                        href={hrefFor(l.id, p.first)}
                                                        className={`${step >= p.first && step <= p.last ? 'here' : ''} ${max >= p.last ? 'done' : ''}`}
                                                    >
                                                        <span className={`dot ${max >= p.last ? 'ok' : ''}`}/>
                                                        {p.name}
                                                    </a>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            )
                        })}
                    </div>
                ))}
            </nav>
            <div className="sidefoot">
                <button className="link" onClick={onToggleTheme}>
                    {theme === 'dk' ? 'Light theme' : 'Dark theme'}
                </button>
                <a className="link backlink" href="#/">
                    <BackIcon/>
                    All projects
                </a>
            </div>
        </aside>
    )
}
