import {ease, lerp, type Player} from '../../shared/visual/player'
import {seqApply, seqAt, type SeqRow, type SeqState} from '../model'
import type {Sequence} from '../types'
import {defs, esc, H, pill, pop, svgEl, toneCls, W} from './common'

const TOP = 92
const HEAD_Y = 40

export class SequenceStage {
    private svg: SVGSVGElement
    private story: Sequence
    private p: Player
    private xs: Record<string, number> = {}
    private rowH: number

    constructor(host: HTMLElement, story: Sequence, p: Player) {
        this.story = story
        this.p = p
        const n = story.lifelines.length
        const left = 110
        const right = W - (story.clock ? 230 : 110)
        story.lifelines.forEach((l, i) => (this.xs[l.id] = n === 1 ? W / 2 : left + ((right - left) * i) / (n - 1)))
        const rows = story.events.filter((e) => e.do !== 'apis').length
        this.rowH = Math.min(38, (H - TOP - 14) / Math.max(1, rows))
        const heads = story.lifelines
            .map((l) => {
                const x = this.xs[l.id]
                const w = Math.max(96, l.label.length * 7.6 + 34)
                return `<g class="life life--${l.kind ?? 'system'}" transform="translate(${x} ${HEAD_Y})">
          <line x1="0" y1="18" x2="0" y2="${H - HEAD_Y - 8}" class="life__line"/>
          <rect x="${-w / 2}" y="-18" width="${w}" height="36" rx="10" class="life__box"/>
          <circle cx="${-w / 2 + 16}" cy="0" r="5" class="life__dot"/>
          <text x="${-w / 2 + 28}" y="4.5" class="life__label">${esc(l.label)}</text>
        </g>`
            })
            .join('')
        host.innerHTML = `<svg class="av-stage" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sequence diagram">
      ${defs()}${heads}<g id="rows"></g><g id="clock"></g><g id="fx"></g></svg>`
        this.svg = host.querySelector('svg')!
    }

    private $(sel: string) {
        return this.svg.querySelector(sel)
    }

    private rowY = (i: number) => TOP + i * this.rowH + this.rowH / 2

    private rowSvg(r: SeqRow, i: number, apis: boolean): string {
        const y = this.rowY(i)
        if (r.type === 'note') {
            const w = Math.min(W - 60, r.text.length * 6.9 + 40)
            return `<g class="srow snote${toneCls(r.tone)}" data-row="${i}" transform="translate(${W / 2} ${y})">
        <rect x="${-w / 2}" y="-13" width="${w}" height="26" rx="8"/><text y="4.5" text-anchor="middle">${esc(r.text)}</text></g>`
        }
        if (r.type === 'self') {
            const x = this.xs[r.on]
            return `<g class="srow sself${toneCls(r.tone)}" data-row="${i}">
        <rect x="${x - 7}" y="${y - this.rowH / 2 + 4}" width="14" height="${this.rowH - 8}" rx="3" class="act"/>
        <text x="${x + 16}" y="${y + 4}" class="slabel">${esc(r.label)}${r.ms ? `  ·  ${r.ms} ms` : ''}</text></g>`
        }
        const x1 = this.xs[r.from]
        const x2 = this.xs[r.to]
        const dir = Math.sign(x2 - x1) || 1
        const marker = r.tone === 'bad' ? 'av-arrow-bad' : r.reply ? 'av-arrow-c2' : 'av-arrow'
        const mid = (x1 + x2) / 2
        const api =
            r.api && apis
                ? `<g class="api" transform="translate(${mid} ${y + 15})">${pill(r.api, 'api__pill', true, 8)}</g>`
                : ''
        return `<g class="srow smsg${r.reply ? ' reply' : ''}${toneCls(r.tone)}" data-row="${i}">
      <line x1="${x1 + dir * 8}" y1="${y}" x2="${x2 - dir * 8}" y2="${y}" class="arrow" marker-end="url(#${marker})"/>
      <text x="${mid}" y="${y - 7}" text-anchor="middle" class="mlabel">${esc(r.label)}</text>
      ${r.ms ? `<text x="${x2 - dir * 14}" y="${y + 14}" text-anchor="${dir > 0 ? 'end' : 'start'}" class="ms">+${r.ms} ms</text>` : ''}
      ${api}</g>`
    }

    render(s: SeqState): void {
        this.$('#rows')!.innerHTML = s.rows.map((r, i) => this.rowSvg(r, i, s.apis)).join('')
        this.renderClock(s.clock)
    }

    private renderClock(ms: number) {
        const c = this.story.clock
        if (!c) return
        const over = c.goal !== undefined && ms > c.goal
        const frac = c.goal ? Math.min(1.25, ms / c.goal) : 0
        this.$('#clock')!.innerHTML = `<g class="clock${over ? ' over' : ''}" transform="translate(${W - 132} 14)">
      <rect width="120" height="${c.goal ? 64 : 48}" rx="10" class="clock__box"/>
      <text x="12" y="18" class="clock__label">${esc(c.label)}</text>
      <text x="12" y="38" class="clock__value">${Math.round(ms)} ms</text>
      ${
            c.goal
                ? `<rect x="12" y="47" width="96" height="6" rx="3" class="clock__track"/>
             <rect x="12" y="47" width="${Math.min(96, 96 * frac)}" height="6" rx="3" class="clock__fill"/>
             <text x="108" y="38" text-anchor="end" class="clock__goal">goal ${c.goal}</text>`
                : ''
        }</g>`
    }

    async play(from: number, to: number): Promise<void> {
        const run = this.p.run
        let s = seqAt(this.story, from)
        this.render(s)
        if (from >= to) return
        if (!(await this.p.wait(300))) return
        for (let k = from; k < to; k++) {
            const e = this.story.events[k]
            const next = seqApply(s, e)
            this.render(next)
            this.renderClock(s.clock)
            if (e.do === 'apis') {
                const pills = [...this.svg.querySelectorAll('.api')]
                for (const el of pills) {
                    if (!(await pop(this.p, el, 0, 0, 260))) return
                }
            } else {
                const i = next.rows.length - 1
                const row = this.$(`[data-row="${i}"]`)
                if (e.do === 'msg') {
                    const line = row?.querySelector('line') as SVGLineElement | null
                    const label = row?.querySelector('.mlabel')
                    const ms = row?.querySelector('.ms')
                    const x1 = Number(line?.getAttribute('x1'))
                    const x2 = Number(line?.getAttribute('x2'))
                    label?.setAttribute('opacity', '0')
                    ms?.setAttribute('opacity', '0')
                    const dot = svgEl('circle', {
                        r: 5,
                        cy: this.rowY(i),
                        class: `sdot${e.reply ? ' reply' : ''}${toneCls(e.tone)}`
                    })
                    this.$('#fx')!.appendChild(dot)
                    const ok = await this.p.tween(
                        e.ms ? Math.min(900, 380 + e.ms) : 520,
                        (t) => {
                            const x = lerp(x1, x2, t)
                            line?.setAttribute('x2', String(x))
                            dot.setAttribute('cx', String(x))
                            label?.setAttribute('opacity', String(Math.min(1, t * 2)))
                            this.renderClock(s.clock + (e.ms ?? 0) * t)
                        },
                        ease.inOut,
                    )
                    dot.remove()
                    if (!ok) return
                    ms?.setAttribute('opacity', '1')
                } else if (e.do === 'self') {
                    const act = row?.querySelector('.act')
                    const h = Number(act?.getAttribute('height'))
                    const ok = await this.p.tween(e.ms ? Math.min(800, 300 + e.ms) : 420, (t) => {
                        act?.setAttribute('height', String(h * t))
                        this.renderClock(s.clock + (e.ms ?? 0) * t)
                    })
                    if (!ok) return
                } else if (e.do === 'note') {
                    if (!(await pop(this.p, row, 0, 0, 380))) return
                }
            }
            if (!this.p.alive(run)) return
            s = next
            this.render(s)
            if (!(await this.p.wait(160))) return
        }
    }
}
