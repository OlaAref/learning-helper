import {useEffect, useRef, useState} from 'react'
import {Player} from '../../shared/visual/player'
import {Stage} from '../scene/stage'
import type {Scene} from '../types'

const ReplayIcon = () => (
    <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
        <path d="M4 12a8 8 0 1 0 2.3-5.6"/>
        <path d="M4 4v4.5h4.5"/>
    </svg>
)
const PauseIcon = () => (
    <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
        <path d="M9 6v12M15 6v12"/>
    </svg>
)
const PlayIcon = () => (
    <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
        <path d="M8 5.5v13l10-6.5z"/>
    </svg>
)

/**
 * Hosts the framework-free animated Stage. React owns the frame (bar, buttons, keys);
 * the Stage owns everything inside the canvas and log, and is rebuilt per step or replay.
 */
export default function SceneFigure({scene, from}: { scene: Scene; from: number }) {
    const canvas = useRef<HTMLDivElement>(null)
    const log = useRef<HTMLDivElement>(null)
    const player = useRef<Player | null>(null)
    const [paused, setPaused] = useState(false)
    const [run, setRun] = useState(0)

    useEffect(() => {
        if (!canvas.current || !log.current) return
        const p = new Player()
        p.onChange = () => setPaused(p.paused)
        player.current = p
        setPaused(false)
        void new Stage(canvas.current, log.current, scene, p).play(from, scene.show)
        return () => {
            p.onChange = undefined
            p.cancel()
        }
    }, [scene, from, run])

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.metaKey || e.ctrlKey || e.altKey) return
            if ((e.target as Element | null)?.closest?.('input,textarea,select,button')) return
            if (e.key === 'r' || e.key === 'R') setRun((n) => n + 1)
            if (e.key === ' ') {
                e.preventDefault()
                player.current?.togglePause()
            }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [])

    return (
        <>
            <div className="figure__bar">
                {scene.ops.length ? (
                    <>
                        <span className="figure__label">Isolation level</span>
                        <code className="level">{scene.level}</code>
                    </>
                ) : (
                    <span className="figure__label">Two sessions · one table</span>
                )}
                <span className="figure__tools">
          <button className="tool-btn tool-btn--icon" title="Replay (R)" aria-label="Replay"
                  onClick={() => setRun((n) => n + 1)}>
            <ReplayIcon/>
          </button>
          <button
              className={`tool-btn tool-btn--icon ${paused ? 'is-on' : ''}`}
              title="Pause (Space)"
              aria-label={paused ? 'Play' : 'Pause'}
              onClick={() => player.current?.togglePause()}
          >
            {paused ? <PlayIcon/> : <PauseIcon/>}
          </button>
        </span>
            </div>
            <div className="figure__canvas" ref={canvas}/>
            <div className="log" ref={log}/>
            <div className="figure__keys">
                <kbd>←</kbd>
                <kbd>→</kbd> step <kbd>R</kbd> replay <kbd>Space</kbd> pause
            </div>
        </>
    )
}
