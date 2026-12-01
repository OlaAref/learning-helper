import {describe, expect, it} from 'vitest';
import {lessons} from './lessons';
import {isolation} from './lessons/isolation';
import {hrefFor, parseRoute} from './router';
import {applyOp, initState, playFrom, stateAt} from './scene/state';
import type {Scene} from './types';

const scenes = (l = isolation) =>
    l.steps.flatMap((s, i) => (s.diagram.kind === 'scene' ? [{i, title: s.title, d: s.diagram as Scene}] : []));

const bal = (s: ReturnType<typeof stateAt>, id: number) => s.rows.find((r) => r.id === id)?.bal;

describe('lesson data', () => {
    for (const lesson of lessons) {
        for (const {i, title, d} of scenes(lesson)) {
            it(`${lesson.id} step ${i + 1} (${title}) is consistent`, () => {
                expect(d.show).toBeLessThanOrEqual(d.ops.length);
                const seen = new Set<string>();
                d.ops.forEach((op, j) => {
                    if (j > 0) expect(op.t).toBeGreaterThanOrEqual(d.ops[j - 1].t);
                    const key = `${op.tx}@${op.t}`;
                    expect(seen.has(key), `two ops at ${key}`).toBe(false);
                    seen.add(key);
                    if (op.kind === 'read') expect(op.result, op.sql).toBeDefined();
                    if (op.kind === 'write') expect(op.set !== undefined || op.insert !== undefined, op.sql).toBe(true);
                });
                // every row an op points at exists by the time it runs
                d.ops.forEach((op, j) => {
                    if (op.row === undefined) return;
                    expect(stateAt(d, j).rows.map((r) => r.id)).toContain(op.row);
                });
            });
        }
    }
});

describe('derived table state', () => {
    const final = (name: string) => {
        const s = scenes().find((x) => x.d.ops.length && x.d.ops === scenes().find((y) => y.title.includes(name))?.d.ops)!;
        return stateAt(s.d, s.d.ops.length);
    };

    it('dirty read: T2 sees 0 while it is uncommitted, rollback restores 100', () => {
        const d = scenes()[1].d;
        const mid = stateAt(d, 3);
        expect(mid.rows[0].pending).toEqual({tx: 't1', val: 0});
        expect(bal(mid, 1)).toBe(100);
        const end = stateAt(d, d.ops.length);
        expect(end.rows[0].pending).toBeUndefined();
        expect(bal(end, 1)).toBe(100);
        expect(end.tx.t1.status).toBe('rolledback');
        expect(stateAt(d, 4).tx.t2.bad).toBe(true);
    });

    it('non-repeatable read: committed value becomes 70', () => {
        expect(bal(final('gets a different answer'), 1)).toBe(70);
    });

    it('phantom: carol is committed at the end', () => {
        const s = final('appears out of nowhere');
        expect(s.rows.map((r) => r.name)).toEqual(['alice', 'bob', 'carol']);
        expect(s.rows[2].ghost).toBeUndefined();
        expect(s.hl?.ids).toEqual([1, 2, 3]);
    });

    it('lost update: final balance is 120, not 130', () => {
        expect(bal(final('overwrites'), 1)).toBe(120);
    });

    it('applyOp is pure', () => {
        const s0 = initState([{id: 1, name: 'a', bal: 1}]);
        const s1 = applyOp(s0, {t: 0, tx: 't1', kind: 'write', sql: '', row: 1, set: 5});
        expect(s0.rows[0].pending).toBeUndefined();
        expect(s1.rows[0].pending?.val).toBe(5);
    });

    it('a rollback removes an uncommitted insert', () => {
        let s = initState([]);
        s = applyOp(s, {t: 0, tx: 't2', kind: 'write', sql: '', insert: {id: 9, name: 'z', bal: 1}});
        expect(s.rows[0].ghost).toBe('t2');
        s = applyOp(s, {t: 1, tx: 't2', kind: 'rollback', sql: ''});
        expect(s.rows).toHaveLength(0);
    });
});

describe('playFrom', () => {
    it('continues the same scenario and restarts a new one', () => {
        const idx = (title: string) => isolation.steps.findIndex((s) => s.title.includes(title));
        expect(playFrom(isolation, idx('hasn’t committed'))).toBe(0); // first step of dirty read
        expect(playFrom(isolation, idx('reads the uncommitted'))).toBe(2);
        expect(playFrom(isolation, idx('rolls back'))).toBe(4);
        expect(playFrom(isolation, idx('Both sessions read'))).toBe(0);
    });
});

describe('visual router', () => {
    it('parses #/db-visual/<lesson>/<step>', () => {
        expect(parseRoute('#/db-visual/isolation/3')).toEqual({lesson: 'isolation', step: 3})
        expect(hrefFor('isolation', 3)).toBe('#/db-visual/isolation/3')
    })
    it('falls back on junk', () => {
        expect(parseRoute('#/db-visual')).toEqual({lesson: null, step: 1})
        expect(parseRoute('#/db-visual/isolation/abc')).toEqual({lesson: 'isolation', step: 1})
        expect(parseRoute('#/db-visual/isolation/-2')).toEqual({lesson: 'isolation', step: 1})
        expect(parseRoute('#/db/x')).toEqual({lesson: null, step: 1})
    })
})
