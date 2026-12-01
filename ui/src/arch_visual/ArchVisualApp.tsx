import {useEffect} from 'react'
import type {Theme} from '../shared/theme'
import {ArrowIcon} from '../shared/Icons'
import {findLesson, lessons, sectionOf} from './lessons'
import {isAnimated, playFrom} from './model'
import {useProgress} from './progress'
import {hrefFor, useRoute} from './router'
import Sidebar from './components/Sidebar'
import StageFigure from './components/StageFigure'
import {QuizPanel, TablePanel} from './components/Panels'
import './arch_visual.css'

/** Animated, step-through lessons for the architecture course. Runs entirely in the browser: no service, no API calls. */
export default function ArchVisualApp({theme, onToggleTheme}: { theme: Theme; onToggleTheme: () => void }) {
    const route = useRoute()
    const [seen, markSeen] = useProgress()

    const found = route.lesson ? findLesson(route.lesson) : undefined
    const lesson = found ?? lessons[0]
    const n = found ? Math.min(Math.max(1, route.step), lesson.steps.length) : 1
    const canonical = hrefFor(lesson.id, n)
    const valid = window.location.hash === canonical

    useEffect(() => {
        // only fix up this lab's own URLs: on the way out to another area the hash is no longer ours
        if (!valid && /^#\/arch-visual(\/|$)/.test(window.location.hash)) window.location.replace(canonical)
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
    const sec = sectionOf(lesson)
    const i = lessons.indexOf(lesson)
    const nextLesson = lessons[i + 1]

    return (
        <div className={`app ${theme} f-arch-visual`}>
            <Sidebar lesson={lesson} step={n} seen={seen} theme={theme} onToggleTheme={onToggleTheme}/>
            <main className="main">
                <div className="vpage">
                    <div className="stage__head">
                        <div>
                            <div className="kicker">
                                {sec.short} · Lecture {lesson.number} · {step.part}
                            </div>
                            <h1 className="pagetitle">{lesson.title}</h1>
                        </div>
                        <div className="stage__side">
                            <a className="practice" href={`#/arch/lecture/${lesson.section}/${lesson.id}`}>
                                Practise in Architecture Lab <ArrowIcon/>
                            </a>
                            <div className="stage__count">
                                Step <strong>{n}</strong> of {total}
                            </div>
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
                            {isAnimated(d) && <StageFigure diagram={d} from={playFrom(lesson, n - 1)}/>}
                            {d.kind === 'table' && <TablePanel d={d}/>}
                            {d.kind === 'quiz' && <QuizPanel key={`${lesson.id}/${n}`} d={d}/>}
                        </figure>
                    </div>

                    <nav className="stepper" aria-label="Steps">
                        <a className={`tool-btn stepper__btn ${n === 1 ? 'is-disabled' : ''}`}
                           href={hrefFor(lesson.id, Math.max(1, n - 1))} aria-disabled={n === 1}>
                            ‹ Back
                        </a>
                        <div className="stepper__dots">
                            {lesson.steps.map((s, j) => (
                                <a
                                    key={j}
                                    href={hrefFor(lesson.id, j + 1)}
                                    className={`sdot ${j + 1 === n ? 'is-current' : ''} ${j + 1 <= max ? 'is-seen' : ''}`}
                                    title={`${j + 1}. ${s.title}`}
                                    aria-label={`Step ${j + 1}`}
                                />
                            ))}
                        </div>
                        {n < total ? (
                            <a className="tool-btn stepper__btn stepper__btn--next" href={hrefFor(lesson.id, n + 1)}>
                                Next ›
                            </a>
                        ) : nextLesson ? (
                            <a className="tool-btn stepper__btn stepper__btn--next" href={hrefFor(nextLesson.id)}>
                                Next lecture ›
                            </a>
                        ) : (
                            <span className="tool-btn stepper__btn stepper__btn--next is-disabled">Next ›</span>
                        )}
                    </nav>
                </div>
            </main>
        </div>
    )
}
