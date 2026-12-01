import {ease, lerp, type Player} from '../../shared/visual/player'
import type {Tone} from '../types'

export const W = 860
export const H = 430
export const SVGNS = 'http://www.w3.org/2000/svg'

export const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Approximate rendered width of text (sans 12.5px ≈ 6.9px/char, mono 12px ≈ 7.3px/char). */
export const textW = (s: string, mono = false, size = 12.5) => s.length * (mono ? 0.61 : 0.55) * size

/** Greedy word wrap by character budget. */
export function wrap(text: string, maxChars: number, maxLines = 3): string[] {
    const words = text.split(/\s+/)
    const lines: string[] = []
    let cur = ''
    for (const w of words) {
        if (!cur) cur = w
        else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w
        else {
            lines.push(cur)
            cur = w
        }
    }
    if (cur) lines.push(cur)
    if (lines.length > maxLines) {
        const kept = lines.slice(0, maxLines)
        kept[maxLines - 1] = kept[maxLines - 1].replace(/.{0,1}$/, '…')
        return kept
    }
    return lines
}

/** A rounded label. `cls` adds tone/kind classes. Centred on (0,0). */
export function pill(text: string, cls = '', mono = false, pad = 10): string {
    const w = Math.round(textW(text, mono) + pad * 2)
    return `<g class="pill ${cls}"><rect x="${-w / 2}" y="-12" width="${w}" height="24" rx="12"/><text x="0" y="4.2" text-anchor="middle" class="${mono ? 'mono' : ''}">${esc(text)}</text></g>`
}

export const toneCls = (t?: Tone) => (t ? ` tone-${t}` : '')

export function defs(): string {
    return `<defs>
    <filter id="av-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
    <filter id="av-glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="3.5"/></filter>
    <radialGradient id="av-fade"><stop offset="0.35" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient>
    <marker id="av-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 1 L9 5 L0 9 z" class="arrowhead"/></marker>
    <marker id="av-arrow-c2" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 1 L9 5 L0 9 z" class="arrowhead c2"/></marker>
    <marker id="av-arrow-bad" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 1 L9 5 L0 9 z" class="arrowhead bad"/></marker>
  </defs>`
}

export function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, html = '') {
    const el = document.createElementNS(SVGNS, tag)
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v))
    if (html) el.innerHTML = html
    return el
}

/** Scale-in pop around an element's own centre point (cx, cy). */
export function pop(p: Player, el: Element | null, cx: number, cy: number, ms = 420, from = 0.6): Promise<boolean> {
    if (!el) return Promise.resolve(true)
    const base = el.getAttribute('transform') ?? ''
    return p
        .tween(
            ms,
            (t) => {
                const s = lerp(from, 1, t)
                el.setAttribute('transform', `${base} translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})`)
                el.setAttribute('opacity', String(Math.min(1, t * 2)))
            },
            ease.back,
        )
        .then((ok) => {
            el.setAttribute('transform', base)
            el.setAttribute('opacity', '1')
            return ok
        })
}

/** Expanding ring at (x, y). */
export async function burst(p: Player, layer: Element, x: number, y: number, tone: Tone | 'c1' = 'bad', r0 = 14, r1 = 54) {
    const ring = svgEl('circle', {cx: x, cy: y, class: `burst${toneCls(tone as Tone)}`})
    layer.appendChild(ring)
    const ok = await p.tween(
        620,
        (t) => {
            ring.setAttribute('r', String(lerp(r0, r1, t)))
            ring.setAttribute('opacity', String(1 - t))
        },
        ease.out,
    )
    ring.remove()
    return ok
}

/** Move a packet (dot + optional label pill) in a straight line. */
export async function packet(
    p: Player,
    layer: Element,
    from: [number, number],
    to: [number, number],
    opts: { label?: string; cls?: string; ms?: number; fadeOutAt?: number } = {},
): Promise<boolean> {
    const g = svgEl(
        'g',
        {class: `packet ${opts.cls ?? ''}`},
        `<circle r="11" class="packet__halo" filter="url(#av-glow)"/><circle r="5.5" class="packet__dot"/>${
            opts.label ? `<g transform="translate(0 -22)">${pill(opts.label, 'packet__pill', true)}</g>` : ''
        }`,
    )
    layer.appendChild(g)
    const stop = opts.fadeOutAt ?? 1
    const ok = await p.tween(opts.ms ?? 560, (t) => {
        const k = t * stop
        g.setAttribute('transform', `translate(${lerp(from[0], to[0], k)} ${lerp(from[1], to[1], k)})`)
        const fade = stop < 1 ? Math.max(0, 1 - Math.max(0, t - 0.6) * 2.5) : Math.min(1, t * 8, (1 - t) * 8 + 0.2)
        g.setAttribute('opacity', String(fade))
    })
    g.remove()
    return ok
}
