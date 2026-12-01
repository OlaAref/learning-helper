import type {
    AnimatedDiagram,
    Board,
    Chart,
    ChartEvent,
    Lesson,
    SeqEvent,
    Sequence,
    SortEvent,
    TLink,
    TNode,
    Tone,
    TopoEvent,
    Topology,
} from './types'

// ── Topology ───────────────────────────────────────────────────────────
export interface HudChip {
    key: string
    label: string
    value: string
    tone?: Tone
}

export interface TopoState {
    nodes: TNode[]
    links: TLink[]
    hud: HudChip[]
    notes: Record<string, { text: string; tone?: Tone }>
}

export const topoInit = (t: Topology): TopoState => ({
    nodes: t.nodes.map((n) => ({status: 'up', ...n})),
    links: t.links.map((l) => ({...l})),
    hud: [],
    notes: {},
})

const sameLink = (l: TLink, from: string, to: string) => (l.from === from && l.to === to) || (l.from === to && l.to === from)

export function topoApply(prev: TopoState, e: TopoEvent): TopoState {
    const s: TopoState = {
        nodes: prev.nodes.map((n) => ({...n})),
        links: prev.links.map((l) => ({...l})),
        hud: prev.hud.map((h) => ({...h})),
        notes: {...prev.notes},
    }
    switch (e.do) {
        case 'add':
            s.nodes.push({status: 'up', ...e.node})
            for (const l of e.links ?? []) s.links.push({...l})
            break
        case 'remove':
            s.nodes = s.nodes.filter((n) => n.id !== e.id)
            s.links = s.links.filter((l) => l.from !== e.id && l.to !== e.id)
            delete s.notes[e.id]
            break
        case 'link':
            if (!s.links.some((l) => sameLink(l, e.link.from, e.link.to))) s.links.push({...e.link})
            break
        case 'unlink':
            s.links = s.links.filter((l) => !sameLink(l, e.from, e.to))
            break
        case 'set': {
            const n = s.nodes.find((x) => x.id === e.id)
            if (n) Object.assign(n, e.patch)
            break
        }
        case 'hud': {
            const chip = {key: e.key, label: e.label, value: e.value, tone: e.tone}
            const i = s.hud.findIndex((h) => h.key === e.key)
            if (i >= 0) s.hud[i] = chip
            else s.hud.push(chip)
            break
        }
        case 'note':
            s.notes[e.id] = {text: e.text, tone: e.tone}
            break
        case 'unnote':
            delete s.notes[e.id]
            break
        case 'request':
        case 'beat':
            break // pure motion: nothing persists
    }
    return s
}

export const topoAt = (t: Topology, k: number) => t.events.slice(0, k).reduce(topoApply, topoInit(t))

// ── Sequence ───────────────────────────────────────────────────────────
export type SeqRow =
    | { type: 'msg'; from: string; to: string; label: string; reply: boolean; tone?: Tone; api?: string; ms?: number }
    | { type: 'self'; on: string; label: string; tone?: Tone; ms?: number }
    | { type: 'note'; text: string; tone?: Tone }

export interface SeqState {
    rows: SeqRow[]
    clock: number
    apis: boolean
}

export const seqInit = (): SeqState => ({rows: [], clock: 0, apis: false})

export function seqApply(prev: SeqState, e: SeqEvent): SeqState {
    const s: SeqState = {rows: [...prev.rows], clock: prev.clock, apis: prev.apis}
    switch (e.do) {
        case 'msg':
            s.rows.push({
                type: 'msg',
                from: e.from,
                to: e.to,
                label: e.label,
                reply: !!e.reply,
                tone: e.tone,
                api: e.api,
                ms: e.ms
            })
            s.clock += e.ms ?? 0
            break
        case 'self':
            s.rows.push({type: 'self', on: e.on, label: e.label, tone: e.tone, ms: e.ms})
            s.clock += e.ms ?? 0
            break
        case 'note':
            s.rows.push({type: 'note', text: e.text, tone: e.tone})
            break
        case 'apis':
            s.apis = true
            break
    }
    return s
}

export const seqAt = (q: Sequence, k: number) => q.events.slice(0, k).reduce(seqApply, seqInit())

// ── Sorting board ──────────────────────────────────────────────────────
export interface CardState {
    id: string
    text: string
    bin?: string
    tone?: Tone
}

export interface SortState {
    cards: CardState[]
}

export function sortApply(prev: SortState, e: SortEvent): SortState {
    const cards = prev.cards.map((c) => ({...c}))
    const c = cards.find((x) => x.id === ('id' in e ? e.id : ''))
    switch (e.do) {
        case 'deal':
            if (!c) cards.push({id: e.id, text: e.text})
            break
        case 'drop':
            if (c) c.bin = e.bin
            break
        case 'rewrite':
            if (c) {
                c.text = e.text
                if (e.tone) c.tone = e.tone
            }
            break
        case 'flag':
            if (c) c.tone = e.tone
            break
    }
    return {cards}
}

export const sortAt = (b: Board, k: number) => b.events.slice(0, k).reduce(sortApply, {cards: []} as SortState)

/** The card waiting in the incoming slot: the last dealt card that has no bin yet. */
export const incoming = (s: SortState): CardState | undefined => [...s.cards].reverse().find((c) => !c.bin)

// ── Charts ─────────────────────────────────────────────────────────────
export interface ChartState {
    shown: string[]
    say?: string
    tone?: Tone
}

export function chartApply(prev: ChartState, e: ChartEvent): ChartState {
    return {
        shown: [...prev.shown, ...e.ids.filter((id) => !prev.shown.includes(id))],
        say: e.say ?? prev.say,
        tone: e.say !== undefined ? e.tone : prev.tone,
    }
}

export const chartAt = (c: Chart, k: number) => c.events.slice(0, k).reduce(chartApply, {shown: []} as ChartState)

// ── Steps ──────────────────────────────────────────────────────────────
/**
 * Where a step's animation starts: where the previous step of the same story left off, or the story's start.
 * Every step plays its own part of the story, whichever way the learner arrives.
 */
export function playFrom(lesson: Lesson, stepIndex: number): number {
    const cur = lesson.steps[stepIndex]?.diagram
    const prev = lesson.steps[stepIndex - 1]?.diagram
    if (!cur || !('story' in cur)) return 0
    if (prev && 'story' in prev && prev.story === cur.story && prev.show <= cur.show) return prev.show
    return 0
}

export const isAnimated = (d: { kind: string }): d is AnimatedDiagram =>
    d.kind === 'topology' || d.kind === 'sequence' || d.kind === 'sort' || d.kind === 'chart'
