import type {Op, Scene, Tx} from '../types';
import {box, cylinder, floor, iso, shadow} from '../../shared/visual/iso';
import {ease, lerp, type Player} from '../../shared/visual/player';
import {applyOp, type SceneState, stateAt, targets, type TxStatus} from './state';

// ── Layout (SVG user units) ─────────────────────────────────────
const W = 860;
const H = 430;
const CARD = {x: 314, y: 26, w: 232, head: 30, row: 40};
const DB = {x: 430, y: 356};
const CLIENT: Record<Tx, { x: number; y: number }> = {t1: {x: 140, y: 322}, t2: {x: 720, y: 322}};
const TAG = {w: 96, h: 36, gap: 12};
const BUBBLE = {w: 156, h: 46, dy: -132};

const rowY = (i: number) => CARD.y + CARD.head + i * CARD.row;
const tagX = (tx: Tx) => (tx === 't1' ? CARD.x - TAG.gap - TAG.w : CARD.x + CARD.w + TAG.gap);
const port = (tx: Tx): [number, number] => (tx === 't1' ? [CLIENT.t1.x + 66, CLIENT.t1.y - 8] : [CLIENT.t2.x - 66, CLIENT.t2.y - 8]);
const dbPort = (tx: Tx): [number, number] => [DB.x + (tx === 't1' ? -54 : 54), DB.y - 30];
const DB_TOP: [number, number] = [DB.x, DB.y - 86];
const CARD_BOTTOM_PAD = 12;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const NAMES: Record<Tx, [string, string]> = {t1: ['T1', 'session A'], t2: ['T2', 'session B']};
const STATUS: Record<TxStatus, string> = {
    idle: 'not started',
    open: 'in transaction',
    committed: 'committed',
    rolledback: 'rolled back',
};

function linkPath(tx: Tx): string {
    const [x1, y1] = port(tx);
    const [x2, y2] = dbPort(tx);
    return `M${x1} ${y1} Q${(x1 + x2) / 2} ${Math.min(y1, y2) - 74} ${x2} ${y2}`;
}

function pill(text: string, cls: string): string {
    const w = Math.round(text.length * 7.3 + 20);
    return `<g class="pill ${cls}"><rect x="${-w / 2}" y="-13" width="${w}" height="26" rx="13"/><text x="0" y="4.5" text-anchor="middle">${esc(text)}</text></g>`;
}

function client(tx: Tx): string {
    const lines = [44, 37, 30, 23]
        .map((z, i) => {
            const a = iso(-23, -17.6, z);
            const b = iso(-23 + [30, 42, 22, 36][i], -17.6, z);
            return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`;
        })
        .join('');
    const s0 = iso(-28, -17.7, 16);
    const s1 = iso(28, -17.7, 16);
    const s2 = iso(28, -17.7, 54);
    const s3 = iso(-28, -17.7, 54);
    const [name, sub] = NAMES[tx];
    return `<g class="client client--${tx}" transform="translate(${CLIENT[tx].x} ${CLIENT[tx].y})">
    <g class="client__body">
      ${shadow(84, 84)}
      ${box(84, 84, 12, `blk-${tx}`)}
      ${box(64, 8, 46, 'mon', 0, -22, 12)}
      <polygon points="${s0.join(',')} ${s1.join(',')} ${s2.join(',')} ${s3.join(',')}" class="screen"/>
      <g class="code code--${tx}">${lines}</g>
    </g>
    <g transform="translate(0 62)" class="name name--${tx}">
      <rect x="-62" y="-14" width="124" height="28" rx="14"/>
      <circle cx="-44" cy="0" r="5"/>
      <text x="-32" y="5"><tspan class="name__tx">${name}</tspan> · ${sub}</text>
    </g>
  </g>`;
}

export class Stage {
    private svg: SVGSVGElement;
    private log: HTMLElement;

    private scene: Scene;
    private p: Player;

    constructor(host: HTMLElement, logHost: HTMLElement, scene: Scene, p: Player) {
        this.scene = scene;
        this.p = p;
        host.innerHTML = this.frame();
        this.svg = host.querySelector('svg')!;
        this.log = logHost;
    }

    // ── Static frame ──────────────────────────────────────────────
    private frame(): string {
        const grad = (id: string, a: string, b: string) =>
            `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(${a})"/><stop offset="1" style="stop-color:var(${b})"/></linearGradient>`;
        return `<svg class="iso-stage" viewBox="0 0 ${W} ${H}" role="img" aria-label="Two sessions sending statements to a database that holds the accounts table">
      <defs>
        <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>
        <filter id="glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="4"/></filter>
        <radialGradient id="fade"><stop offset="0.35" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient>
        <mask id="floor-mask" maskUnits="userSpaceOnUse" x="-600" y="-400" width="1200" height="800"><ellipse cx="0" cy="-20" rx="440" ry="250" fill="url(#fade)"/></mask>
        <radialGradient id="spot-t1"><stop offset="0" style="stop-color:var(--t1);stop-opacity:.35"/><stop offset="1" style="stop-color:var(--t1);stop-opacity:0"/></radialGradient>
        <radialGradient id="spot-t2"><stop offset="0" style="stop-color:var(--t2);stop-opacity:.35"/><stop offset="1" style="stop-color:var(--t2);stop-opacity:0"/></radialGradient>
        <radialGradient id="spot-db"><stop offset="0" style="stop-color:var(--db);stop-opacity:.4"/><stop offset="1" style="stop-color:var(--db);stop-opacity:0"/></radialGradient>
        ${grad('g-t1', '--t1-face', '--t1-face-lo')}${grad('g-t2', '--t2-face', '--t2-face-lo')}${grad('g-db', '--db-face', '--db-face-lo')}
      </defs>
      <g mask="url(#floor-mask)" transform="translate(${W / 2} 300)" class="floor">${floor(9, 34)}</g>
      <g class="spots">
        <ellipse id="spot-t1-el" cx="${CLIENT.t1.x}" cy="${CLIENT.t1.y + 6}" rx="130" ry="74" fill="url(#spot-t1)" opacity="0"/>
        <ellipse id="spot-t2-el" cx="${CLIENT.t2.x}" cy="${CLIENT.t2.y + 6}" rx="130" ry="74" fill="url(#spot-t2)" opacity="0"/>
        <ellipse id="spot-db-el" cx="${DB.x}" cy="${DB.y}" rx="120" ry="64" fill="url(#spot-db)" opacity="0"/>
      </g>
      <g class="links">
        <path id="link-t1" d="${linkPath('t1')}" class="link link--t1"/>
        <path id="link-t2" d="${linkPath('t2')}" class="link link--t2"/>
        <path id="link-db" d="M${DB_TOP[0]} ${DB_TOP[1]} L${DB.x} ${this.cardBottom() + CARD_BOTTOM_PAD}" class="link link--db"/>
      </g>
      <g class="db" transform="translate(${DB.x} ${DB.y})">
        <g class="db__body">${cylinder(40, 16, 4, 3, 'cyl')}</g>
        <g transform="translate(0 40)">${pill('database', 'pill--db')}</g>
      </g>
      ${client('t1')}${client('t2')}
      <g class="card">
        <rect x="${CARD.x}" y="${CARD.y}" width="${CARD.w}" height="${this.cardBottom() - CARD.y}" rx="12" class="card__frame" id="card-frame"/>
        <text x="${CARD.x + 16}" y="${CARD.y + 20}" class="card__title">accounts</text>
        <text x="${CARD.x + CARD.w - 16}" y="${CARD.y + 20}" class="card__col" text-anchor="end">bal</text>
        <line x1="${CARD.x}" x2="${CARD.x + CARD.w}" y1="${CARD.y + CARD.head}" y2="${CARD.y + CARD.head}" class="card__rule"/>
      </g>
      <g id="rows"></g>
      <g id="bubbles"></g>
      <g id="packets"></g>
      <g id="fx"></g>
    </svg>`;
    }

    private cardBottom(n = Math.max(this.scene.initial.length, ...this.allStates().map((s) => s.rows.length))): number {
        return rowY(n) + 10;
    }

    private allStates(): SceneState[] {
        return this.scene.ops.map((_, k) => stateAt(this.scene, k + 1));
    }

    // ── State → DOM ───────────────────────────────────────────────
    render(s: SceneState, played: number, current = -1): void {
        this.renderRows(s);
        this.renderNotes(s, played);
        this.renderBubbles(s);
        this.renderLog(played, current);
    }

    private renderRows(s: SceneState): void {
        const out = s.rows
            .map((r, i) => {
                const y = rowY(i);
                const hl = s.hl?.ids.includes(r.id) ? ` is-hl is-hl--${s.hl.tx}` : '';
                const ghost = r.ghost ? ` is-ghost is-ghost--${r.ghost}` : '';
                let tag = '';
                const owner = r.pending?.tx ?? r.ghost;
                if (owner) {
                    const tx = tagX(owner);
                    const edge = owner === 't1' ? CARD.x + 4 : CARD.x + CARD.w - 4;
                    const from = owner === 't1' ? tx + TAG.w : tx;
                    const val = r.pending ? String(r.pending.val) : 'new row';
                    tag = `<g class="tag tag--${owner}" data-tag="${r.id}" data-tx="${owner}" transform="translate(${tx} ${y + 3})">
            <line x1="${from - tx}" y1="${TAG.h / 2}" x2="${edge - tx}" y2="${TAG.h / 2}" class="tag__link"/>
            <rect width="${TAG.w}" height="${TAG.h}" rx="8" class="tag__box"/>
            <text x="${TAG.w / 2}" y="16" text-anchor="middle" class="tag__val">${val}</text>
            <text x="${TAG.w / 2}" y="29.5" text-anchor="middle" class="tag__note">uncommitted · ${owner.toUpperCase()}</text>
          </g>`;
                }
                return `<g class="row${hl}${ghost}" data-row="${r.id}">
          <rect x="${CARD.x + 5}" y="${y + 3}" width="${CARD.w - 10}" height="${CARD.row - 6}" rx="8" class="row__bg"/>
          <text x="${CARD.x + 18}" y="${y + 25}" class="row__id">${r.id}</text>
          <text x="${CARD.x + 40}" y="${y + 25}" class="row__name">${esc(r.name)}</text>
          <text x="${CARD.x + CARD.w - 16}" y="${y + 25}" text-anchor="end" class="row__val">${r.bal}</text>
        </g>${tag}`;
            })
            .join('');
        this.svg.querySelector('#rows')!.innerHTML = out;
    }

    private renderNotes(s: SceneState, played: number): void {
        const notes = this.scene.ops
            .slice(0, played)
            .filter((op) => op.note && op.row !== undefined)
            .map((op) => {
                const i = s.rows.findIndex((r) => r.id === op.row);
                if (i < 0) return '';
                const w = Math.round(op.note!.length * 6.9 + 26);
                const x = CARD.x - TAG.gap - w;
                return `<g class="note" data-note="${op.row}" transform="translate(${x} ${rowY(i) + 5})">
          <line x1="${w}" y1="15" x2="${w + TAG.gap + 4}" y2="15" class="note__link"/>
          <rect width="${w}" height="30" rx="15" class="note__box"/>
          <text x="${w / 2}" y="19.5" text-anchor="middle" class="note__text">${esc(op.note!)}</text>
        </g>`;
            })
            .join('');
        this.svg.querySelector('#rows')!.insertAdjacentHTML('beforeend', notes);
    }

    private popNote(rowId: number): Promise<boolean> {
        const el = this.$(`[data-note="${rowId}"]`);
        if (!el) return Promise.resolve(true);
        const base = el.getAttribute('transform') ?? '';
        return this.p.tween(
            480,
            (t) => {
                el.setAttribute('transform', `${base} translate(0 ${lerp(-14, 0, t)})`);
                el.setAttribute('opacity', String(Math.min(1, t * 2)));
            },
            ease.back,
        );
    }

    private bubbleText(s: SceneState, tx: Tx): [string, string] {
        const t = s.tx[tx];
        return [STATUS[t.status], t.last !== undefined ? `read → ${t.last}` : '—'];
    }

    private renderBubbles(s: SceneState): void {
        const out = (['t1', 't2'] as Tx[])
            .map((tx) => {
                const [status, val] = this.bubbleText(s, tx);
                const t = s.tx[tx];
                const {x, y} = CLIENT[tx];
                return `<g class="bubble bubble--${tx} is-${t.status}${t.bad ? ' is-bad' : ''}" data-bubble="${tx}" transform="translate(${x} ${y + BUBBLE.dy})">
          <g class="bubble__in">
            <path d="M-8 ${BUBBLE.h - 2} L0 ${BUBBLE.h + 8} L8 ${BUBBLE.h - 2} Z" class="bubble__tip"/>
            <rect x="${-BUBBLE.w / 2}" y="0" width="${BUBBLE.w}" height="${BUBBLE.h}" rx="10" class="bubble__box"/>
            <path d="M-7 ${BUBBLE.h - 0.5} L7 ${BUBBLE.h - 0.5}" class="bubble__seam"/>
            <circle cx="${-BUBBLE.w / 2 + 14}" cy="15" r="3.5" class="bubble__dot"/>
            <text x="${-BUBBLE.w / 2 + 24}" y="18.5" class="bubble__status">${status}</text>
            <text x="${-BUBBLE.w / 2 + 14}" y="37" class="bubble__val">${esc(val)}</text>
            ${t.bad ? `<g transform="translate(${BUBBLE.w / 2 - 16} 16)" class="bubble__warn"><circle r="9"/><text y="4" text-anchor="middle">!</text></g>` : ''}
          </g>
        </g>`;
            })
            .join('');
        this.svg.querySelector('#bubbles')!.innerHTML = out;
    }

    private renderLog(played: number, current: number): void {
        const col = (tx: Tx) =>
            this.scene.ops
                .map((op, i) => ({op, i}))
                .filter(({op}) => op.tx === tx)
                .map(({op, i}) => {
                    const state = i === current ? 'is-current' : i < played ? 'is-played' : 'is-future';
                    const res = op.result !== undefined && i < played ? `<b>→ ${esc(op.result)}</b>` : '';
                    return `<li class="log__op log__op--${op.kind} ${state}${op.flag && i < played ? ' is-bad' : ''}" style="grid-row:${op.t + 2}">
            <span class="log__t">t${op.t}</span><code>${esc(op.sql)}</code>${res}</li>`;
                })
                .join('');
        const [n1, s1] = NAMES.t1;
        const [n2, s2] = NAMES.t2;
        this.log.innerHTML = this.scene.ops.length
            ? `<ol class="log__lane log__lane--t1"><li class="log__head"><i></i>${n1} <span>${s1}</span></li>${col('t1')}</ol>
         <ol class="log__lane log__lane--t2"><li class="log__head"><i></i>${n2} <span>${s2}</span></li>${col('t2')}</ol>`
            : `<p class="log__empty">Statements will appear here, in the order they run.</p>`;
    }

    // ── Effects ───────────────────────────────────────────────────
    private $(sel: string): SVGGraphicsElement | null {
        return this.svg.querySelector(sel);
    }

    private spot(which: Tx | 'db', on: boolean): Promise<boolean> {
        const el = this.$(`#spot-${which}-el`);
        const from = Number(el?.getAttribute('opacity') ?? 0);
        return this.p.tween(260, (t) => el?.setAttribute('opacity', String(lerp(from, on ? 1 : 0, t))));
    }

    /** Squash-and-stretch around (cx, cy) in the element's own coordinates. */
    private pulse(sel: string, cx: number, cy: number, amount = 0.07): Promise<boolean> {
        const el = this.$(sel);
        return this.p
            .tween(
                420,
                (t) => {
                    const k = Math.sin(t * Math.PI) * amount;
                    el?.setAttribute('transform', `translate(${cx} ${cy}) scale(${1 + k} ${1 - k * 0.6}) translate(${-cx} ${-cy})`);
                },
                ease.linear,
            )
            .then((ok) => {
                el?.setAttribute('transform', '');
                return ok;
            });
    }

    private pulseClient(tx: Tx) {
        return this.pulse(`.client--${tx} .client__body`, 0, 20, 0.07);
    }

    private pulseDb() {
        return this.pulse('.db__body', 0, 0, 0.09);
    }

    /** Move a packet with a label along a link. dir 'out' = client → DB. */
    private async travel(tx: Tx, dir: 'out' | 'back', label: string, kind: 'req' | 'res', bad = false, ms = 820) {
        const path = this.$(`#link-${tx}`) as SVGPathElement | null;
        if (!path || typeof path.getTotalLength !== 'function') return true;
        const len = path.getTotalLength();
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.setAttribute('class', `packet packet--${tx} packet--${kind}${bad ? ' is-bad' : ''}`);
        g.innerHTML = `<circle r="13" class="packet__halo" filter="url(#glow)"/><circle r="6.5" class="packet__dot"/><g transform="translate(0 -26)">${pill(label, `pill--${kind}`)}</g>`;
        this.$('#packets')!.appendChild(g);
        this.$(`#link-${tx}`)?.classList.add('is-live');
        const ok = await this.p.tween(ms, (t) => {
            const at = dir === 'out' ? t : 1 - t;
            const pt = path.getPointAtLength(at * len);
            const fade = Math.min(1, t * 6, (1 - t) * 6);
            g.setAttribute('transform', `translate(${pt.x} ${pt.y})`);
            g.setAttribute('opacity', String(Math.max(0.15, fade)));
        });
        g.remove();
        this.$(`#link-${tx}`)?.classList.remove('is-live');
        return ok;
    }

    /** A light running up the connector from the database to the table. */
    private async beam(): Promise<boolean> {
        const path = this.$('#link-db') as SVGPathElement | null;
        if (!path || typeof path.getTotalLength !== 'function') return true;
        const len = path.getTotalLength();
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('r', '5');
        c.setAttribute('class', 'beam');
        c.setAttribute('cx', String(DB_TOP[0]));
        c.setAttribute('cy', String(DB_TOP[1]));
        this.$('#fx')!.appendChild(c);
        const ok = await this.p.tween(320, (t) => {
            const pt = path.getPointAtLength(t * len);
            c.setAttribute('cx', String(pt.x));
            c.setAttribute('cy', String(pt.y));
            c.setAttribute('opacity', String(Math.min(1, (1 - t) * 4)));
        });
        c.remove();
        return ok;
    }

    private popBubble(tx: Tx): Promise<boolean> {
        const el = this.$(`[data-bubble="${tx}"] .bubble__in`);
        return this.p.tween(
            380,
            (t) => el?.setAttribute('transform', `translate(0 ${BUBBLE.h}) scale(${lerp(0.82, 1, t)}) translate(0 ${-BUBBLE.h})`),
            ease.back,
        );
    }

    private async burst(tx: Tx): Promise<boolean> {
        const {x, y} = CLIENT[tx];
        const cy = y + BUBBLE.dy + BUBBLE.h / 2;
        const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        ring.setAttribute('cx', String(x));
        ring.setAttribute('cy', String(cy));
        ring.setAttribute('class', 'burst');
        this.$('#fx')!.appendChild(ring);
        const bub = this.$(`[data-bubble="${tx}"]`);
        const base = bub?.getAttribute('transform') ?? '';
        const ok = await this.p.tween(
            700,
            (t) => {
                ring.setAttribute('r', String(lerp(30, 110, t)));
                ring.setAttribute('opacity', String(1 - t));
                bub?.setAttribute('transform', `${base} translate(${Math.sin(t * Math.PI * 6) * (1 - t) * 6} 0)`);
            },
            ease.out,
        );
        bub?.setAttribute('transform', base);
        ring.remove();
        return ok;
    }

    /** New uncommitted version slides out of the row onto its writer's side. */
    private popTag(rowId: number): Promise<boolean> {
        const el = this.$(`[data-tag="${rowId}"]`);
        if (!el) return Promise.resolve(true);
        const base = el.getAttribute('transform') ?? '';
        const tx = el.getAttribute('data-tx') as Tx;
        const dx = tx === 't1' ? 46 : -46;
        const row = this.$(`[data-row="${rowId}"]`);
        if (row?.classList.contains('is-ghost')) row.style.opacity = '0';
        return this.p.tween(
            520,
            (t) => {
                el.setAttribute('transform', `${base} translate(${lerp(dx, 0, t)} 0)`);
                el.setAttribute('opacity', String(Math.min(1, t * 2.5)));
                if (row?.classList.contains('is-ghost')) row.style.opacity = String(t);
            },
            ease.back,
        );
    }

    /** Commit: versions slide into their rows. Rollback: they drop away. */
    private moveTags(tx: Tx, how: 'in' | 'out'): Promise<boolean> {
        const tags = [...this.svg.querySelectorAll<SVGGElement>(`.tag[data-tx="${tx}"]`)];
        const ghosts = [...this.svg.querySelectorAll<SVGGElement>(`.row.is-ghost--${tx}`)];
        if (!tags.length) return Promise.resolve(true);
        const bases = tags.map((t) => t.getAttribute('transform') ?? '');
        const dx = tx === 't1' ? 120 : -120;
        return this.p.tween(how === 'in' ? 520 : 600, (t) => {
            tags.forEach((el, i) => {
                if (how === 'in') el.setAttribute('transform', `${bases[i]} translate(${dx * t} 0)`);
                else el.setAttribute('transform', `${bases[i]} translate(0 ${24 * t}) rotate(${(tx === 't1' ? -8 : 8) * t})`);
                el.setAttribute('opacity', String(1 - t));
            });
            if (how === 'out') ghosts.forEach((g) => (g.style.opacity = String(1 - t)));
        });
    }

    /** Committed balances count from old to new, with a flash. */
    private countTo(prev: SceneState, next: SceneState): Promise<boolean> {
        const changes = next.rows
            .map((r) => ({r, before: prev.rows.find((p) => p.id === r.id)}))
            .filter(({r, before}) => before && (before.bal !== r.bal || before.ghost))
            .map(({r, before}) => ({el: this.$(`[data-row="${r.id}"]`), from: before!.bal, to: r.bal}));
        if (!changes.length) return Promise.resolve(true);
        changes.forEach((c) => c.el?.classList.add('is-flash'));
        return this.p.tween(
            560,
            (t) => {
                for (const c of changes) {
                    const v = c.el?.querySelector('.row__val');
                    if (v) v.textContent = String(Math.round(lerp(c.from, c.to, t)));
                }
            },
            ease.out,
        );
    }

    // ── Timeline ──────────────────────────────────────────────────
    /** Play ops [from, to). Static frame at `from` first; static frame at `to` at the end. */
    async play(from: number, to: number): Promise<void> {
        const run = this.p.run;
        const ops = this.scene.ops;
        let s = stateAt(this.scene, from);
        this.render(s, from);
        if (from >= to) return;
        if (!(await this.p.wait(380))) return;

        for (let k = from; k < to; k++) {
            const op = ops[k];
            this.renderLog(k, k);
            const ok = await this.playOp(op, s, k);
            if (!ok || !this.p.alive(run)) return;
            s = applyOp(s, op);
            this.render(s, k + 1);
            if (!(await this.p.wait(k + 1 < to ? 260 : 0))) return;
        }
    }

    private async playOp(op: Op, s: SceneState, k: number): Promise<boolean> {
        const tx = op.tx;
        const next = applyOp(s, op);
        this.spot(tx, true);

        if (op.kind === 'begin') {
            if (!(await this.pulseClient(tx))) return false;
            this.render(next, k + 1, k);
            await this.popBubble(tx);
            return this.spot(tx, false);
        }

        // Request travels to the database, then up into the table.
        if (!(await this.travel(tx, 'out', op.sql, 'req'))) return false;
        this.spot(tx, false);
        this.spot('db', true);
        if (!(await this.pulseDb())) return false;
        if (!(await this.beam())) return false;

        switch (op.kind) {
            case 'read': {
                this.renderRows({...s, hl: {tx, ids: targets(op, s)}});
                if (!(await this.p.wait(380))) return false;
                this.spot('db', false);
                if (!(await this.travel(tx, 'back', `→ ${op.result ?? ''}`, 'res', op.flag === 'bad', 700))) return false;
                this.render(next, k + 1, k);
                await this.popBubble(tx);
                if (op.flag === 'bad' && !(await this.burst(tx))) return false;
                break;
            }
            case 'write': {
                this.render(next, k + 1, k);
                if (!(await this.popTag(op.insert ? op.insert.id : op.row!))) return false;
                this.spot('db', false);
                if (op.flag === 'bad' && !(await this.burst(tx))) return false;
                break;
            }
            case 'commit': {
                if (!(await this.moveTags(tx, 'in'))) return false;
                this.render(next, k + 1, k);
                if (!(await this.countTo(s, next))) return false;
                this.spot('db', false);
                await this.popBubble(tx);
                if (op.note && op.row !== undefined && !(await this.popNote(op.row))) return false;
                break;
            }
            case 'rollback': {
                if (!(await this.moveTags(tx, 'out'))) return false;
                this.render(next, k + 1, k);
                this.spot('db', false);
                await this.popBubble(tx);
                break;
            }
        }
        return this.p.wait(120);
    }
}
