/** Isometric projection helpers. World x runs down-right, y down-left, z up. */
const C = Math.cos(Math.PI / 6); // 0.866
const S = 0.5;

export type Pt = [number, number];

export const iso = (x: number, y: number, z = 0): Pt => [(x - y) * C, (x + y) * S - z];

const f = (n: number) => Math.round(n * 100) / 100;
export const pts = (p: Pt[]) => p.map(([x, y]) => `${f(x)},${f(y)}`).join(' ');

/**
 * A box centred on the origin's floor, offset by (ox, oy, oz).
 * Classes: `${cls}__top`, `${cls}__left` (faces +y), `${cls}__right` (faces +x).
 */
export function box(w: number, d: number, h: number, cls: string, ox = 0, oy = 0, oz = 0): string {
    const x0 = ox - w / 2,
        x1 = ox + w / 2,
        y0 = oy - d / 2,
        y1 = oy + d / 2,
        z0 = oz,
        z1 = oz + h;
    const top = [iso(x0, y0, z1), iso(x1, y0, z1), iso(x1, y1, z1), iso(x0, y1, z1)];
    const left = [iso(x0, y1, z0), iso(x1, y1, z0), iso(x1, y1, z1), iso(x0, y1, z1)];
    const right = [iso(x1, y0, z0), iso(x1, y1, z0), iso(x1, y1, z1), iso(x1, y0, z1)];
    return `<polygon points="${pts(left)}" class="${cls}__left"/>
    <polygon points="${pts(right)}" class="${cls}__right"/>
    <polygon points="${pts(top)}" class="${cls}__top"/>`;
}

/** Soft floor shadow under a w×d footprint. */
export function shadow(w: number, d: number, grow = 10): string {
    const g = grow;
    const p = [iso(-w / 2 - g, -d / 2 - g), iso(w / 2 + g, -d / 2 - g), iso(w / 2 + g, d / 2 + g), iso(-w / 2 - g, d / 2 + g)];
    return `<polygon points="${pts(p)}" class="shadow" transform="translate(0 6)" filter="url(#blur)"/>`;
}

/** A stack of disks — the classic database glyph, in isometric. */
export function cylinder(r: number, disk: number, gap: number, n: number, cls: string): string {
    const rx = r * Math.SQRT2 * C;
    const ry = r * Math.SQRT2 * S;
    let out = `<ellipse cx="0" cy="8" rx="${f(rx + 14)}" ry="${f(ry + 8)}" class="shadow" filter="url(#blur)"/>`;
    for (let i = 0; i < n; i++) {
        const bot = -i * (disk + gap);
        const top = bot - disk;
        out += `<path d="M${f(-rx)} ${f(top)} L${f(-rx)} ${f(bot)} A${f(rx)} ${f(ry)} 0 0 0 ${f(rx)} ${f(bot)} L${f(rx)} ${f(top)} Z" class="${cls}__side"/>
      <path d="M${f(-rx)} ${f(bot)} A${f(rx)} ${f(ry)} 0 0 0 ${f(rx)} ${f(bot)}" class="${cls}__rim"/>
      <ellipse cx="0" cy="${f(top)}" rx="${f(rx)}" ry="${f(ry)}" class="${cls}__top"/>`;
    }
    return out;
}

/** Iso floor grid clipped to a diamond of half-size `n` cells. */
export function floor(n: number, cell: number): string {
    let lines = '';
    for (let i = -n; i <= n; i++) {
        const a = iso(i * cell, -n * cell);
        const b = iso(i * cell, n * cell);
        const c = iso(-n * cell, i * cell);
        const d = iso(n * cell, i * cell);
        lines += `<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}"/><line x1="${f(c[0])}" y1="${f(c[1])}" x2="${f(d[0])}" y2="${f(d[1])}"/>`;
    }
    const edge = [iso(-n * cell, -n * cell), iso(n * cell, -n * cell), iso(n * cell, n * cell), iso(-n * cell, n * cell)];
    return `<polygon points="${pts(edge)}" class="floor__plate"/><g class="floor__grid">${lines}</g>`;
}
