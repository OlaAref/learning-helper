import type {Board, Chart, Diagram, Sequence, SortEvent, Step, Topology} from '../types'

/** Diagram builders: a step shows a story up to `show` events. Reuse the same story object across steps. */
export const topo = (story: Topology, show: number, caption: string): Diagram => ({
    kind: 'topology',
    story,
    show,
    caption
})
export const seq = (story: Sequence, show: number, caption: string): Diagram => ({
    kind: 'sequence',
    story,
    show,
    caption
})
export const sort = (story: Board, show: number, caption: string): Diagram => ({kind: 'sort', story, show, caption})
export const chart = (story: Chart, show: number, caption: string): Diagram => ({kind: 'chart', story, show, caption})
export const table = (head: string[], rows: string[][], note?: string): Diagram => ({kind: 'table', head, rows, note})

/**
 * Build one story from chapters of events. `ends[i]` is the event count at the end of chapter i,
 * which is what a step passes as `show`.
 */
export function chapters<E>(...segs: E[][]): { events: E[]; ends: number[] } {
    const ends: number[] = []
    let n = 0
    for (const seg of segs) {
        n += seg.length
        ends.push(n)
    }
    return {events: segs.flat(), ends}
}

/** A sorting-board event pair: deal a card into the slot, then drop it in a bin. */
export const card = (id: string, text: string, bin: string): SortEvent[] => [
    {do: 'deal', id, text},
    {do: 'drop', id, bin},
]

export const quiz = (question: string, options: { text: string; correct?: boolean; why: string }[]): Step => ({
    part: 'Check yourself',
    title: 'Check yourself',
    body: '<p>One question before you move on. The full quiz and practical tasks for this lecture are in Architecture Lab.</p>',
    diagram: {kind: 'quiz', question, options},
})
