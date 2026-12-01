import {ease, lerp, type Player} from '../../shared/visual/player'
import {type CardState, incoming, sortApply, sortAt, type SortState} from '../model'
import type {Board} from '../types'
import {defs, esc, H, pop, svgEl, toneCls, W, wrap} from './common'

const SLOT = {w: 420, h: 58, y: 18}
const BIN_TOP = 104
const CARD_H = 54
const GAP = 8

interface Box {
    x: number
    y: number
    w: number
    h: number
}

export class SortStage {
    private svg: SVGSVGElement
    private story: Board
    private p: Player
    private colW: number

    constructor(host: HTMLElement, story: Board, p: Player) {
        this.story = story
        this.p = p
        const n = story.bins.length
        this.colW = (W - 32 - (n - 1) * 14) / n
        const bins = story.bins
            .map((b, i) => {
                const x = 16 + i * (this.colW + 14)
                return `<g class="bin" data-bin="${b.id}" transform="translate(${x} ${BIN_TOP})">
          <rect width="${this.colW}" height="${H - BIN_TOP - 10}" rx="12" class="bin__box"/>
          <text x="14" y="24" class="bin__label">${esc(b.label)}</text>
          ${b.hint ? `<text x="14" y="41" class="bin__hint">${esc(b.hint)}</text>` : ''}
        </g>`
            })
            .join('')
        host.innerHTML = `<svg class="av-stage" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sorting board">
      ${defs()}
      <g class="slot" transform="translate(${(W - SLOT.w) / 2} ${SLOT.y})">
        <rect width="${SLOT.w}" height="${SLOT.h}" rx="12" class="slot__box"/>
        <text x="${SLOT.w / 2}" y="${SLOT.h / 2 + 4}" text-anchor="middle" class="slot__hint">${esc(story.inbox)}</text>
      </g>
      ${bins}<g id="cards"></g><g id="fx"></g></svg>`
        this.svg = host.querySelector('svg')!
    }

    private $(sel: string) {
        return this.svg.querySelector(sel)
    }

    private hasHint = (binId: string) => !!this.story.bins.find((b) => b.id === binId)?.hint

    /** Where each card sits in a state. */
    private layout(s: SortState): Map<string, Box> {
        const out = new Map<string, Box>()
        const inc = incoming(s)
        if (inc) out.set(inc.id, {x: (W - SLOT.w) / 2 + 8, y: SLOT.y + 5, w: SLOT.w - 16, h: SLOT.h - 10})
        this.story.bins.forEach((b, i) => {
            const x = 16 + i * (this.colW + 14) + 8
            const top = BIN_TOP + (this.hasHint(b.id) ? 52 : 38)
            s.cards
                .filter((c) => c.bin === b.id)
                .forEach((c, j) => out.set(c.id, {x, y: top + j * (CARD_H + GAP), w: this.colW - 16, h: CARD_H}))
        })
        return out
    }

    private cardSvg(c: CardState, b: Box, extraCls = ''): string {
        const chars = Math.floor((b.w - 22) / 7.2)
        const lines = wrap(c.text, chars, 3)
        const lh = lines.length > 2 ? 14.5 : 17
        const y0 = b.h / 2 - ((lines.length - 1) * lh) / 2 + 4.5
        return `<g class="card${toneCls(c.tone)}${extraCls}" data-card="${c.id}" transform="translate(${b.x} ${b.y})">
      <rect width="${b.w}" height="${b.h}" rx="9" class="card__box"/>
      ${lines.map((l, i) => `<text x="12" y="${y0 + i * lh}" class="card__text">${esc(l)}</text>`).join('')}
    </g>`
    }

    render(s: SortState): void {
        const pos = this.layout(s)
        this.$('#cards')!.innerHTML = s.cards
            .filter((c) => pos.has(c.id))
            .map((c) => this.cardSvg(c, pos.get(c.id)!))
            .join('')
        this.$('.slot__hint')?.setAttribute('opacity', incoming(s) ? '0' : '1')
    }

    async play(from: number, to: number): Promise<void> {
        const run = this.p.run
        let s = sortAt(this.story, from)
        this.render(s)
        if (from >= to) return
        if (!(await this.p.wait(300))) return
        for (let k = from; k < to; k++) {
            const e = this.story.events[k]
            const next = sortApply(s, e)
            let ok = true
            if (e.do === 'deal') {
                this.render(next)
                const el = this.$(`[data-card="${e.id}"]`)
                const base = el?.getAttribute('transform') ?? ''
                ok = await this.p.tween(
                    420,
                    (t) => {
                        el?.setAttribute('transform', `${base} translate(0 ${lerp(-26, 0, t)})`)
                        el?.setAttribute('opacity', String(t))
                    },
                    ease.out,
                )
                el?.setAttribute('transform', base)
            } else if (e.do === 'drop') {
                const a = this.layout(s).get(e.id)
                const b = this.layout(next).get(e.id)
                const card = s.cards.find((c) => c.id === e.id)
                if (a && b && card) {
                    this.$(`[data-card="${e.id}"]`)?.remove()
                    const fly = svgEl('g', {}, this.cardSvg(card, {x: 0, y: 0, w: a.w, h: a.h}, ' flying'))
                    this.$('#fx')!.appendChild(fly)
                    const inner = fly.firstElementChild!
                    ok = await this.p.tween(
                        620,
                        (t) => {
                            const x = lerp(a.x, b.x, t)
                            const y = lerp(a.y, b.y, t) - Math.sin(t * Math.PI) * 30
                            const sx = lerp(1, b.w / a.w, t)
                            const sy = lerp(1, b.h / a.h, t)
                            inner.setAttribute('transform', `translate(${x} ${y}) scale(${sx} ${sy})`)
                        },
                        ease.inOut,
                    )
                    fly.remove()
                    this.render(next)
                    const bin = this.$(`[data-bin="${e.bin}"] .bin__box`)
                    bin?.classList.add('is-hit')
                    if (ok) ok = await this.p.wait(160)
                    bin?.classList.remove('is-hit')
                }
            } else if (e.do === 'rewrite') {
                const el = this.$(`[data-card="${e.id}"]`)
                const base = el?.getAttribute('transform') ?? ''
                const b = this.layout(s).get(e.id)
                const cy = (b?.h ?? 40) / 2
                ok = await this.p.tween(220, (t) => el?.setAttribute('transform', `${base} translate(0 ${cy}) scale(1 ${1 - t}) translate(0 ${-cy})`))
                this.render(next)
                const el2 = this.$(`[data-card="${e.id}"]`)
                const base2 = el2?.getAttribute('transform') ?? ''
                if (ok)
                    ok = await this.p.tween(
                        300,
                        (t) => el2?.setAttribute('transform', `${base2} translate(0 ${cy}) scale(1 ${t}) translate(0 ${-cy})`),
                        ease.back,
                    )
                el2?.setAttribute('transform', base2)
            } else if (e.do === 'flag') {
                this.render(next)
                const b = this.layout(next).get(e.id)
                ok = await pop(this.p, this.$(`[data-card="${e.id}"]`), (b?.w ?? 0) / 2, (b?.h ?? 0) / 2, 380, 0.85)
            }
            if (!ok || !this.p.alive(run)) return
            s = next
            this.render(s)
            if (!(await this.p.wait(140))) return
        }
    }
}
