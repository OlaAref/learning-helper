import type {Lesson, Op, Row, Scene, Tx} from '../types';

export interface RowState extends Row {
    /** Uncommitted new value written by `tx`. */
    pending?: { tx: Tx; val: number };
    /** Row was inserted by this tx and isn't committed yet. */
    ghost?: Tx;
}

export type TxStatus = 'idle' | 'open' | 'committed' | 'rolledback';

export interface TxState {
    status: TxStatus;
    /** Last value this session read. */
    last?: string;
    bad?: boolean;
}

export interface SceneState {
    rows: RowState[];
    tx: Record<Tx, TxState>;
    /** Rows touched by the last op, drawn in that tx's colour. */
    hl?: { tx: Tx; ids: number[] };
}

export function initState(rows: Row[]): SceneState {
    return {rows: rows.map((r) => ({...r})), tx: {t1: {status: 'idle'}, t2: {status: 'idle'}}};
}

/** Rows an op touches, given the state it runs against. */
export function targets(op: Op, s: SceneState): number[] {
    if (op.reads === 'all') return s.rows.filter((r) => !r.ghost || r.ghost === op.tx).map((r) => r.id);
    if (op.insert) return [op.insert.id];
    return op.row === undefined ? [] : [op.row];
}

/** Pure: the state after `op` runs. */
export function applyOp(prev: SceneState, op: Op): SceneState {
    const s: SceneState = {
        rows: prev.rows.map((r) => ({...r, pending: r.pending && {...r.pending}})),
        tx: {t1: {...prev.tx.t1}, t2: {...prev.tx.t2}},
    };
    const me = s.tx[op.tx];
    switch (op.kind) {
        case 'begin':
            s.tx[op.tx] = {status: 'open'};
            break;
        case 'read':
            me.last = op.result;
            me.bad = op.flag === 'bad';
            s.hl = {tx: op.tx, ids: targets(op, prev)};
            break;
        case 'write':
            if (op.insert) s.rows.push({...op.insert, ghost: op.tx});
            else if (op.row !== undefined && op.set !== undefined) {
                const r = s.rows.find((x) => x.id === op.row);
                if (r) r.pending = {tx: op.tx, val: op.set};
            }
            if (op.flag === 'bad') me.bad = true;
            s.hl = {tx: op.tx, ids: targets(op, prev)};
            break;
        case 'commit':
            for (const r of s.rows) {
                if (r.pending?.tx === op.tx) {
                    r.bal = r.pending.val;
                    delete r.pending;
                }
                if (r.ghost === op.tx) delete r.ghost;
            }
            me.status = 'committed';
            break;
        case 'rollback':
            s.rows = s.rows.filter((r) => r.ghost !== op.tx);
            for (const r of s.rows) if (r.pending?.tx === op.tx) delete r.pending;
            me.status = 'rolledback';
            break;
    }
    return s;
}

export function stateAt(scene: Scene, k: number): SceneState {
    return scene.ops.slice(0, k).reduce(applyOp, initState(scene.initial));
}

/**
 * Where a step's animation starts: where the previous step of the same scenario left off,
 * or the scenario's beginning. Every step plays its own story, whichever way you arrive.
 */
export function playFrom(lesson: Lesson, stepIndex: number): number {
    const cur = lesson.steps[stepIndex]?.diagram;
    const prev = lesson.steps[stepIndex - 1]?.diagram;
    if (cur?.kind !== 'scene') return 0;
    return prev?.kind === 'scene' && prev.ops === cur.ops && prev.show <= cur.show ? prev.show : 0;
}
