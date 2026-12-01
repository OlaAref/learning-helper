/** Two concurrent sessions. Each one gets its own block, link and colour. */
export type Tx = 't1' | 't2';

export type OpKind = 'begin' | 'read' | 'write' | 'commit' | 'rollback';

/** A row of the `accounts` table. */
export interface Row {
    id: number;
    name: string;
    bal: number;
}

/**
 * One statement. The table state is *derived* from ops (see scene/state.ts),
 * so a write says what it writes and a read says what it returned.
 */
export interface Op {
    /** Time slot (0-based), shown in the statement log. */
    t: number;
    tx: Tx;
    kind: OpKind;
    sql: string;
    /** read: the value returned to the session. */
    result?: string;
    /** read/write: the row touched. */
    row?: number;
    /** read: touches every visible row (range / aggregate query). */
    reads?: 'all';
    /** write: new (uncommitted) balance for `row`. */
    set?: number;
    /** write: inserts a new (uncommitted) row. */
    insert?: Row;
    /** This op is where the anomaly shows. */
    flag?: 'bad';
    /** A note pinned to `row` once this op has run, e.g. "T1's +10 lost". */
    note?: string;
}

export interface Scene {
    kind: 'scene';
    /** Isolation level the scenario runs under. */
    level: string;
    /** Committed rows before the first op. */
    initial: Row[];
    /** Full op list of the scenario; `show` decides how many have run by the end of this step. */
    ops: Op[];
    show: number;
}

export interface Matrix {
    kind: 'matrix';
}

export interface Quiz {
    kind: 'quiz';
    question: string;
    options: { text: string; correct?: boolean; why: string }[];
}

export type Diagram = Scene | Matrix | Quiz;

export interface Step {
    /** Sub-chapter shown in the sidebar tree; first step of each part is its link target. */
    part: string;
    title: string;
    /** Trusted HTML authored in the lesson file. */
    body: string;
    callout?: { tone: 'bad' | 'good' | 'info'; html: string };
    diagram: Diagram;
}

export interface Lesson {
    id: string;
    title: string;
    kicker: string;
    steps: Step[];
}
