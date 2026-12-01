import {box, cylinder, floor, iso, shadow} from '../../shared/visual/iso'
import {ease, lerp, type Player} from '../../shared/visual/player'
import {topoApply, topoAt, type TopoState} from '../model'
import type {NodeKind, TNode, TopoEvent, Topology} from '../types'
import {burst, defs, esc, H, packet, pill, pop, toneCls, W} from './common'

/** Height of each block above its floor point (unscaled), used for anchors, meters and badges. */
const HEIGHT: Record<NodeKind, number> = {
    client: 58,
    lb: 22,
    server: 64,
    db: 66,
    monitor: 40,
    service: 46,
    vendor: 48,
    adapter: 24,
    queue: 28,
}

const height = (n: TNode) => HEIGHT[n.kind] * (n.size ?? 1)
/** Where links and packets attach: the middle of the block's front. */
const anchor = (n: TNode): [number, number] => [n.x, n.y - Math.min(height(n), 46) / 2]

function shape(n: TNode): string {
    switch (n.kind) {
        case 'client': {
            const s = [iso(-24, -13.6, 14), iso(24, -13.6, 14), iso(24, -13.6, 50), iso(-24, -13.6, 50)]
            const lines = [42, 35, 28, 21]
                .map((z, i) => {
                    const a = iso(-19, -13.5, z)
                    const b = iso(-19 + [26, 34, 18, 30][i], -13.5, z)
                    return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`
                })
                .join('')
            return `${shadow(64, 64)}${box(64, 64, 10, 'blk-c1')}${box(52, 6, 42, 'blk-mon', 0, -17, 10)}
        <polygon points="${s.map((p) => p.join(',')).join(' ')}" class="screen"/><g class="code">${lines}</g>`
        }
        case 'lb': {
            const arrows = [
                [iso(-22, 0, 22), iso(18, -16, 22)],
                [iso(-22, 0, 22), iso(22, 0, 22)],
                [iso(-22, 0, 22), iso(18, 16, 22)],
            ]
                .map(([a, b]) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`)
                .join('')
            return `${shadow(72, 72)}${box(72, 72, 22, 'blk-c3')}<g class="glyph">${arrows}</g>`
        }
        case 'server': {
            const slots = [14, 28, 42]
                .map((z) => {
                    const a = iso(-18, 24.2, z)
                    const b = iso(18, 24.2, z)
                    return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`
                })
                .join('')
            const led = iso(20, 24.2, 54)
            return `${shadow(48, 48)}${box(48, 48, 64, 'blk-c4')}<g class="slots">${slots}</g><circle cx="${led[0]}" cy="${led[1]}" r="2.4" class="led"/>`
        }
        case 'db':
            return cylinder(28, 14, 4, 3, 'cyl')
        case 'monitor': {
            const pts = [
                [-16, 22],
                [-8, 22],
                [-4, 32],
                [2, 12],
                [6, 22],
                [16, 22],
            ]
                .map(([x, z]) => iso(x, 20.2, z).join(','))
                .join(' ')
            return `${shadow(40, 40)}${box(40, 40, 40, 'blk-c5')}<polyline points="${pts}" class="pulse"/>`
        }
        case 'service':
            return `${shadow(56, 56)}${box(56, 56, 46, `blk-svc-${n.hue ?? 'a'}`)}`
        case 'vendor':
            return `${shadow(60, 60)}${box(60, 60, 48, 'blk-ext')}`
        case 'adapter':
            return `${shadow(52, 52)}${box(52, 52, 24, 'blk-c6')}`
        case 'queue': {
            return `${shadow(110, 34)}${box(110, 34, 28, 'blk-q')}`
        }
    }
}

function nodeSvg(n: TNode, note?: { text: string; tone?: string }): { body: string; over: string } {
    const s = n.size ?? 1
    const top = -height(n) - 10
    const down = n.status === 'down'
    const standby = n.status === 'standby'
    const queueSlots =
        n.kind === 'queue'
            ? Array.from({length: 6}, (_, i) => {
                const filled = i < Math.round((n.meter ?? 0) * 6)
                const c = iso(-40 + i * 16, 17.2, 14)
                return `<rect x="${c[0] - 5}" y="${c[1] - 9}" width="10" height="12" rx="2" class="slot${filled ? ' on' : ''}"/>`
            }).join('')
            : ''
    const meter =
        n.meter !== undefined && n.kind !== 'queue'
            ? `<g class="meter" transform="translate(-28 ${top - (n.badge ? 30 : 4)})">
           <rect width="56" height="7" rx="3.5" class="meter__track"/>
           <rect width="${56 * Math.min(1, n.meter)}" height="7" rx="3.5" class="meter__fill ${n.meter >= 0.9 ? 'hot' : n.meter >= 0.65 ? 'warm' : ''}"/>
           <text x="62" y="7" class="meter__text">${Math.round(n.meter * 100)}%</text>
         </g>`
            : ''
    const badge = n.badge ? `<g class="badge" transform="translate(0 ${top - 6})">${pill(n.badge, 'badge__pill', true, 8)}</g>` : ''
    const cross = down
        ? `<g class="cross" transform="translate(0 ${-height(n) / 2 - 6})"><circle r="15"/><path d="M-6 -6 L6 6 M6 -6 L-6 6"/></g>`
        : ''
    const text = n.label + (down ? ' · down' : standby ? ' · standby' : '')
    const label = text ? `<g class="nlabel" transform="translate(0 ${n.kind === 'queue' ? 36 : 44})">${pill(text, down ? 'tone-bad' : '')}</g>` : ''
    const noteSvg = note ? `<g class="nnote" transform="translate(0 ${n.kind === 'queue' ? 64 : 72})">${pill(note.text, `note${toneCls(note.tone as never)}`)}</g>` : ''
    return {
        body: `<g class="node node--${n.kind}${down ? ' is-down' : ''}${standby ? ' is-standby' : ''}" data-node="${n.id}" transform="translate(${n.x} ${n.y})">
    <g class="node__body" transform="scale(${s})">${shape(n)}${queueSlots}</g>${cross}</g>`,
        // drawn above every block, so a nearer block never hides a farther block's label
        over: `<g class="nover" data-ov="${n.id}" transform="translate(${n.x} ${n.y})">${meter}${badge}${label}${noteSvg}</g>`,
    }
}

export class TopologyStage {
    private svg: SVGSVGElement
    private story: Topology
    private p: Player

    constructor(host: HTMLElement, story: Topology, p: Player) {
        this.story = story
        this.p = p
        host.innerHTML = `<svg class="av-stage" viewBox="0 0 ${W} ${H}" role="img" aria-label="System diagram">
      ${defs()}
      <mask id="av-floor-mask" maskUnits="userSpaceOnUse" x="-600" y="-400" width="1200" height="800"><ellipse cx="0" cy="0" rx="430" ry="230" fill="url(#av-fade)"/></mask>
      <g class="floor" transform="translate(${W / 2} 250)" mask="url(#av-floor-mask)">${floor(9, 34)}</g>
      <g id="links"></g><g id="nodes"></g><g id="packets"></g><g id="over"></g><g id="hud"></g><g id="fx"></g>
    </svg>`
        this.svg = host.querySelector('svg')!
    }

    private $(sel: string) {
        return this.svg.querySelector(sel)
    }

    private node(s: TopoState, id: string) {
        return s.nodes.find((n) => n.id === id)
    }

    render(s: TopoState): void {
        this.$('#links')!.innerHTML = s.links
            .map((l) => {
                const a = this.node(s, l.from)
                const b = this.node(s, l.to)
                if (!a || !b) return ''
                const [x1, y1] = anchor(a)
                const [x2, y2] = anchor(b)
                const dead = a.status === 'down' || b.status === 'down'
                return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="link${l.dashed ? ' dashed' : ''}${dead ? ' dead' : ''}" data-link="${l.from}|${l.to}"/>`
            })
            .join('')
        // back-to-front so nearer blocks overlap farther ones
        const drawn = [...s.nodes].sort((a, b) => a.y - b.y).map((n) => nodeSvg(n, s.notes[n.id]))
        this.$('#nodes')!.innerHTML = drawn.map((d) => d.body).join('')
        this.$('#over')!.innerHTML = drawn.map((d) => d.over).join('')
        let x = 16
        this.$('#hud')!.innerHTML = s.hud
            .map((h) => {
                const w = Math.max(h.label.length * 6.2, h.value.length * 8.4) + 26
                const g = `<g class="chip${toneCls(h.tone)}" data-chip="${esc(h.key)}" transform="translate(${x} 12)">
          <rect width="${w}" height="44" rx="9"/><text x="13" y="17" class="chip__label">${esc(h.label)}</text>
          <text x="13" y="35" class="chip__value">${esc(h.value)}</text></g>`
                x += w + 10
                return g
            })
            .join('')
    }

    private linkEl(a: string, b: string) {
        return (this.$(`[data-link="${a}|${b}"]`) ?? this.$(`[data-link="${b}|${a}"]`)) as SVGLineElement | null
    }

    private ring(s: TopoState, id: string, tone: 'c1' | 'good' | 'bad' | 'warn' = 'c1') {
        const n = this.node(s, id)
        if (!n) return Promise.resolve(true)
        return burst(this.p, this.$('#fx')!, n.x, n.y - height(n) / 2, tone as never, 18, 58)
    }

    private async hop(s: TopoState, from: string, to: string, opts: {
        label?: string;
        cls: string;
        ms: number;
        fadeOutAt?: number
    }) {
        const a = this.node(s, from)
        const b = this.node(s, to)
        if (!a || !b) return true
        const link = this.linkEl(from, to)
        link?.classList.add('is-live')
        const ok = await packet(this.p, this.$('#packets')!, anchor(a), anchor(b), opts)
        link?.classList.remove('is-live')
        return ok
    }

    private async request(s: TopoState, e: Extract<TopoEvent, { do: 'request' }>, delay = 0): Promise<boolean> {
        if (delay && !(await this.p.wait(delay))) return false
        const slow = e.slow ? 2.4 : 1
        const tone = e.tone ? ` tone-${e.tone}` : ''
        for (let i = 0; i < e.path.length - 1; i++) {
            const last = i === e.path.length - 2
            const cls = `req${tone}${e.slow ? ' tone-warn' : ''}`
            if (!(await this.hop(s, e.path[i], e.path[i + 1], {
                label: i === 0 ? e.label : undefined,
                cls,
                ms: 520 * slow
            }))) return false
            if (last && e.fail) {
                if (!(await this.ring(s, e.path[i + 1], 'bad'))) return false
            }
        }
        if (e.fanout?.length) {
            const hub = e.path[e.path.length - 1]
            const calls = e.fanout.map(async (t, j) => {
                if (!(await this.p.wait(j * 40))) return false
                const slowCall = t === e.slowOne
                if (!(await this.hop(s, hub, t, {cls: `req${slowCall ? ' tone-warn' : ''}`, ms: 460}))) return false
                if (slowCall && !(await this.ring(s, t, 'warn'))) return false
                return this.hop(s, t, hub, {cls: `res${slowCall ? ' tone-warn' : ''}`, ms: slowCall ? 1500 : 420})
            })
            if (!(await Promise.all(calls)).every(Boolean)) return false
        }
        if (e.back) {
            for (let i = e.path.length - 1; i > 0; i--) {
                const cls = `res${e.fail ? ' tone-bad' : tone}`
                if (!(await this.hop(s, e.path[i], e.path[i - 1], {
                    label: i === e.path.length - 1 ? e.back : undefined,
                    cls,
                    ms: 460
                }))) return false
            }
        }
        return true
    }

    private async play1(s: TopoState, e: TopoEvent): Promise<TopoState | null> {
        const next = topoApply(s, e)
        const ok = (b: boolean) => (b ? next : null)
        switch (e.do) {
            case 'request': {
                const n = e.count ?? 1
                const runs = Array.from({length: n}, (_, i) => this.request(s, e, i * 170))
                const res = await Promise.all(runs)
                return ok(res.every(Boolean))
            }
            case 'beat': {
                const a = this.node(s, e.from)
                const b = this.node(s, e.to)
                if (!a || !b) return next
                return ok(
                    await packet(this.p, this.$('#packets')!, anchor(a), anchor(b), {
                        cls: `beat${e.lost ? ' lost' : ''}`,
                        ms: 420,
                        fadeOutAt: e.lost ? 0.45 : 1
                    }),
                )
            }
            case 'add': {
                this.render(next)
                const el = this.$(`[data-node="${e.node.id}"]`)
                const ov = this.$(`[data-ov="${e.node.id}"]`)
                const res = await Promise.all([pop(this.p, el, 0, -20, 460, 0.3), pop(this.p, ov, 0, 30, 460, 0.6)])
                return ok(res.every(Boolean))
            }
            case 'remove': {
                const el = this.$(`[data-node="${e.id}"]`)
                const ov = this.$(`[data-ov="${e.id}"]`)
                const done = await this.p.tween(360, (t) => {
                    el?.setAttribute('opacity', String(1 - t))
                    ov?.setAttribute('opacity', String(1 - t))
                })
                return ok(done)
            }
            case 'link': {
                this.render(next)
                const el = this.linkEl(e.link.from, e.link.to)
                if (el) {
                    const len = Math.hypot(+el.getAttribute('x2')! - +el.getAttribute('x1')!, +el.getAttribute('y2')! - +el.getAttribute('y1')!)
                    el.style.strokeDasharray = `${len}`
                    const done = await this.p.tween(380, (t) => (el.style.strokeDashoffset = String(len * (1 - t))))
                    el.style.strokeDasharray = ''
                    el.style.strokeDashoffset = ''
                    return ok(done)
                }
                return next
            }
            case 'unlink': {
                const el = this.linkEl(e.from, e.to)
                return ok(await this.p.tween(320, (t) => el?.setAttribute('opacity', String(1 - t))))
            }
            case 'set': {
                const before = this.node(s, e.id)
                const after = this.node(next, e.id)
                if (!before || !after) return next
                if (after.status === 'down' && before.status !== 'down') {
                    if (!(await this.ring(s, e.id, 'bad'))) return null
                    this.render(next)
                    return next
                }
                this.render(next)
                const el = this.$(`[data-node="${e.id}"]`)
                const ov = this.$(`[data-ov="${e.id}"]`)
                const jobs: Promise<boolean>[] = []
                if (before.status === 'down' && after.status !== 'down') jobs.push(this.ring(next, e.id, 'good'))
                if (before.status === 'standby' && after.status === 'up') jobs.push(this.ring(next, e.id, 'good'))
                if ((before.size ?? 1) !== (after.size ?? 1)) {
                    const body = el?.querySelector('.node__body')
                    jobs.push(
                        this.p.tween(560, (t) => body?.setAttribute('transform', `scale(${lerp(before.size ?? 1, after.size ?? 1, t)})`), ease.back),
                    )
                }
                if (before.meter !== after.meter && after.meter !== undefined) {
                    const fill = ov?.querySelector('.meter__fill')
                    const text = ov?.querySelector('.meter__text')
                    const from = before.meter ?? 0
                    jobs.push(
                        this.p.tween(620, (t) => {
                            const v = lerp(from, after.meter!, t)
                            fill?.setAttribute('width', String(56 * Math.min(1, v)))
                            if (text) text.textContent = `${Math.round(v * 100)}%`
                        }),
                    )
                }
                if (before.badge !== after.badge && after.badge) jobs.push(pop(this.p, ov?.querySelector('.badge') ?? null, 0, 0, 380))
                if (before.label !== after.label) jobs.push(pop(this.p, ov?.querySelector('.nlabel') ?? null, 0, 0, 380))
                const res = await Promise.all(jobs)
                return ok(res.every(Boolean))
            }
            case 'hud': {
                this.render(next)
                const el = this.$(`[data-chip="${CSS.escape(e.key)}"]`)
                return ok(await pop(this.p, el, 40, 22, 380, 0.75))
            }
            case 'note': {
                this.render(next)
                return ok(await pop(this.p, this.$(`[data-ov="${e.id}"] .nnote`), 0, 0, 380))
            }
            case 'unnote':
                return next
        }
    }

    /** Static frame at `from`, then play events [from, to). */
    async play(from: number, to: number): Promise<void> {
        const run = this.p.run
        let s = topoAt(this.story, from)
        this.render(s)
        if (from >= to) return
        if (!(await this.p.wait(320))) return
        for (let k = from; k < to; k++) {
            const next = await this.play1(s, this.story.events[k])
            if (!next || !this.p.alive(run)) return
            s = next
            this.render(s)
            if (!(await this.p.wait(180))) return
        }
    }
}
