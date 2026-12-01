import {useEffect} from 'react'
import type {Theme} from '../shared/theme'
import {findLesson, lessons} from './lessons'
import {useProgress} from './progress'
import {hrefFor, useRoute} from './router'
import {playFrom} from './scene/state'
import Sidebar from './components/Sidebar'
import SceneFigure from './components/SceneFigure'
import {Matrix, QuizPanel} from './components/Panels'
import './db_visual.css'

/** Animated, step-through lessons. Runs entirely in the browser: no service, no API calls. */
export default function DbVisualApp({theme, onToggleTheme}: { theme: Theme; onToggleTheme: () => void }) {
    const route = useRoute()
    const [seen, markSeen] = useProgress()

    const found = route.lesson ? findLesson(route.lesson) : undefined
    const lesson = found ?? lessons[0]
    const n = found ? Math.min(Math.max(1, route.step), lesson.steps.length) : 1
    const canonical = hrefFor(lesson.id, n)
    const valid = window.location.hash === canonical

    useEffect(() => {
        // only fix up this lab's own URLs: on the way out to another area the hash is no longer ours
        if (!valid && /^#\/db-visual(\/|$)/.test(window.location.hash)) window.location.replace(canonical)
    }, [valid, canonical])

    useEffect(() => {
        if (valid) markSeen(lesson.id, n)
    }, [valid, lesson.id, n, markSeen])

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.metaKey || e.ctrlKey || e.altKey) return
            if ((e.target as Element | null)?.closest?.('input,textarea,select')) return
            if (e.key === 'ArrowRight' && n < lesson.steps.length) window.location.hash = hrefFor(lesson.id, n + 1)
            if (e.key === 'ArrowLeft' && n > 1) window.location.hash = hrefFor(lesson.id, n - 1)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [lesson, n])

    const step = lesson.steps[n - 1]
    const d = step.diagram
    const total = lesson.steps.length
    const max = seen[lesson.id] ?? 0

    return (
        <div className={`app ${theme} f-db-visual`}>
            <Sidebar lesson={lesson} step={n} seen={seen} theme={theme} onToggleTheme={onToggleTheme}/>
            <main className="main">
                <div className="vpage">
                    <div className="stage__head">
                        <div>
                            <div className="kicker">
                                {lesson.kicker} · {step.part}
                            </div>
                            <h1 className="pagetitle">{lesson.title}</h1>
                        </div>
                        <div className="stage__count">
                            Step <strong>{n}</strong> of {total}
                        </div>
                    </div>

                    <div className="stage__grid">
                        <article className="narrative" aria-live="polite">
                            <h2>{step.title}</h2>
                            {/* lesson bodies are trusted HTML authored in lessons/*.ts */}
                            <div dangerouslySetInnerHTML={{__html: step.body}}/>
                            {step.callout && (
                                <div className={`callout callout--${step.callout.tone}`}
                                     dangerouslySetInnerHTML={{__html: step.callout.html}}/>
                            )}
                        </article>
                        <figure className={`figure figure--${d.kind}`}>
                            {d.kind === 'scene' && <SceneFigure scene={d} from={playFrom(lesson, n - 1)}/>}
                            {d.kind === 'matrix' && <Matrix/>}
                            {d.kind === 'quiz' && <QuizPanel key={`${lesson.id}/${n}`} quiz={d}/>}
                        </figure>
                    </div>

                    <nav className="stepper" aria-label="Steps">
                        <a className={`tool-btn stepper__btn ${n === 1 ? 'is-disabled' : ''}`}
                           href={hrefFor(lesson.id, Math.max(1, n - 1))} aria-disabled={n === 1}>
                            ‹ Back
                        </a>
                        <div className="stepper__dots">
                            {lesson.steps.map((s, i) => (
                                <a
                                    key={i}
                                    href={hrefFor(lesson.id, i + 1)}
                                    className={`sdot ${i + 1 === n ? 'is-current' : ''} ${i + 1 <= max ? 'is-seen' : ''}`}
                                    title={`${i + 1}. ${s.title}`}
                                    aria-label={`Step ${i + 1}`}
                                />
                            ))}
                        </div>
                        <a
                            className={`tool-btn stepper__btn stepper__btn--next ${n === total ? 'is-disabled' : ''}`}
                            href={hrefFor(lesson.id, Math.min(total, n + 1))}
                            aria-disabled={n === total}
                        >
                            Next ›
                        </a>
                    </nav>
                </div>
            </main>
        </div>
    )
}
