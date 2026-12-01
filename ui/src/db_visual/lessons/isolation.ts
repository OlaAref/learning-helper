import type {Lesson, Op, Scene} from '../types';

// ── Shared fixtures ─────────────────────────────────────────────
const accounts = [
    {id: 1, name: 'alice', bal: 100},
    {id: 2, name: 'bob', bal: 50},
];

/** Table state is derived from the ops, so a step only says how far the scenario has run. */
const scene = (level: string, ops: Op[], show: number): Scene => ({kind: 'scene', level, initial: accounts, ops, show});

// ── Scenario timelines ──────────────────────────────────────────
const dirty: Op[] = [
    {t: 0, tx: 't1', kind: 'begin', sql: 'BEGIN'},
    {t: 1, tx: 't1', kind: 'write', sql: 'UPDATE SET bal=0 WHERE id=1', row: 1, set: 0},
    {t: 2, tx: 't2', kind: 'begin', sql: 'BEGIN'},
    {t: 3, tx: 't2', kind: 'read', sql: 'SELECT bal WHERE id=1', result: '0', row: 1, flag: 'bad'},
    {t: 4, tx: 't1', kind: 'rollback', sql: 'ROLLBACK', row: 1},
    {t: 5, tx: 't2', kind: 'commit', sql: 'COMMIT'},
];

const nonRepeatable: Op[] = [
    {t: 0, tx: 't1', kind: 'begin', sql: 'BEGIN'},
    {t: 1, tx: 't1', kind: 'read', sql: 'SELECT bal WHERE id=1', result: '100', row: 1},
    {t: 2, tx: 't2', kind: 'begin', sql: 'BEGIN'},
    {t: 3, tx: 't2', kind: 'write', sql: 'UPDATE SET bal=70 WHERE id=1', row: 1, set: 70},
    {t: 4, tx: 't2', kind: 'commit', sql: 'COMMIT'},
    {t: 5, tx: 't1', kind: 'read', sql: 'SELECT bal WHERE id=1', result: '70', row: 1, flag: 'bad'},
];

const phantom: Op[] = [
    {t: 0, tx: 't1', kind: 'begin', sql: 'BEGIN'},
    {t: 1, tx: 't1', kind: 'read', sql: 'SELECT SUM(bal)', result: '150', reads: 'all'},
    {t: 2, tx: 't2', kind: 'begin', sql: 'BEGIN'},
    {t: 3, tx: 't2', kind: 'write', sql: "INSERT (3,'carol',60)", insert: {id: 3, name: 'carol', bal: 60}},
    {t: 4, tx: 't2', kind: 'commit', sql: 'COMMIT'},
    {t: 5, tx: 't1', kind: 'read', sql: 'SELECT SUM(bal)', result: '210', reads: 'all', flag: 'bad'},
];

const lostUpdate: Op[] = [
    {t: 0, tx: 't1', kind: 'begin', sql: 'BEGIN'},
    {t: 0, tx: 't2', kind: 'begin', sql: 'BEGIN'},
    {t: 1, tx: 't1', kind: 'read', sql: 'SELECT bal WHERE id=1', result: '100', row: 1},
    {t: 2, tx: 't2', kind: 'read', sql: 'SELECT bal WHERE id=1', result: '100', row: 1},
    {t: 3, tx: 't1', kind: 'write', sql: 'UPDATE SET bal=110 WHERE id=1', row: 1, set: 110},
    {t: 4, tx: 't1', kind: 'commit', sql: 'COMMIT'},
    {t: 5, tx: 't2', kind: 'write', sql: 'UPDATE SET bal=120 WHERE id=1', row: 1, set: 120, flag: 'bad'},
    {t: 6, tx: 't2', kind: 'commit', sql: 'COMMIT', row: 1, note: 'T1’s +10 lost'},
];

const RU = 'READ UNCOMMITTED';
const RC = 'READ COMMITTED';
const RR = 'REPEATABLE READ';

// ── Lesson ──────────────────────────────────────────────────────
export const isolation: Lesson = {
    id: 'isolation',
    kicker: 'ACID · I',
    title: 'Isolation & read phenomena',
    steps: [
        {
            part: 'The setup',
            title: 'Two sessions, one table',
            body: `<p>Isolation is about one question: <strong>while my transaction is running, can I see what other transactions are doing?</strong></p>
<p>On the left is <span class="tx tx--t1">T1</span>, on the right <span class="tx tx--t2">T2</span>. Each statement travels to the database as a packet. Reads come back with what the session saw, shown in the bubble above it.</p>
<p>An uncommitted change shows up as a dashed amber version next to its row. It slides in on <code>COMMIT</code> and drops away on <code>ROLLBACK</code>.</p>
<p>Every anomaly below is two correct transactions interleaving in a bad order. Step with <kbd>→</kbd>, replay with <kbd>R</kbd>.</p>`,
            diagram: scene('—', [], 0),
        },

        // Dirty read
        {
            part: 'Dirty read',
            title: 'T1 writes, but hasn’t committed',
            body: `<p>T1 sets Alice’s balance to <code>0</code>. The change is <strong>in flight</strong>: written to the page, but not committed. T1 could still roll it back.</p>
<p>The table now holds two versions of the row: the committed <code>100</code> and T1’s uncommitted <code>0</code>.</p>`,
            diagram: scene(RU, dirty, 2),
        },
        {
            part: 'Dirty read',
            title: 'T2 reads the uncommitted value',
            body: `<p>Under <code>READ UNCOMMITTED</code>, T2’s <code>SELECT</code> sees whatever is newest, committed or not. It reads <code>0</code>.</p>`,
            callout: {tone: 'bad', html: '<strong>Dirty read:</strong> T2 has read data that was never committed.'},
            diagram: scene(RU, dirty, 4),
        },
        {
            part: 'Dirty read',
            title: 'T1 rolls back',
            body: `<p>T1 aborts and Alice is back to <code>100</code>. T2 already made a decision from a balance of <code>0</code>, a value that <em>never existed</em> in any committed state.</p>
<p><strong>Fix:</strong> <code>READ COMMITTED</code>. A statement only sees rows that were committed before it started.</p>`,
            callout: {
                tone: 'info',
                html: 'PostgreSQL won’t do this at all. It runs <code>READ UNCOMMITTED</code> as <code>READ COMMITTED</code>, so you can’t reproduce a dirty read there.',
            },
            diagram: scene(RU, dirty, 6),
        },

        // Non-repeatable read
        {
            part: 'Non-repeatable read',
            title: 'T1 reads Alice’s balance',
            body: `<p>Next scenario, now under <code>READ COMMITTED</code>, so dirty reads are gone.</p>
<p>T1 reads Alice’s balance and gets <code>100</code>. Say it’s building a report and will read that row again later.</p>`,
            diagram: scene(RC, nonRepeatable, 2),
        },
        {
            part: 'Non-repeatable read',
            title: 'T2 updates the row and commits',
            body: `<p>T2 sets Alice to <code>70</code> and <strong>commits</strong>. That’s legitimate. It’s a committed change, the very thing <code>READ COMMITTED</code> lets others see.</p>`,
            diagram: scene(RC, nonRepeatable, 5),
        },
        {
            part: 'Non-repeatable read',
            title: 'T1 reads again and gets a different answer',
            body: `<p>Same query, same row, same transaction, and now it returns <code>70</code>. Any report T1 builds mixes two different points in time.</p>
<p><strong>Fix:</strong> <code>REPEATABLE READ</code>. T1 keeps reading from the snapshot taken by its first read (MVCC), or holds a lock on the rows it read.</p>`,
            callout: {
                tone: 'bad',
                html: '<strong>Non-repeatable read:</strong> re-reading a row gave a different value.'
            },
            diagram: scene(RC, nonRepeatable, 6),
        },

        // Phantom read
        {
            part: 'Phantom read',
            title: 'T1 sums a range of rows',
            body: `<p>Now under <code>REPEATABLE READ</code>. T1 reads a <em>range</em>, here the whole table, and sums every balance: <code>150</code>.</p>
<p>Repeatable read protects the rows T1 has already read. But what about rows that don’t exist yet?</p>`,
            diagram: scene(RR, phantom, 2),
        },
        {
            part: 'Phantom read',
            title: 'T2 inserts a new row',
            body: `<p>T2 inserts Carol with <code>60</code> and commits. Carol falls inside T1’s range, but T1 never read her, so there was nothing to lock.</p>`,
            diagram: scene(RR, phantom, 5),
        },
        {
            part: 'Phantom read',
            title: 'A row appears out of nowhere',
            body: `<p>T1 runs the same range query and gets <code>210</code>. Alice and Bob didn’t change. A <em>new row</em> showed up inside the range.</p>
<p><strong>Fix:</strong> <code>SERIALIZABLE</code>. It uses range/predicate locks or serializable snapshot isolation (SSI), so the result is as if the transactions ran one after another.</p>`,
            callout: {
                tone: 'info',
                html: 'The SQL standard lets <code>REPEATABLE READ</code> show phantoms. Snapshot-based engines (PostgreSQL, and InnoDB for plain <code>SELECT</code>s) go further and hide them.',
            },
            diagram: scene(RR, phantom, 6),
        },

        // Lost update
        {
            part: 'Lost update',
            title: 'Both sessions read the same balance',
            body: `<p>Back to <code>READ COMMITTED</code>. Two deposits arrive at the same time: T1 adds <code>+10</code>, T2 adds <code>+20</code>.</p>
<p>Both follow the classic read-modify-write pattern. They read the balance (<code>100</code>), add in the application, and write it back.</p>`,
            diagram: scene(RC, lostUpdate, 4),
        },
        {
            part: 'Lost update',
            title: 'T1 writes 110 and commits',
            body: `<p>T1 writes <code>100 + 10 = 110</code> and commits. So far, so good.</p>`,
            diagram: scene(RC, lostUpdate, 6),
        },
        {
            part: 'Lost update',
            title: 'T2 overwrites it with 120',
            body: `<p>T2 still believes the balance is <code>100</code>. It writes <code>100 + 20 = 120</code> and commits. T1’s deposit is gone: the balance should be <code>130</code>.</p>
<p><strong>Fixes:</strong></p>
<ul>
<li>Let the database do the math: <code>UPDATE … SET bal = bal + 20</code></li>
<li>Lock the row when you read it: <code>SELECT … FOR UPDATE</code></li>
<li>In PostgreSQL, <code>REPEATABLE READ</code> or <code>SERIALIZABLE</code> aborts T2 with a serialization error, and you retry</li>
</ul>`,
            callout: {
                tone: 'bad',
                html: '<strong>Lost update:</strong> expected <code>130</code>, got <code>120</code>.'
            },
            diagram: scene(RC, lostUpdate, 8),
        },

        // Summary + check
        {
            part: 'Summary',
            title: 'Isolation levels at a glance',
            body: `<p>Each level up removes one more anomaly, and costs more locking, aborts or retries.</p>
<p>This table is what the SQL standard <em>allows</em>. Real engines often prevent more. Check yours before you rely on it.</p>`,
            diagram: {kind: 'matrix'},
        },
        {
            part: 'Summary',
            title: 'Check yourself',
            body: `<p>One question before you move on.</p>`,
            diagram: {
                kind: 'quiz',
                question:
                    'A report reads the same row twice in one transaction and gets 100, then 70. What is the weakest isolation level that prevents this?',
                options: [
                    {text: 'READ UNCOMMITTED', why: 'This allows even dirty reads, so it certainly allows this.'},
                    {
                        text: 'READ COMMITTED',
                        why: 'Each statement sees the latest committed data, so a commit between the two reads changes the answer.',
                    },
                    {
                        text: 'REPEATABLE READ',
                        correct: true,
                        why: 'Right. Rows you have read stay the same for the rest of the transaction (snapshot or read locks).',
                    },
                    {text: 'SERIALIZABLE', why: 'It prevents this, but it isn’t the weakest level that does.'},
                ],
            },
        },
    ],
};
