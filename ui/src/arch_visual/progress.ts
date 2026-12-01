import {useCallback, useState} from 'react'

const KEY = 'arch-visual:seen'

/** Highest step seen per lesson, kept in this browser only (there is no service behind this project). */
export function useProgress(): [Record<string, number>, (lesson: string, step: number) => void] {
    const [seen, setSeen] = useState<Record<string, number>>(() => {
        try {
            return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, number>
        } catch {
            return {}
        }
    })
    const mark = useCallback((lesson: string, step: number) => {
        setSeen((cur) => {
            if ((cur[lesson] ?? 0) >= step) return cur
            const next = {...cur, [lesson]: step}
            try {
                localStorage.setItem(KEY, JSON.stringify(next))
            } catch {
                /* storage unavailable */
            }
            return next
        })
    }, [])
    return [seen, mark]
}
