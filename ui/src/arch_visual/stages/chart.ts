import {ease, type Player} from '../../shared/visual/player'
import {chartApply, chartAt, type ChartState} from '../model'
import type {Chart, ChartSpec, Marker, Series} from '../types'
import {defs, esc, H, pop, toneCls, W} from './common'

const PLOT = {x0: 78, x1: W - 40, y0: 78, y1: H - 58}
/** Line charts keep room on the right for series names. */
const LINE_RIGHT = W - 140

/** A "nice" upper bound and tick step for a linear axis. */
export function niceMax(v: number): { max: number; step: number } {
    const exp = Math.pow(10, Math.floor(Math.log10(v || 1)))
    for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) {
        if (m * exp >= v) {
            const max = m * exp
            const step = [1, 2, 5, 10].map((d) => (d * exp) / 10).find((s) => max / s <= 6) ?? max / 5
            return {max, step}
        }
    }
    return {max: v, step: v / 5}
}

const fmt = (v: number) => (Math.abs(v) >= 1000 ? v.toLocaleString('en-US') : String(+v.toFixed(2)))
const seriesCls = (s: Series, i: number) => ` ser-${s.tone ?? ['c1', 'c2', 'c3'][i % 3]}`

export class ChartStage {
    private svg: SVGSVGElement
    private story: Chart
    private p: Player

    constructor(host: HTMLElement, story: Chart, p: Player) {
        this.story = story
        this.p = p
        host.innerHTML = `<svg class="av-stage chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Chart">
      ${defs()}<g id="axes"></g><g id="plot"></g><g id="marks"></g><g id="say"></g></svg>`
        this.svg = host.querySelector('svg')!
        this.$('#axes')!.innerHTML = this.axes(story.spec)
    }

    private $(sel: string) {
        return this.svg.querySelector(sel)
    }

    // ── scales ───────────────────────────────────────────────────────────
    private yScale(spec: Extract<ChartSpec, { type: 'bars' | 'lines' }>) {
        const all = spec.series.flatMap((s) => s.values)
        if (spec.type === 'bars' && spec.log) {
            const lo = Math.pow(10, Math.floor(Math.log10(Math.min(...all.filter((v) => v > 0)))))
            const hi = Math.pow(10, Math.ceil(Math.log10(Math.max(...all))))
            const f = (v: number) => PLOT.y1 - ((Math.log10(Math.max(v, lo)) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo))) * (PLOT.y1 - PLOT.y0)
            const ticks: number[] = []
            for (let t = lo; t <= hi * 1.0001; t *= 10) ticks.push(t)
            return {f, ticks}
        }
        const {
            max,
            step
        } = niceMax(spec.type === 'bars' && spec.max ? spec.max : Math.max(...all, ...(spec.markers ?? []).filter((m) => m.axis === 'y').map((m) => m.at)))
        const f = (v: number) => PLOT.y1 - (Math.min(v, max) / max) * (PLOT.y1 - PLOT.y0)
        const ticks: number[] = []
        for (let t = 0; t <= max + 1e-9; t += step) ticks.push(t)
        return {f, ticks, max}
    }

    private xBand(n: number) {
        const bw = (PLOT.x1 - PLOT.x0) / n
        return {bw, cx: (i: number) => PLOT.x0 + bw * (i + 0.5)}
    }

    private xLin(spec: Extract<ChartSpec, { type: 'lines' }>) {
        const lo = Math.min(...spec.x)
        const hi = Math.max(...spec.x)
        return (v: number) => PLOT.x0 + 20 + ((v - lo) / (hi - lo || 1)) * (LINE_RIGHT - PLOT.x0 - 20)
    }

    private axes(spec: ChartSpec): string {
        if (spec.type === 'strip' || spec.type === 'budget') return ''
        const y = this.yScale(spec)
        const grid = y.ticks
            .map(
                (t) => `<line x1="${PLOT.x0}" x2="${PLOT.x1}" y1="${y.f(t)}" y2="${y.f(t)}" class="grid"/>
        <text x="${PLOT.x0 - 10}" y="${y.f(t) + 4}" text-anchor="end" class="tick">${fmt(t)}</text>`,
            )
            .join('')
        let xs = ''
        if (spec.type === 'bars') {
            const {cx} = this.xBand(spec.categories.length)
            const every = spec.categories.length > 12 ? 2 : 1
            xs = spec.categories
                .map((c, i) => (i % every === 0 ? `<text x="${cx(i)}" y="${PLOT.y1 + 20}" text-anchor="middle" class="tick">${esc(c)}</text>` : ''))
                .join('')
        } else {
            const fx = this.xLin(spec)
            xs =
                spec.x.map((v) => `<text x="${fx(v)}" y="${PLOT.y1 + 20}" text-anchor="middle" class="tick">${fmt(v)}</text>`).join('') +
                `<text x="${(PLOT.x0 + PLOT.x1) / 2}" y="${PLOT.y1 + 42}" text-anchor="middle" class="axis-label">${esc(spec.xLabel)}</text>`
        }
        return `${grid}<line x1="${PLOT.x0}" x2="${PLOT.x1}" y1="${PLOT.y1}" y2="${PLOT.y1}" class="axis"/>${xs}
      <text transform="translate(22 ${(PLOT.y0 + PLOT.y1) / 2}) rotate(-90)" text-anchor="middle" class="axis-label">${esc(spec.yLabel)}</text>`
    }

    // ── render (state → picture) ─────────────────────────────────────────
    render(s: ChartState): void {
        const spec = this.story.spec
        const on = (id: string) => s.shown.includes(id)
        let plot = ''
        let marks = ''
        if (spec.type === 'bars') {
            const y = this.yScale(spec)
            const {bw, cx} = this.xBand(spec.categories.length)
            const n = spec.series.length
            const w = Math.min(46, (bw * 0.72) / n)
            spec.series.forEach((ser, si) => {
                if (!on(ser.id)) return
                ser.values.forEach((v, i) => {
                    const x = cx(i) - (n * w) / 2 + si * w
                    const top = y.f(v)
                    const clipped = 'max' in y && y.max !== undefined && v > y.max
                    plot += `<g class="bar${seriesCls(ser, si)}" data-series="${ser.id}" data-i="${i}">
            <rect x="${x + 1}" y="${top}" width="${w - 2}" height="${PLOT.y1 - top}" rx="3"/>
            ${clipped ? `<path d="M${x - 1} ${top + 14} l${w + 2} -8 M${x - 1} ${top + 20} l${w + 2} -8" class="break"/>` : ''}
            ${ser.labels?.[i] ? `<text x="${x + w / 2}" y="${top - 7}" text-anchor="middle" class="vlabel">${esc(ser.labels[i])}</text>` : ''}
          </g>`
                })
            })
            marks = (spec.markers ?? []).filter((m) => on(m.id)).map((m) => this.marker(m, (i) => cx(i), y.f)).join('')
        } else if (spec.type === 'lines') {
            const y = this.yScale(spec)
            const fx = this.xLin(spec)
            spec.series.forEach((ser, si) => {
                if (!on(ser.id)) return
                const pts = ser.values.map((v, i) => [fx(spec.x[i]), y.f(v)] as const)
                const last = pts[pts.length - 1]
                plot += `<g class="line${seriesCls(ser, si)}" data-series="${ser.id}">
          <polyline points="${pts.map((p) => p.join(',')).join(' ')}" class="path"/>
          ${pts.map(([x, yy], i) => `<circle cx="${x}" cy="${yy}" r="4.5"/>${ser.labels?.[i] ? `<text x="${x}" y="${yy - 11}" text-anchor="middle" class="vlabel">${esc(ser.labels[i])}</text>` : ''}`).join('')}
          <text x="${last[0] + 8}" y="${last[1] + 4}" class="slabel">${esc(ser.label)}</text>
        </g>`
            })
            marks = (spec.markers ?? []).filter((m) => on(m.id)).map((m) => this.marker(m, (v) => fx(v), y.f)).join('')
        } else if (spec.type === 'strip') {
            plot = this.strip(spec, s)
        } else {
            plot = this.budget(spec, s)
        }
        this.$('#plot')!.innerHTML = plot
        this.$('#marks')!.innerHTML = marks
        this.$('#say')!.innerHTML = s.say
            ? `<g class="say${toneCls(s.tone)}" transform="translate(${PLOT.x0} 14)"><rect width="${s.say.length * 8.8 + 28}" height="34" rx="10"/><text x="14" y="22">${esc(s.say)}</text></g>`
            : ''
    }

    private marker(m: Marker, fx: (i: number) => number, fy: (v: number) => number): string {
        if (m.axis === 'x') {
            const x = fx(m.at)
            const ty = PLOT.y0 - 10 - (m.row ?? 0) * 15
            return `<g class="marker${toneCls(m.tone)}" data-marker="${m.id}"><line x1="${x}" x2="${x}" y1="${ty + 4}" y2="${PLOT.y1}"/>
        <text x="${x}" y="${ty}" text-anchor="middle">${esc(m.label)}</text></g>`
        }
        const y = fy(m.at)
        return `<g class="marker${toneCls(m.tone)}" data-marker="${m.id}"><line x1="${PLOT.x0}" x2="${PLOT.x1}" y1="${y}" y2="${y}"/>
      <text x="${PLOT.x0 + 8}" y="${y - 7}">${esc(m.label)}</text></g>`
    }

    private strip(spec: Extract<ChartSpec, { type: 'strip' }>, s: ChartState): string {
        const x0 = 50
        const x1 = W - 50
        const y = 170
        const h = 64
        const fx = (v: number) => x0 + (v / spec.total) * (x1 - x0)
        const segs = spec.segments
            .filter((g) => s.shown.includes(g.id))
            .map(
                (g) => `<g class="seg ${g.kind}" data-seg="${g.id}"><rect x="${fx(g.from)}" y="${y}" width="${Math.max(2.5, fx(g.to) - fx(g.from))}" height="${h}"/>
        ${g.label ? `<text x="${(fx(g.from) + fx(g.to)) / 2}" y="${y - 10}" text-anchor="middle">${esc(g.label)}</text>` : ''}</g>`,
            )
            .join('')
        const ticks = spec.ticks
            .map((t) => `<line x1="${fx(t.at)}" x2="${fx(t.at)}" y1="${y + h}" y2="${y + h + 6}" class="axis"/><text x="${fx(t.at)}" y="${y + h + 22}" text-anchor="middle" class="tick">${esc(t.label)}</text>`)
            .join('')
        return `<rect x="${x0}" y="${y}" width="${x1 - x0}" height="${h}" rx="6" class="uptime"/>
      <text x="${x0}" y="${y - 40}" class="tick">${esc(spec.unit)}</text>${segs}${ticks}
      <g class="legend" transform="translate(${x0} ${y + h + 56})">
        <rect width="14" height="14" rx="3" class="uptime"/><text x="22" y="12">up</text>
        <rect x="70" width="14" height="14" rx="3" class="seg-key down"/><text x="92" y="12">down</text>
        <rect x="160" width="14" height="14" rx="3" class="seg-key maint"/><text x="182" y="12">planned maintenance</text>
      </g>`
    }

    private budget(spec: Extract<ChartSpec, { type: 'budget' }>, s: ChartState): string {
        const burn = spec.burns.filter((b) => s.shown.includes(b.id)).reduce((a, b) => a + b.amount, 0)
        const max = Math.max(...spec.budgets.map((b) => b.amount), ...spec.burns.map((b) => b.amount)) * 1.1
        const x0 = 230
        const x1 = W - 50
        const fx = (v: number) => (v / max) * (x1 - x0)
        const rows = spec.budgets
            .filter((b) => s.shown.includes(b.id))
            .map((b, i) => {
                const y = 110 + i * 110
                const used = Math.min(burn, b.amount)
                const over = Math.max(0, burn - b.amount)
                const left = b.amount - burn
                const status = burn === 0 ? `${fmt(b.amount)} ${spec.unit} to spend` : left >= 0 ? `${fmt(+left.toFixed(2))} ${spec.unit} left` : `over by ${fmt(+(-left).toFixed(2))} ${spec.unit}`
                return `<g class="brow${left < 0 ? ' over' : ''}" data-budget="${b.id}" transform="translate(0 ${y})">
          <text x="${x0 - 16}" y="20" text-anchor="end" class="blabel">${esc(b.label)}</text>
          <text x="${x0 - 16}" y="38" text-anchor="end" class="tick">${fmt(b.amount)} ${esc(spec.unit)}</text>
          <rect x="${x0}" y="6" width="${fx(b.amount)}" height="34" rx="6" class="btrack${toneCls(b.tone)}"/>
          <rect x="${x0}" y="6" width="${fx(used)}" height="34" rx="6" class="bused" data-fill="used"/>
          ${over > 0 ? `<rect x="${x0 + fx(b.amount)}" y="6" width="${fx(over)}" height="34" rx="0" class="bover" data-fill="over"/>` : ''}
          <text x="${x0}" y="62" class="bstatus">${esc(status)}</text>
        </g>`
            })
            .join('')
        const burns = spec.burns
            .filter((b) => s.shown.includes(b.id))
            .map((b) => `<g class="burn-tag" transform="translate(${x0} 64)"><rect width="${b.label.length * 7 + 26}" height="26" rx="13"/><text x="13" y="17.5">${esc(b.label)}</text></g>`)
            .join('')
        return `${burns}${rows}`
    }

    // ── play ──────────────────────────────────────────────────────────────
    async play(from: number, to: number): Promise<void> {
        const run = this.p.run
        let s = chartAt(this.story, from)
        this.render(s)
        if (from >= to) return
        if (!(await this.p.wait(300))) return
        for (let k = from; k < to; k++) {
            const e = this.story.events[k]
            const next = chartApply(s, e)
            this.render(next)
            const jobs: Promise<boolean>[] = []
            for (const id of e.ids) {
                if (s.shown.includes(id)) continue
                // bars grow, lines draw, markers pop, segments and budget fills extend
                const bars = [...this.svg.querySelectorAll<SVGGElement>(`.bar[data-series="${id}"] rect`)]
                bars.forEach((r, i) => {
                    const y = Number(r.getAttribute('y'))
                    const h = Number(r.getAttribute('height'))
                    r.setAttribute('height', '0')
                    r.setAttribute('y', String(y + h))
                    jobs.push(
                        this.p.wait(i * 45).then((ok) =>
                            ok
                                ? this.p.tween(
                                    520,
                                    (t) => {
                                        r.setAttribute('y', String(y + h * (1 - t)))
                                        r.setAttribute('height', String(h * t))
                                    },
                                    ease.out,
                                )
                                : false,
                        ),
                    )
                })
                const line = this.$(`.line[data-series="${id}"] .path`) as SVGPolylineElement | null
                if (line && typeof line.getTotalLength === 'function') {
                    const len = line.getTotalLength()
                    line.style.strokeDasharray = `${len}`
                    jobs.push(
                        this.p.tween(900, (t) => (line.style.strokeDashoffset = String(len * (1 - t)))).then((ok) => {
                            line.style.strokeDasharray = ''
                            line.style.strokeDashoffset = ''
                            return ok
                        }),
                    )
                }
                const mk = this.$(`[data-marker="${id}"]`)
                if (mk) jobs.push(pop(this.p, mk, 0, 0, 380, 0.9))
                const seg = this.$(`[data-seg="${id}"] rect`)
                if (seg) {
                    const w = Number(seg.getAttribute('width'))
                    jobs.push(this.p.tween(520, (t) => seg.setAttribute('width', String(Math.max(0.1, w * t))), ease.out))
                }
                const brow = this.$(`[data-budget="${id}"]`)
                if (brow) jobs.push(pop(this.p, brow, 0, 0, 380, 0.92))
            }
            // a newly shown burn fills every budget row
            if (this.story.spec.type === 'budget' && e.ids.some((id) => this.story.spec.type === 'budget' && this.story.spec.burns.some((b) => b.id === id))) {
                for (const r of this.svg.querySelectorAll<SVGRectElement>('[data-fill]')) {
                    const w = Number(r.getAttribute('width'))
                    const x = Number(r.getAttribute('x'))
                    const isOver = r.getAttribute('data-fill') === 'over'
                    r.setAttribute('width', '0')
                    jobs.push(
                        this.p.wait(isOver ? 700 : 0).then((ok) =>
                            ok ? this.p.tween(isOver ? 700 : 760, (t) => r.setAttribute('width', String(w * t)), ease.out).then((o) => (r.setAttribute('x', String(x)), o)) : false,
                        ),
                    )
                }
            }
            if (e.say) jobs.push(pop(this.p, this.$('#say .say'), 40, 17, 380, 0.8))
            const res = await Promise.all(jobs)
            if (!res.every(Boolean) || !this.p.alive(run)) return
            s = next
            this.render(s)
            if (!(await this.p.wait(160))) return
        }
    }
}
