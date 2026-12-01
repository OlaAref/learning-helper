import {describe, expect, it} from 'vitest'
import {lessons, sections} from './lessons'
import {chartAt, incoming, isAnimated, playFrom, seqAt, sortAt, topoApply, topoAt, topoInit,} from './model'
import {
    atLeastOneSlow,
    downtime,
    dur,
    fromMtbf,
    mean,
    MIN_PER_MONTH,
    MIN_PER_YEAR,
    parallel,
    pct,
    percentile,
    SAMPLES,
    series,
} from './numbers'
import {hrefFor, parseRoute} from './router'
import type {AnimatedDiagram, Diagram, TNode} from './types'

const animated = lessons.flatMap((l) =>
    l.steps.flatMap((s, i) => (isAnimated(s.diagram) ? [{l, i, s, d: s.diagram as AnimatedDiagram}] : [])),
)

describe('course structure', () => {
    it('covers lectures 3–6 and 8–13, in order, with unique ids', () => {
        expect(lessons.map((l) => l.number)).toEqual([3, 4, 5, 6, 8, 9, 10, 11, 12, 13])
        expect(new Set(lessons.map((l) => l.id)).size).toBe(lessons.length)
        expect(sections.map((s) => s.id)).toEqual(['s02-requirements-and-drivers', 's03-most-important-quality-attributes'])
        for (const s of sections) for (const l of s.lessons) expect(l.section).toBe(s.id)
    })

    it('ends every lesson with a quiz that has exactly one right answer', () => {
        for (const l of lessons) {
            const last = l.steps[l.steps.length - 1].diagram as Extract<Diagram, { kind: 'quiz' }>
            expect(last.kind, l.id).toBe('quiz')
            expect(last.options.filter((o) => o.correct).length, l.id).toBe(1)
        }
    })

    it('never goes backwards inside one story', () => {
        for (const l of lessons) {
            l.steps.forEach((s, i) => {
                const prev = l.steps[i - 1]?.diagram
                if (isAnimated(s.diagram) && prev && isAnimated(prev) && prev.story === s.diagram.story) {
                    expect(s.diagram.show, `${l.id} step ${i + 1}`).toBeGreaterThan(prev.show)
                }
            })
        }
    })
})

describe('every animated step is consistent', () => {
    for (const {l, i, d} of animated) {
        it(`${l.id} step ${i + 1} (${d.kind})`, () => {
            expect(d.show).toBeLessThanOrEqual(d.story.events.length)
            expect(d.caption.length).toBeGreaterThan(0)
            if (d.kind === 'topology') {
                // every event refers to nodes that exist at that moment
                let s = topoInit(d.story)
                for (const e of d.story.events) {
                    const ids = new Set(s.nodes.map((n) => n.id))
                    const refs: string[] =
                        e.do === 'request' ? [...e.path, ...(e.fanout ?? [])] : e.do === 'beat' ? [e.from, e.to] : e.do === 'link' ? [e.link.from, e.link.to] : e.do === 'add' ? [] : 'id' in e ? [e.id] : 'from' in e ? [e.from, e.to] : []
                    if (e.do === 'add') {
                        expect(ids.has(e.node.id), `duplicate ${e.node.id}`).toBe(false)
                        for (const lk of e.links ?? []) expect([...ids, e.node.id]).toEqual(expect.arrayContaining([lk.from, lk.to]))
                    }
                    for (const r of refs) expect(ids.has(r), `${e.do} → unknown node ${r}`).toBe(true)
                    s = topoApply(s, e)
                }
                // every node stays on the 860×430 stage with room for its label, and its note if it gets one
                const noted = new Set(d.story.events.flatMap((e) => (e.do === 'note' ? [e.id] : [])))
                for (let k = 0; k <= d.story.events.length; k++) {
                    for (const n of topoAt(d.story, k).nodes) {
                        expect(n.x, n.id).toBeGreaterThanOrEqual(60)
                        expect(n.x, n.id).toBeLessThanOrEqual(800)
                        expect(n.y + 44 + 13, `${n.id} label fits`).toBeLessThanOrEqual(430)
                        if (noted.has(n.id)) expect(n.y + 72 + 13, `${n.id} note fits`).toBeLessThanOrEqual(430)
                    }
                }
            }
            if (d.kind === 'sequence') {
                const ids = new Set(d.story.lifelines.map((x) => x.id))
                for (const e of d.story.events) {
                    if (e.do === 'msg') {
                        expect(ids.has(e.from) && ids.has(e.to), e.label).toBe(true)
                        expect(e.label.length, e.label).toBeLessThanOrEqual(40)
                    }
                    if (e.do === 'self') expect(ids.has(e.on)).toBe(true)
                }
            }
            if (d.kind === 'sort') {
                const bins = new Set(d.story.bins.map((b) => b.id))
                const final = sortAt(d.story, d.story.events.length)
                for (const c of final.cards) {
                    if (c.bin) expect(bins.has(c.bin), c.bin).toBe(true)
                    expect(c.text.length, c.text).toBeLessThanOrEqual(d.story.bins.length >= 3 ? 66 : 100)
                }
                // never more cards in a bin than fit under its header
                for (const b of d.story.bins) {
                    const n = final.cards.filter((c) => c.bin === b.id).length
                    expect(n, b.id).toBeLessThanOrEqual(b.hint ? 4 : 5)
                }
                // a card is never dealt on top of another waiting card
                for (let k = 0; k < d.story.events.length; k++) {
                    if (d.story.events[k].do === 'deal') expect(incoming(sortAt(d.story, k)), `deal at ${k}`).toBeUndefined()
                }
            }
            if (d.kind === 'chart') {
                const spec = d.story.spec
                const ids = new Set<string>(
                    spec.type === 'bars' || spec.type === 'lines'
                        ? [...spec.series.map((x) => x.id), ...(spec.markers ?? []).map((m) => m.id)]
                        : spec.type === 'strip'
                            ? spec.segments.map((g) => g.id)
                            : [...spec.budgets.map((b) => b.id), ...spec.burns.map((b) => b.id)],
                )
                for (const e of d.story.events) for (const id of e.ids) expect(ids.has(id), id).toBe(true)
                expect(chartAt(d.story, d.show).shown.length).toBeGreaterThan(0)
            }
        })
    }
})

describe('figures shown in the lessons (✅ rows in the course notes)', () => {
    it('formats percentages', () => {
        expect(pct(0.9)).toBe('90%')
        expect(pct(1)).toBe('100%')
        expect(pct(0.999)).toBe('99.9%')
        expect(pct(0.55, 0)).toBe('55%')
    })
    it('percentiles of the 20 samples', () => {
        expect(percentile(SAMPLES, 50)).toBe(20)
        expect(percentile(SAMPLES, 90)).toBe(52)
        expect(percentile(SAMPLES, 99)).toBe(400)
        expect(mean(SAMPLES)).toBeCloseTo(45.4, 5)
    })
    it('tail latency amplification', () => {
        expect(pct(atLeastOneSlow(0.01, 10), 2)).toBe('9.56%')
    })
    it('availability tables', () => {
        expect(downtime(0.999, MIN_PER_YEAR)).toBeCloseTo(525.6, 6)
        expect(dur(downtime(0.999, 1440))).toBe('86.4 s')
        expect(dur(downtime(0.999, MIN_PER_YEAR))).toBe('8.76 h')
        expect(dur(downtime(0.9, MIN_PER_YEAR))).toBe('36.5 days')
        expect(downtime(0.999, MIN_PER_MONTH)).toBeCloseTo(43.2, 6)
        expect(pct((MIN_PER_YEAR - 52 * 30) / MIN_PER_YEAR)).toBe('99.7032%')
    })
    it('MTBF and MTTR', () => {
        expect(pct(fromMtbf(720, 2), 3)).toBe('99.723%')
        expect(pct(fromMtbf(720, 0.1), 3)).toBe('99.986%')
        expect(pct(fromMtbf(720, 0.072), 3)).toBe('99.99%')
        expect(pct(fromMtbf(30 * 24 * 3600, 40))).toBe('99.9985%')
    })
    it('chains and redundancy', () => {
        expect(pct(series(0.999, 0.999, 0.999))).toBe('99.7003%')
        expect(pct(parallel(0.999, 0.999))).toBe('99.9999%')
        expect(pct(series(0.9999, parallel(0.999, 0.999), 0.9995))).toBe('99.9399%')
    })
    it('SLA credit example', () => {
        expect(pct((MIN_PER_MONTH - 90) / MIN_PER_MONTH)).toBe('99.7917%')
    })
})

describe('models', () => {
    it('topology events are pure and update hud chips in place', () => {
        const n: TNode = {id: 'a', kind: 'server', label: 'A', x: 100, y: 100}
        const s0 = topoInit({id: 't', nodes: [n], links: [], events: []})
        const s1 = topoApply(s0, {do: 'set', id: 'a', patch: {status: 'down'}})
        expect(s0.nodes[0].status).toBe('up')
        expect(s1.nodes[0].status).toBe('down')
        const s2 = topoApply(topoApply(s1, {do: 'hud', key: 'k', label: 'L', value: '1'}), {
            do: 'hud',
            key: 'k',
            label: 'L',
            value: '2'
        })
        expect(s2.hud).toEqual([{key: 'k', label: 'L', value: '2', tone: undefined}])
        const s3 = topoApply(s2, {do: 'remove', id: 'a'})
        expect(s3.nodes).toHaveLength(0)
    })

    it('sequence clocks add up the round trips', () => {
        const l05 = lessons.find((l) => l.number === 5)!
        const d = l05.steps.find((s) => s.diagram.kind === 'sequence')!.diagram as Extract<AnimatedDiagram, {
            kind: 'sequence'
        }>
        expect(seqAt(d.story, d.story.events.length).clock).toBe(720)
    })

    it('playFrom continues a story and restarts a new one', () => {
        const l = lessons.find((x) => x.number === 11)!
        const idx = (title: string) => l.steps.findIndex((s) => s.title.startsWith(title))
        expect(playFrom(l, idx('A single point of failure'))).toBe(0)
        expect(playFrom(l, idx('Tactic 1'))).toBe(1)
        expect(playFrom(l, idx('Tactic 2'))).toBe(0)
    })
})

describe('router', () => {
    it('parses #/arch-visual/<lesson>/<step>', () => {
        expect(parseRoute('#/arch-visual/l08-performance/3')).toEqual({lesson: 'l08-performance', step: 3})
        expect(hrefFor('l08-performance', 3)).toBe('#/arch-visual/l08-performance/3')
        expect(parseRoute('#/arch-visual')).toEqual({lesson: null, step: 1})
        expect(parseRoute('#/db-visual/isolation/2')).toEqual({lesson: null, step: 1})
    })
})
