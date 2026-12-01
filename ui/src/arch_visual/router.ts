import {useEffect, useState} from 'react'

/** `#/arch-visual/<lesson>/<step>`. Step is 1-based. A bare `#/arch-visual` opens the first lesson. */
export type Route = { lesson: string | null; step: number }

export function parseRoute(hash: string): Route {
    const [area, lesson, step] = hash.replace(/^#\/?/, '').split('/')
    if (area !== 'arch-visual') return {lesson: null, step: 1}
    const n = Number.parseInt(step ?? '', 10)
    return {lesson: lesson || null, step: Number.isFinite(n) && n > 0 ? n : 1}
}

export const hrefFor = (lesson: string, step = 1): string => `#/arch-visual/${lesson}/${step}`

export function useRoute(): Route {
    const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash))
    useEffect(() => {
        const onChange = () => setRoute(parseRoute(window.location.hash))
        window.addEventListener('hashchange', onChange)
        return () => window.removeEventListener('hashchange', onChange)
    }, [])
    return route
}
