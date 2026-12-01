import {
    atLeastOneSlow,
    downtime,
    dur,
    fromMtbf,
    mean,
    MIN_PER_MONTH,
    MIN_PER_YEAR,
    num,
    parallel,
    pct,
    percentile,
    SAMPLES,
    series,
} from '../numbers'
import type {Board, Chart, Lesson, SortEvent, TNode, TopoEvent, Topology} from '../types'
import {card, chapters, chart, quiz, sort, table, topo} from './build'

const S3 = 's03-most-important-quality-attributes'

// ── Lecture 8 · Performance ─────────────────────────────────────────────
const queueing = chapters<TopoEvent>(
    [
        {do: 'request', path: ['client', 'queue', 'server'], label: 'request 1'},
        {do: 'request', path: ['client2', 'queue'], label: 'request 2'},
        {do: 'set', id: 'queue', patch: {meter: 1 / 6}},
        {do: 'note', id: 'queue', text: 'request 2 waits 10 ms', tone: 'warn'},
    ],
    [
        {do: 'hud', key: 'srv', label: 'Server timer', value: '10 ms, 10 ms'},
        {do: 'request', path: ['server', 'client'], label: 'response 1'},
        {do: 'set', id: 'queue', patch: {meter: 0}},
        {do: 'unnote', id: 'queue'},
        {do: 'request', path: ['queue', 'server'], label: 'request 2'},
        {do: 'request', path: ['server', 'client2'], label: 'response 2'},
        {do: 'hud', key: 'cli', label: 'What clients felt', value: '10 ms, 20 ms', tone: 'bad'},
        {do: 'hud', key: 'avg', label: 'Real average', value: '15 ms'},
    ],
)
const queueTopo: Topology = {
    id: 'queueing',
    nodes: [
        {id: 'client', kind: 'client', label: 'User 1', x: 130, y: 210},
        {id: 'client2', kind: 'client', label: 'User 2', x: 130, y: 350},
        {id: 'queue', kind: 'queue', label: 'Request queue', x: 410, y: 290},
        {id: 'server', kind: 'server', label: 'Server · one at a time', x: 680, y: 270},
    ],
    links: [
        {from: 'client', to: 'queue'},
        {from: 'client2', to: 'queue'},
        {from: 'queue', to: 'server'},
        {from: 'server', to: 'client', dashed: true},
        {from: 'server', to: 'client2', dashed: true},
    ],
    events: queueing.events,
}

const p50 = percentile(SAMPLES, 50)
const p90 = percentile(SAMPLES, 90)
const p99 = percentile(SAMPLES, 99)
const avg = mean(SAMPLES)
const below = SAMPLES.filter((s) => s <= avg).length
const pctChart: Chart = {
    id: 'percentiles',
    spec: {
        type: 'bars',
        categories: SAMPLES.map((_, i) => `#${i + 1}`),
        series: [{
            id: 'samples',
            label: 'Response time',
            values: SAMPLES,
            labels: SAMPLES.map((v) => (v > 100 && v < 140 ? String(v) : '')),
            tone: 'c1'
        }],
        yLabel: 'Response time (ms), 20 requests sorted',
        max: 140,
        markers: [
            {id: 'mean', axis: 'y', at: avg, label: `mean ${num(avg)} ms`, tone: 'warn'},
            {id: 'p50', axis: 'x', at: SAMPLES.indexOf(p50), label: `p50 ${p50}`, tone: 'good'},
            {id: 'p90', axis: 'x', at: SAMPLES.lastIndexOf(p90), label: `p90 ${p90}`, tone: 'info', row: 1},
            {id: 'p99', axis: 'x', at: SAMPLES.lastIndexOf(p99), label: `p99 ${p99} ms`, tone: 'bad', row: 2},
        ],
    },
    events: [
        {do: 'show', ids: ['samples']},
        {do: 'show', ids: ['mean'], say: `mean ${num(avg)} ms looks fine`, tone: 'warn'},
        {do: 'show', ids: ['p50', 'p90']},
        {do: 'show', ids: ['p99'], say: `p99 is ${p99 / p50}× the median`, tone: 'bad'},
    ],
}

const backends = Array.from({length: 10}, (_, i) => `b${i}`)
// two columns of five, so labels never collide
const fanNodes: TNode[] = backends.map((id, i) => ({
    id,
    kind: 'server',
    label: '', // ten labels would crowd the column; the chip says what they are
    x: i < 5 ? 560 : 720,
    y: 112 + (i % 5) * 58,
    size: 0.55,
}))
const tail = chapters<TopoEvent>(
    [
        {do: 'hud', key: 'one', label: 'Each of 10 backend calls is slow', value: '1% of the time'},
        {
            do: 'request',
            path: ['user', 'api'],
            label: 'GET /feed',
            fanout: backends,
            slowOne: 'b6',
            back: 'slow!',
            tone: 'warn'
        },
        {
            do: 'hud',
            key: 'all',
            label: 'User request is slow',
            value: `${pct(atLeastOneSlow(0.01, 10), 2)} of the time`,
            tone: 'bad',
        },
    ],
)
const tailTopo: Topology = {
    id: 'tail',
    nodes: [
        {id: 'user', kind: 'client', label: 'User', x: 120, y: 300},
        {id: 'api', kind: 'service', label: 'API', x: 330, y: 300, hue: 'b'},
        ...fanNodes,
    ],
    links: [{from: 'user', to: 'api'}, ...backends.map((b) => ({from: 'api', to: b}))],
    events: tail.events,
}

const degradeChart: Chart = {
    id: 'degradation',
    spec: {
        type: 'lines',
        x: [500, 1000, 1500, 2000, 2500, 3000, 3500],
        xLabel: 'Load (requests per second)',
        yLabel: 'p95 response time (ms)',
        series: [{id: 'p95', label: 'p95', values: [20, 21, 22, 24, 28, 45, 260], tone: 'c1'}],
        markers: [{id: 'knee', axis: 'x', at: 3000, label: 'degradation point', tone: 'bad'}],
    },
    events: [{do: 'show', ids: ['p95']}, {do: 'show', ids: ['knee'], say: 'find the full resource', tone: 'bad'}],
}

const saturate = chapters<TopoEvent>([
    {do: 'hud', key: 'load', label: 'Load', value: '1,000 req/s'},
    {do: 'request', path: ['lc', 'ls'], count: 2, back: '20 ms'},
    {do: 'set', id: 'ls', patch: {meter: 0.62}},
    {do: 'hud', key: 'load', label: 'Load', value: '2,500 req/s'},
    {do: 'request', path: ['lc', 'ls'], count: 3, back: '28 ms'},
    {do: 'set', id: 'ls', patch: {meter: 0.99}},
    {do: 'hud', key: 'load', label: 'Load', value: '3,500 req/s', tone: 'bad'},
    {do: 'request', path: ['lc', 'ls'], count: 4, slow: true, back: '260 ms', tone: 'bad'},
    {do: 'note', id: 'ls', text: 'CPU saturated: optimise or scale', tone: 'bad'},
])
const saturateTopo: Topology = {
    id: 'saturate',
    nodes: [
        {id: 'lc', kind: 'client', label: 'Clients', x: 220, y: 300},
        {id: 'ls', kind: 'server', label: 'Server CPU', x: 600, y: 300, meter: 0.3},
    ],
    links: [{from: 'lc', to: 'ls'}],
    events: saturate.events,
}

const l08: Lesson = {
    id: 'l08-performance',
    section: S3,
    number: 8,
    title: 'Performance',
    steps: [
        {
            part: 'Response time',
            title: 'Response time = processing + waiting',
            body: `<p><strong>Response time</strong> is from the moment the client sends a request until it gets the response. It has two parts: <strong>processing time</strong> (our code working) and <strong>waiting time</strong> (sitting idle in wires, switches and queues).</p>
<p>This server handles one request at a time. Two arrive together and the second one waits.</p>`,
            diagram: topo(queueTopo, queueing.ends[0], 'Two requests arrive at the same time'),
        },
        {
            part: 'Response time',
            title: 'Measure what the client perceives',
            body: `<p>The server's timer says 10 ms and 10 ms. The second user waited 10 ms for the first request and then 10 ms for their own, so they felt <strong>20 ms</strong>. The real average is 15 ms.</p>
<p>The course calls the full response time <strong>end-to-end latency</strong>. Measure it from the client side, including queues.</p>`,
            callout: {
                tone: 'info',
                html: '<strong>Throughput</strong> is the other metric: work per second. For a log-ingestion system that swallows a constant stream, throughput is what matters, not one request’s latency.'
            },
            diagram: topo(queueTopo, queueing.ends[1], 'Two requests arrive at the same time'),
        },
        {
            part: 'Percentiles',
            title: 'Averages hide the slow users',
            body: `<p>A fleet never gives every user the same experience. Here are 20 real response times, sorted.</p>
<p>The mean is ${num(avg)} ms, and ${below} of the 20 requests (${(below / 20) * 100}%) are at or below it. It looks fine.</p>`,
            diagram: chart(pctChart, 2, '20 response times, sorted (nearest-rank percentiles)'),
        },
        {
            part: 'Percentiles',
            title: 'Read the tail',
            body: `<p>The x-th <strong>percentile</strong> is the value below which x% of samples fall. The median is p50 = ${p50} ms, p90 = ${p90} ms, and p99 = <strong>${p99} ms</strong>.</p>
<p>The slowest few percent are the <strong>tail latency</strong>. Write goals as percentiles, e.g. "p95 under 30 ms": that says exactly how much traffic may be slower.</p>`,
            diagram: chart(pctChart, 4, '20 response times, sorted (nearest-rank percentiles)'),
        },
        {
            part: 'Percentiles',
            title: 'Tail latency amplification',
            body: `<p>One user request often calls many backends and waits for the slowest. If each call is slow 1% of the time, a request that needs <strong>10</strong> calls is slow ${pct(atLeastOneSlow(0.01, 10), 2)} of the time: 1 − 0.99<sup>10</sup>.</p>
<p>That's why backends called many times per request are managed at p99 or p99.9, not on average.</p>`,
            callout: {
                tone: 'info',
                html: 'From <em>Designing Data-Intensive Applications</em>, ch. 2. Amazon sets internal response-time requirements at p99.9.'
            },
            diagram: topo(tailTopo, tail.ends[0], 'One request fans out to 10 backends'),
        },
        {
            part: 'Degradation',
            title: 'Find the degradation point',
            body: `<p>As load grows, response time stays flat until a point, then gets much worse: the <strong>performance degradation point</strong>.</p>
<p>A steep drop means a resource is probably full: CPU near 100%, memory exhausted, too many connections or too much I/O, or a queue at capacity.</p>`,
            callout: {
                tone: 'info',
                html: 'Illustrative numbers. The shape (flat, then a knee) is what to look for in your own load tests.'
            },
            diagram: chart(degradeChart, 2, 'p95 response time as load grows'),
        },
        {
            part: 'Degradation',
            title: 'Name the full resource',
            body: `<p>Knowing <em>which</em> resource is full is the first step in deciding what to optimise or scale. Here CPU runs out, and response time jumps.</p>
<p>That's the bridge to the next lecture: scalability.</p>`,
            diagram: topo(saturateTopo, saturate.ends[0], 'Load grows on one server'),
        },
        quiz('Your dashboard shows a server-side latency of 10 ms, but users complain the app is slow. What is the most likely gap?', [
            {
                text: 'The mean is fine, so users are wrong',
                why: 'Averages and server-side timers both hide what users feel.'
            },
            {
                text: 'Waiting time and the tail are not in the measurement',
                correct: true,
                why: 'Right. Measure response time from the client, including queues, and look at p95/p99.'
            },
            {text: 'Throughput is too high', why: 'High throughput is good. The question is what each user waited.'},
        ]),
    ],
}

// ── Lecture 9 · Scalability ─────────────────────────────────────────────
const servers = [1, 2, 4, 8]
const measured = [500, 900, 1500, 2200]
const eff = measured.map((m, i) => m / (servers[i] * 500))
const curves: Chart = {
    id: 'curves',
    spec: {
        type: 'lines',
        x: servers,
        xLabel: 'Servers',
        yLabel: 'Requests per second before degrading',
        series: [
            {id: 'linear', label: 'linear (ideal)', values: servers.map((s) => s * 500), tone: 'good'},
            {id: 'sub', label: 'sub-linear', values: measured, tone: 'c1', labels: eff.map((e) => pct(e, 0))},
            {id: 'neg', label: 'negative', values: [500, 700, 600, 400], tone: 'bad'},
        ],
    },
    events: [
        {do: 'show', ids: ['linear']},
        {do: 'show', ids: ['sub'], say: `8 servers: ${pct(eff[3], 0)} efficient`, tone: 'warn'},
        {do: 'show', ids: ['neg']},
    ],
}

const vertical = chapters<TopoEvent>(
    [
        {do: 'request', path: ['vc', 'vs'], count: 3, slow: true},
        {do: 'set', id: 'vs', patch: {size: 1.35, meter: 0.6, label: 'Bigger server'}},
        {do: 'request', path: ['vc', 'vs'], count: 3, back: 'fast'},
        {do: 'set', id: 'vs', patch: {size: 1.7, meter: 0.85, label: 'Biggest server there is'}},
        {do: 'note', id: 'vs', text: 'hard upper limit', tone: 'warn'},
    ],
    [
        {do: 'set', id: 'vs', patch: {status: 'down', meter: 0}},
        {do: 'request', path: ['vc', 'vs'], fail: true, back: 'error'},
        {do: 'hud', key: 'spof', label: 'One machine fails', value: 'everything is down', tone: 'bad'},
    ],
)
const verticalTopo: Topology = {
    id: 'vertical',
    nodes: [
        {id: 'vc', kind: 'client', label: 'Users', x: 220, y: 300},
        {id: 'vs', kind: 'server', label: 'Server', x: 600, y: 320, meter: 0.95},
    ],
    links: [{from: 'vc', to: 'vs'}],
    events: vertical.events,
}

const hz = (i: number): TNode => ({
    id: `h${i}`,
    kind: 'server',
    label: `Server ${i}`,
    x: 560 + ((i - 1) % 2) * 150,
    y: 170 + Math.floor((i - 1) / 2) * 150,
    meter: 0.4
})
const horizontal = chapters<TopoEvent>(
    [
        {do: 'request', path: ['hc', 'lb'], fanout: ['h1'], back: 'ok'},
        {do: 'add', node: hz(2), links: [{from: 'lb', to: 'h2'}]},
        {do: 'add', node: hz(3), links: [{from: 'lb', to: 'h3'}]},
        {do: 'add', node: hz(4), links: [{from: 'lb', to: 'h4'}]},
        {do: 'hud', key: 'n', label: 'Instances', value: '4, add more any time', tone: 'good'},
        {do: 'request', path: ['hc', 'lb'], fanout: ['h1', 'h2', 'h3', 'h4'], back: 'ok'},
    ],
    [
        {do: 'set', id: 'h3', patch: {status: 'down', meter: 0}},
        {do: 'unlink', from: 'lb', to: 'h3'},
        {do: 'request', path: ['hc', 'lb'], fanout: ['h1', 'h2', 'h4'], back: 'ok'},
        {do: 'hud', key: 'ft', label: 'One instance fails', value: 'service stays up', tone: 'good'},
    ],
)
const horizontalTopo: Topology = {
    id: 'horizontal',
    nodes: [
        {id: 'hc', kind: 'client', label: 'Users', x: 130, y: 300},
        {id: 'lb', kind: 'lb', label: 'Load balancer', x: 340, y: 300},
        hz(1),
    ],
    links: [
        {from: 'hc', to: 'lb'},
        {from: 'lb', to: 'h1'},
    ],
    events: horizontal.events,
}

const team = chapters<TopoEvent>(
    [
        {do: 'note', id: 'mono', text: 'one code base, one release', tone: 'warn'},
        {do: 'request', path: ['ta', 'mono'], label: 'merge'},
        {do: 'request', path: ['tb', 'mono'], label: 'merge'},
        {do: 'request', path: ['tc', 'mono'], label: 'merge', fail: true, back: 'conflict'},
        {do: 'hud', key: 'cost', label: 'Bigger team', value: 'meetings, conflicts, slow tests', tone: 'bad'},
    ],
    [
        {do: 'remove', id: 'mono'},
        {
            do: 'add',
            node: {id: 'sa', kind: 'service', label: 'Orders service', x: 560, y: 150, hue: 'a'},
            links: [{from: 'ta', to: 'sa'}]
        },
        {
            do: 'add',
            node: {id: 'sb', kind: 'service', label: 'Payments service', x: 640, y: 258, hue: 'b'},
            links: [{from: 'tb', to: 'sb'}]
        },
        {
            do: 'add',
            node: {id: 'sc', kind: 'service', label: 'Search service', x: 560, y: 365, hue: 'c'},
            links: [{from: 'tc', to: 'sc'}]
        },
        {do: 'link', link: {from: 'sa', to: 'sb', dashed: true}},
        {do: 'hud', key: 'cost', label: 'Each team', value: 'own code, stack and releases', tone: 'good'},
        {do: 'request', path: ['tc', 'sc'], label: 'release', back: 'shipped'},
    ],
)
const teamTopo: Topology = {
    id: 'team',
    nodes: [
        {id: 'ta', kind: 'client', label: 'Team A', x: 150, y: 150},
        {id: 'tb', kind: 'client', label: 'Team B', x: 150, y: 258},
        {id: 'tc', kind: 'client', label: 'Team C', x: 150, y: 365},
        {id: 'mono', kind: 'service', label: 'Monolith', x: 560, y: 268, size: 1.5, hue: 'b'},
    ],
    links: [
        {from: 'ta', to: 'mono'},
        {from: 'tb', to: 'mono'},
        {from: 'tc', to: 'mono'},
    ],
    events: team.events,
}

const l09: Lesson = {
    id: 'l09-scalability',
    section: S3,
    number: 9,
    title: 'Scalability',
    steps: [
        {
            part: 'What it is',
            title: 'More work for a fair price',
            body: `<p>Load is never constant: seasons, event spikes, daily rhythms, and growth. <strong>Scalability</strong> is a system's ability to handle a growing amount of work <strong>easily and cost-effectively</strong> by adding resources.</p>
<p>Plot work handled against resources added. Ideally the line is straight: double the servers, double the load.</p>`,
            diagram: chart(curves, 1, 'Work handled as servers are added'),
        },
        {
            part: 'What it is',
            title: 'Linear, sub-linear, negative',
            body: `<p>Real systems are usually <strong>sub-linear</strong>: each server adds less than the one before. These measurements (500, 900, 1,500, 2,200 req/s at 1, 2, 4, 8 servers) are ${eff.slice(1).map((e) => pct(e, 0)).join(', ')} efficient.</p>
<p>The worst case is <strong>negative</strong>: coordination overhead outgrows the added capacity, and more servers make it worse.</p>`,
            callout: {
                tone: 'info',
                html: 'The negative curve is illustrative. Efficiency = measured ÷ (servers × 500).'
            },
            diagram: chart(curves, 3, 'Work handled as servers are added'),
        },
        {
            part: 'Vertical',
            title: 'Scale up: a bigger machine',
            body: `<p><strong>Vertical scaling</strong> adds more or better resources to one machine: faster CPU, more memory, bigger disks. Nearly any app benefits with no code changes, and migration is simple.</p>
<p>But there's a hard upper limit, and you reach it fast at internet scale.</p>`,
            diagram: topo(verticalTopo, vertical.ends[0], 'One machine, upgraded'),
        },
        {
            part: 'Vertical',
            title: 'Still one machine',
            body: `<p>A vertically scaled system is <strong>centralised</strong>. When that one machine fails, everything fails. It can't give high availability or fault tolerance.</p>`,
            diagram: topo(verticalTopo, vertical.ends[1], 'One machine, upgraded'),
        },
        {
            part: 'Horizontal',
            title: 'Scale out: more machines',
            body: `<p><strong>Horizontal scaling</strong> adds instances on different machines, behind a load balancer. There's virtually no limit, and you can add or remove machines as load changes.</p>`,
            diagram: topo(horizontalTopo, horizontal.ends[0], 'Instances behind a load balancer'),
        },
        {
            part: 'Horizontal',
            title: 'High availability comes with it',
            body: `<p>Designed correctly, scaling out gives fault tolerance out of the box: one instance dies, the rest keep serving.</p>
<p>The price: not every app ports easily to many instances, and coordination adds complexity.</p>`,
            diagram: topo(horizontalTopo, horizontal.ends[1], 'Instances behind a load balancer'),
        },
        {
            part: 'Team',
            title: 'Team scalability',
            body: `<p>From a developer's view, the work is features, tests and releases, and the resource is engineers. Productivity rises with team size, then falls: crowded meetings, merge conflicts, slow testing, risky big releases.</p>`,
            diagram: topo(teamTopo, team.ends[0], 'Three teams, one code base'),
        },
        {
            part: 'Team',
            title: 'Split into services',
            body: `<p>Modules help, but they still ship together. Separate <strong>services</strong> give each team its own code base, stack and release schedule, talking over loosely coupled network protocols. It isn't free; later sections cover the costs.</p>
<p>The three dimensions are <strong>orthogonal</strong>: a system can scale vertically, horizontally and by team, independently.</p>`,
            diagram: topo(teamTopo, team.ends[1], 'Three teams, one code base'),
        },
        {
            part: 'Team',
            title: 'Vertical vs horizontal',
            body: `<p>Side by side.</p>`,
            callout: {
                tone: 'info',
                html: '<em>Designing Data-Intensive Applications</em> calls these shared-memory and shared-nothing. Its point: a machine twice as big costs more than twice as much and still can’t take twice the load.'
            },
            diagram: table(
                ['', 'Vertical (scale up)', 'Horizontal (scale out)'],
                [
                    ['Limit', '✗ Hard upper limit', '✓ Virtually none'],
                    ['Code changes', '✓ None needed', '✗ Sometimes, once'],
                    ['Availability', '✗ Centralised: one failure stops all', '✓ Fault tolerant if designed right'],
                    ['Complexity', '✓ Low', '✗ Coordination overhead'],
                ],
            ),
        },
        quiz('Your one database server is at 95% CPU and is also your only copy of the data. Which scaling gives you both capacity and availability?', [
            {
                text: 'Vertical: a bigger server',
                why: 'More capacity, but still one machine: one failure takes everything down.'
            },
            {
                text: 'Horizontal: more instances',
                correct: true,
                why: 'Right. More machines add capacity and remove the single point of failure, at the cost of coordination.'
            },
            {
                text: 'Team: more engineers',
                why: 'Team scaling improves productivity, not capacity. The dimensions are independent.'
            },
        ]),
    ],
}

// ── Lecture 10 · Availability ───────────────────────────────────────────
const outages = [
    {id: 'o1', from: 5 * 1440 + 600, mins: 12},
    {id: 'o2', from: 14 * 1440 + 200, mins: 21.2},
    {id: 'o3', from: 23 * 1440 + 900, mins: 10},
]
const downMins = outages.reduce((a, o) => a + o.mins, 0)
const monthStrip: Chart = {
    id: 'month',
    spec: {
        type: 'strip',
        total: MIN_PER_MONTH,
        unit: '30 days, 43,200 minutes',
        ticks: [0, 5, 10, 15, 20, 25, 30].map((d) => ({at: d * 1440, label: `day ${d}`})),
        segments: outages.map((o) => ({
            id: o.id,
            from: o.from,
            to: o.from + o.mins,
            kind: 'down' as const,
            label: `${num(o.mins)} min`
        })),
    },
    events: [
        {do: 'show', ids: ['o1']},
        {do: 'show', ids: ['o2']},
        {do: 'show', ids: ['o3'], say: `${pct((MIN_PER_MONTH - downMins) / MIN_PER_MONTH)} available`, tone: 'good'},
    ],
}

const mtbf = 720
const mttrs = [2, 0.1, 0.072]
const mttrChart: Chart = {
    id: 'mttr',
    spec: {
        type: 'bars',
        categories: ['MTTR 2 h', 'MTTR 6 min', 'MTTR 4.32 min'],
        series: [
            {
                id: 'down',
                label: 'Downtime per year',
                values: mttrs.map((r) => (1 - fromMtbf(mtbf, r)) * 8760),
                labels: mttrs.map((r) => pct(fromMtbf(mtbf, r), 3)),
                tone: 'bad',
            },
        ],
        yLabel: 'Downtime per year (hours)',
    },
    events: [{do: 'show', ids: ['down'], say: 'same failures, faster recovery', tone: 'good'}],
}

const nines = [0.9, 0.99, 0.999, 0.9999, 0.99999]
const ninesChart: Chart = {
    id: 'nines',
    spec: {
        type: 'bars',
        categories: nines.map((a) => pct(a)),
        series: [{
            id: 'yr',
            label: 'per year',
            values: nines.map((a) => downtime(a, MIN_PER_YEAR)),
            labels: nines.map((a) => dur(downtime(a, MIN_PER_YEAR))),
            tone: 'c2'
        }],
        yLabel: 'Allowed downtime per year (minutes, log scale)',
        log: true,
        markers: [{id: 'ha', axis: 'x', at: 1.5, label: 'high availability →', tone: 'good'}],
    },
    events: [{do: 'show', ids: ['yr']}, {
        do: 'show',
        ids: ['ha'],
        say: `99.9%: ${dur(downtime(0.999, 1440))} a day`,
        tone: 'good'
    }],
}

const chain = chapters<TopoEvent>(
    [
        {do: 'request', path: ['w', 'a', 'd'], back: 'ok'},
        {do: 'hud', key: 'tot', label: 'All three needed', value: `${pct(series(0.999, 0.999, 0.999))}`, tone: 'warn'},
    ],
)
const chainTopo: Topology = {
    id: 'chain',
    nodes: [
        {id: 'w', kind: 'server', label: 'Web', x: 200, y: 300, badge: '99.9%'},
        {id: 'a', kind: 'server', label: 'App', x: 430, y: 300, badge: '99.9%'},
        {id: 'd', kind: 'db', label: 'Database', x: 660, y: 300, badge: '99.9%'},
    ],
    links: [
        {from: 'w', to: 'a'},
        {from: 'a', to: 'd'},
    ],
    events: chain.events,
}

const composite = series(0.9999, parallel(0.999, 0.999), 0.9995)
const redundant = chapters<TopoEvent>(
    [
        {do: 'hud', key: 'pair', label: 'Two 99.9% copies', value: pct(parallel(0.999, 0.999)), tone: 'good'},
        {do: 'request', path: ['rlb'], fanout: ['r1', 'r2']},
        {do: 'hud', key: 'tot', label: 'Whole chain', value: pct(composite), tone: 'warn'},
        {do: 'note', id: 'rdb', text: 'single copy caps the result', tone: 'warn'},
    ],
)
const redundantTopo: Topology = {
    id: 'redundant',
    nodes: [
        {id: 'rlb', kind: 'lb', label: 'Load balancer', x: 170, y: 290, badge: '99.99%'},
        {id: 'r1', kind: 'server', label: 'App 1', x: 420, y: 200, badge: '99.9%'},
        {id: 'r2', kind: 'server', label: 'App 2', x: 420, y: 360, badge: '99.9%'},
        {id: 'rdb', kind: 'db', label: 'Database', x: 680, y: 290, badge: '99.95%'},
    ],
    links: [
        {from: 'rlb', to: 'r1'},
        {from: 'rlb', to: 'r2'},
        {from: 'r1', to: 'rdb'},
        {from: 'r2', to: 'rdb'},
    ],
    events: redundant.events,
}

const l10: Lesson = {
    id: 'l10-availability-introduction-and-measurement',
    section: S3,
    number: 10,
    title: 'Availability',
    steps: [
        {
            part: 'Measuring',
            title: 'Uptime over a month',
            body: `<p><strong>Availability</strong> is the fraction of time the service is operational and accessible. The time it works is <strong>uptime</strong>, the rest is <strong>downtime</strong>.</p>
<p>availability = uptime ÷ (uptime + downtime). Three outages this month, ${num(downMins)} minutes in total:</p>`,
            callout: {
                tone: 'info',
                html: 'It arguably matters most to users and the business: while you’re down revenue is zero, and users may not come back. The February 2017 AWS S3 outage hit more than 100,000 sites.'
            },
            diagram: chart(monthStrip, 3, 'One month of a service'),
        },
        {
            part: 'Measuring',
            title: 'MTBF and MTTR',
            body: `<p>To estimate rather than measure: availability = <strong>MTBF ÷ (MTBF + MTTR)</strong>, where MTBF is the mean time between failures and MTTR the mean time to recovery.</p>
<p>The key insight: as MTTR goes toward zero, availability goes toward 100%, <strong>whatever the failure rate</strong>. Here a component fails every ${mtbf} hours. Only the recovery time changes.</p>`,
            diagram: chart(mttrChart, 1, `Failure every ${mtbf} hours, three recovery times`),
        },
        {
            part: 'How many nines',
            title: 'Translate nines into downtime',
            body: `<p>100% leaves no time for maintenance or upgrades, so it's never the target. The instructor reads <strong>high availability</strong> as three nines (99.9%) or more, the standard of the cloud vendors.</p>
<p>Each extra nine cuts the allowed downtime by ten: from ${dur(downtime(0.9, MIN_PER_YEAR))} a year at 90% to ${dur(downtime(0.99999, MIN_PER_YEAR))} at five nines.</p>`,
            callout: {
                tone: 'info',
                html: 'Google’s SRE book: 100% is "the wrong reliability target for basically everything". Users’ own Wi-Fi and devices are far less reliable than that.'
            },
            diagram: chart(ninesChart, 2, 'Allowed downtime per year'),
        },
        {
            part: 'Chains',
            title: 'Components in a chain multiply',
            body: `<p>When every component is needed, their availabilities <strong>multiply</strong>. Three 99.9% parts give ${pct(series(0.999, 0.999, 0.999))}: lower than any one of them.</p>`,
            diagram: topo(chainTopo, chain.ends[0], 'A request needs all three'),
        },
        {
            part: 'Chains',
            title: 'Redundant copies add nines',
            body: `<p>Redundant copies fail together only when <strong>all</strong> fail: two independent 99.9% copies give ${pct(parallel(0.999, 0.999))}.</p>
<p>But the whole chain is only as good as its single copies: ${pct(composite)} here, capped by the load balancer and the database.</p>`,
            callout: {
                tone: 'info',
                html: 'This assumes independent failures. Shared power or one bad deployment breaks that, so these are upper bounds.'
            },
            diagram: topo(redundantTopo, redundant.ends[0], 'Two app servers behind a load balancer'),
        },
        quiz('A component fails about once a month. Which change raises its availability the most?', [
            {
                text: 'Recover in 2 minutes instead of 2 hours',
                correct: true,
                why: 'Right. Availability = MTBF ÷ (MTBF + MTTR): cutting MTTR shrinks every outage, whatever the failure rate.'
            },
            {text: 'Promise 100% in the SLA', why: 'A promise changes nothing; 100% is also never feasible.'},
            {
                text: 'Add a second component in series',
                why: 'Components in series multiply, so availability goes down.'
            },
        ]),
    ],
}

// ── Lecture 11 · Fault Tolerance & High Availability ────────────────────
const spof = chapters<TopoEvent>(
    [{do: 'request', path: ['fc', 'fs', 'fd'], back: 'ok'}],
    [
        {do: 'set', id: 'fs', patch: {status: 'down'}},
        {do: 'request', path: ['fc', 'fs'], fail: true, back: 'error'},
        {do: 'hud', key: 'avail', label: 'While it is down', value: 'nobody is served', tone: 'bad'},
    ],
)
const spofTopo: Topology = {
    id: 'spof',
    nodes: [
        {id: 'fc', kind: 'client', label: 'Users', x: 180, y: 300},
        {id: 'fs', kind: 'server', label: 'The only server', x: 430, y: 300},
        {id: 'fd', kind: 'db', label: 'The only database', x: 680, y: 300},
    ],
    links: [
        {from: 'fc', to: 'fs'},
        {from: 'fs', to: 'fd'},
    ],
    events: spof.events,
}

const detect = chapters<TopoEvent>(
    [
        {do: 'beat', from: 'm1', to: 'mon'},
        {do: 'beat', from: 'm2', to: 'mon'},
        {do: 'beat', from: 'm3', to: 'mon'},
        {do: 'set', id: 'm2', patch: {status: 'down'}},
        {do: 'beat', from: 'm1', to: 'mon'},
        {do: 'beat', from: 'm2', to: 'mon', lost: true},
        {do: 'beat', from: 'm3', to: 'mon'},
        {
            do: 'hud',
            key: 'silence',
            label: 'No heartbeat from server 2',
            value: '15 s: assume it is down',
            tone: 'warn'
        },
    ],
    [
        {do: 'unlink', from: 'mlb', to: 'm2'},
        {do: 'note', id: 'm2', text: 'isolated: no traffic', tone: 'bad'},
        {do: 'request', path: ['mlb'], fanout: ['m1', 'm3']},
    ],
    [
        {do: 'set', id: 'm2', patch: {status: 'up'}},
        {do: 'note', id: 'm2', text: 'restarted in 25 s', tone: 'good'},
        {do: 'link', link: {from: 'mlb', to: 'm2'}},
        {do: 'beat', from: 'm2', to: 'mon'},
        {do: 'request', path: ['mlb'], fanout: ['m1', 'm2', 'm3']},
        {do: 'hud', key: 'silence', label: 'One failure cost', value: '15 s + 25 s = 40 s', tone: 'good'},
        {
            do: 'hud',
            key: 'avail',
            label: 'Failing once a month',
            value: pct(fromMtbf(MIN_PER_MONTH * 60, 40)),
            tone: 'good'
        },
    ],
)
const detectTopo: Topology = {
    id: 'detect',
    nodes: [
        {id: 'mlb', kind: 'lb', label: 'Load balancer', x: 160, y: 262},
        {id: 'm1', kind: 'server', label: 'Server 1', x: 410, y: 150},
        {id: 'm2', kind: 'server', label: 'Server 2', x: 560, y: 262},
        {id: 'm3', kind: 'server', label: 'Server 3', x: 410, y: 372},
        {id: 'mon', kind: 'monitor', label: 'Monitoring', x: 740, y: 262},
    ],
    links: [
        {from: 'mlb', to: 'm1'},
        {from: 'mlb', to: 'm2'},
        {from: 'mlb', to: 'm3'},
        {from: 'm1', to: 'mon', dashed: true},
        {from: 'm2', to: 'mon', dashed: true},
        {from: 'm3', to: 'mon', dashed: true},
    ],
    events: detect.events,
}

const ap = chapters<TopoEvent>(
    [
        {do: 'request', path: ['pc', 'pp'], count: 3, back: 'ok'},
        {do: 'beat', from: 'pp', to: 'ps'},
        {do: 'note', id: 'ps', text: 'follows the primary, takes no traffic'},
    ],
    [
        {do: 'set', id: 'pp', patch: {status: 'down'}},
        {do: 'unlink', from: 'pc', to: 'pp'},
        {do: 'set', id: 'ps', patch: {status: 'up', label: 'New primary'}},
        {do: 'note', id: 'ps', text: 'promoted', tone: 'good'},
        {do: 'link', link: {from: 'pc', to: 'ps'}},
        {do: 'request', path: ['pc', 'ps'], count: 3, back: 'ok'},
    ],
)
const apTopo: Topology = {
    id: 'active-passive',
    nodes: [
        {id: 'pc', kind: 'client', label: 'Users', x: 170, y: 258},
        {id: 'pp', kind: 'server', label: 'Primary', x: 470, y: 175},
        {id: 'ps', kind: 'server', label: 'Replica', x: 470, y: 340, status: 'standby'},
    ],
    links: [
        {from: 'pc', to: 'pp'},
        {from: 'pp', to: 'ps', dashed: true},
    ],
    events: ap.events,
}

const release = chapters<TopoEvent>(
    [
        {do: 'set', id: 'v1', patch: {badge: 'v2'}},
        {do: 'set', id: 'v2', patch: {badge: 'v2'}},
        {do: 'set', id: 'v3', patch: {badge: 'v2'}},
        {do: 'request', path: ['vlb'], fanout: ['v1', 'v2', 'v3'], tone: 'bad'},
        {do: 'hud', key: 'err', label: 'After the v2 release', value: 'errors on every server', tone: 'bad'},
    ],
    [
        {do: 'set', id: 'v1', patch: {badge: 'v1'}},
        {do: 'set', id: 'v2', patch: {badge: 'v1'}},
        {do: 'set', id: 'v3', patch: {badge: 'v1'}},
        {do: 'hud', key: 'err', label: 'Automatic rollback', value: 'back to the stable version', tone: 'good'},
        {do: 'request', path: ['vlb'], fanout: ['v1', 'v2', 'v3'], tone: 'good'},
    ],
)
const releaseTopo: Topology = {
    id: 'release',
    nodes: [
        {id: 'vlb', kind: 'lb', label: 'Load balancer', x: 200, y: 290},
        {id: 'v1', kind: 'server', label: 'Server 1', x: 440, y: 190, badge: 'v1'},
        {id: 'v2', kind: 'server', label: 'Server 2', x: 580, y: 320, badge: 'v1'},
        {id: 'v3', kind: 'server', label: 'Server 3', x: 720, y: 190, badge: 'v1'},
    ],
    links: [
        {from: 'vlb', to: 'v1'},
        {from: 'vlb', to: 'v2'},
        {from: 'vlb', to: 'v3'},
    ],
    events: release.events,
}

const l11: Lesson = {
    id: 'l11-fault-tolerance-and-high-availability',
    section: S3,
    number: 11,
    title: 'Fault tolerance & high availability',
    steps: [
        {
            part: 'What fails',
            title: 'Three sources of failure',
            body: `<p>Better reviews, tests and processes help, but failures will happen anyway. So the way to high availability is <strong>fault tolerance</strong>: staying available despite the failure of some components, maybe at reduced performance, but never entirely down.</p>`,
            diagram: table(
                ['Source', 'Examples'],
                [
                    ['Human error (most common)', 'Faulty config pushed, wrong command or script, an under-tested release'],
                    ['Software error', 'Long garbage collections, out-of-memory, null pointers, segmentation faults'],
                    ['Hardware failure', 'End-of-life servers and disks, power outages, network failures'],
                ],
            ),
        },
        {
            part: 'Prevention',
            title: 'A single point of failure',
            body: `<p>One server, one database. Everything works, until it doesn't.</p>`,
            diagram: topo(spofTopo, spof.ends[0], 'One copy of everything'),
        },
        {
            part: 'Prevention',
            title: 'Tactic 1: remove single points of failure',
            body: `<p>When the only server fails, nobody is served. <strong>Failure prevention</strong> removes every single point of failure with <strong>redundancy</strong>: several instances on different machines, several database replicas.</p>
<p>There is also time redundancy: repeat the request until it succeeds or you give up.</p>`,
            diagram: topo(spofTopo, spof.ends[1], 'One copy of everything'),
        },
        {
            part: 'Detection and recovery',
            title: 'Tactic 2: detect the failure',
            body: `<p>A separate <strong>monitoring service</strong> either sends health checks to each instance or listens for their <strong>heartbeats</strong>. If an instance stays silent for a set time, it's assumed down.</p>
<p>False positives (a long GC makes a healthy host look dead) are acceptable. False negatives, a dead server left in rotation, are not.</p>`,
            diagram: topo(detectTopo, detect.ends[0], 'Three servers and a monitor'),
        },
        {
            part: 'Detection and recovery',
            title: '…and isolate it',
            body: `<p>Stop sending traffic to the failed instance. The others carry the load while it's out.</p>`,
            diagram: topo(detectTopo, detect.ends[1], 'Three servers and a monitor'),
        },
        {
            part: 'Detection and recovery',
            title: 'Tactic 3: recover fast',
            body: `<p>Restart it, assuming the problem goes away, and put it back in rotation. If each failure is detected and fixed faster than users notice, availability stays high whatever the failure rate.</p>
<p>With heartbeats every 5 s, failure declared after 15 s and a 25 s restart, one failure costs 40 s.</p>`,
            diagram: topo(detectTopo, detect.ends[2], 'Three servers and a monitor'),
        },
        {
            part: 'Redundancy styles',
            title: 'Active-passive',
            body: `<p>In <strong>active-passive</strong>, all requests go to one primary. Passive replicas follow it (for example with snapshots of its state) and take no traffic.</p>
<p>It's simple, with a clear leader holding the latest data, but it can't scale traffic: one machine still takes it all.</p>`,
            diagram: topo(apTopo, ap.ends[0], 'One primary, one passive replica'),
        },
        {
            part: 'Redundancy styles',
            title: 'Failover',
            body: `<p>When the primary fails, the replica is promoted and takes the traffic.</p>
<p><strong>Active-active</strong> is the other style: every replica takes requests, as with the load-balanced servers above. It scales traffic, but keeping replicas in sync needs coordination.</p>`,
            callout: {
                tone: 'info',
                html: 'Failover can lose the latest writes if the replica lagged behind. <em>Designing Data-Intensive Applications</em> covers what keeping replicas in sync really costs.'
            },
            diagram: topo(apTopo, ap.ends[1], 'One primary, one passive replica'),
        },
        {
            part: 'Redundancy styles',
            title: 'Roll back a bad release',
            body: `<p>Recovery also means <strong>rolling back</strong>. If a new version causes errors on every server, roll back automatically to the last stable version, rather than let the whole system go down.</p>`,
            diagram: topo(releaseTopo, release.ends[0], 'A release goes out to every server'),
        },
        {
            part: 'Redundancy styles',
            title: 'Back to stable',
            body: `<p>The three tactics together: <strong>prevention</strong> (redundancy), <strong>detection and isolation</strong> (health checks, heartbeats), <strong>recovery</strong> (stop traffic, restart, roll back).</p>`,
            callout: {
                tone: 'info',
                html: 'Google’s SRE book adds phased rollouts and 1% experiments, so a bad release never reaches every server at once.'
            },
            diagram: topo(releaseTopo, release.ends[1], 'A release goes out to every server'),
        },
        quiz('A monitor sometimes marks a healthy server as dead during a long garbage collection. Is that acceptable?', [
            {
                text: 'No, never mark a healthy server dead',
                why: 'A false positive only wastes some capacity or causes an unneeded restart.'
            },
            {
                text: 'Yes; missing a dead server would be far worse',
                correct: true,
                why: 'Right. A false negative leaves a crashed server in rotation, and real requests keep failing.'
            },
            {
                text: 'Only with active-active replication',
                why: 'This is about failure detection, whichever redundancy style you use.'
            },
        ]),
    ],
}

// ── Lecture 12 · SLA, SLO, SLI ──────────────────────────────────────────
const slx = chapters<SortEvent>(
    [...card('x1', 'Below 99.9% monthly availability: 10% service credit', 'sla'), ...card('x2', 'Availability of three nines', 'slo')],
    [
        ...card('x3', '90th percentile response time under 100 ms', 'slo'),
        ...card('x4', '99.94% of requests succeeded last month', 'sli'),
        ...card('x5', 'Resolve issues within 24 to 48 hours', 'slo'),
    ],
)
const slxBoard: Board = {
    id: 'sla-slo-sli',
    inbox: 'Promises about a service',
    bins: [
        {id: 'sla', label: 'SLA', hint: 'Contract, with penalties'},
        {id: 'slo', label: 'SLO', hint: 'A target for one quality'},
        {id: 'sli', label: 'SLI', hint: 'What we actually measured'},
    ],
    events: slx.events,
}

const total = 10000
const ok = 9994
const sli = chapters<TopoEvent>([
    {do: 'hud', key: 'slo', label: 'SLO: availability', value: '99.9%'},
    {do: 'request', path: ['sc', 'ss'], count: 4, back: '200'},
    {do: 'request', path: ['sc', 'ss'], fail: true, back: '500'},
    {do: 'request', path: ['sc', 'ss'], count: 3, back: '200'},
    {do: 'hud', key: 'n', label: 'Requests this month', value: `${num(ok)} of ${num(total)} ok`},
    {do: 'hud', key: 'sli', label: 'SLI', value: pct(ok / total), tone: 'good'},
    {do: 'note', id: 'ss', text: 'SLI ≥ SLO: objective met', tone: 'good'},
])
const sliTopo: Topology = {
    id: 'sli',
    nodes: [
        {id: 'sc', kind: 'client', label: 'Users', x: 220, y: 300},
        {id: 'ss', kind: 'service', label: 'Our service', x: 600, y: 300, hue: 'a'},
    ],
    links: [{from: 'sc', to: 'ss'}],
    events: sli.events,
}

const ext = downtime(0.999, MIN_PER_MONTH)
const int = downtime(0.9999, MIN_PER_MONTH)
const budget: Chart = {
    id: 'budget',
    spec: {
        type: 'budget',
        unit: 'min',
        budgets: [
            {id: 'ext', label: 'External SLA 99.9%', amount: ext},
            {id: 'int', label: 'Internal SLO 99.99%', amount: int},
        ],
        burns: [{id: 'outage', label: '30-minute outage', amount: 30}],
    },
    events: [
        {do: 'show', ids: ['ext', 'int']},
        {do: 'show', ids: ['outage'], say: 'no penalty, but investigate', tone: 'warn'},
    ],
}

const l12: Lesson = {
    id: 'l12-sla-slo-sli',
    section: S3,
    number: 12,
    title: 'SLA, SLO, SLI',
    steps: [
        {
            part: 'Three terms',
            title: 'Contract and targets',
            body: `<p>An <strong>SLA</strong> is a legal contract with users: promises on availability, performance, durability and response to failures, plus penalties if they're broken. Business and legal teams write it.</p>
<p>An <strong>SLO</strong> is one target for one quality attribute. Engineers and architects write SLOs, and the SLA bundles them.</p>`,
            diagram: sort(slxBoard, slx.ends[0], 'Which kind of promise is it?'),
        },
        {
            part: 'Three terms',
            title: 'And the measurement',
            body: `<p>An <strong>SLI</strong> is the measured number that shows whether you meet an SLO, taken from monitoring or logs.</p>
<p>Quick test from Google's SRE book: if missing it has no explicit consequence, it's an SLO, not an SLA.</p>`,
            diagram: sort(slxBoard, slx.ends[1], 'Which kind of promise is it?'),
        },
        {
            part: 'Measuring',
            title: 'Computing an SLI',
            body: `<p>The availability SLI is the ratio of successful requests. This month: ${num(ok)} of ${num(total)}, so <strong>${pct(ok / total)}</strong>, above the 99.9% objective.</p>
<p>That's why quality attributes had to be measurable in section 2: without an indicator you can't show you meet the objective, or the contract.</p>`,
            diagram: topo(sliTopo, sli.ends[0], 'Successful requests over a month'),
        },
        {
            part: 'Choosing SLOs',
            title: 'Keep a budget for error',
            body: `<p>Don't promise everything you can deliver. A common pattern is a looser external objective than the internal one: <strong>99.9%</strong> in the SLA, <strong>99.99%</strong> internally.</p>
<p>In a 30-day month that's ${num(ext)} minutes and ${num(int)} minutes of allowed downtime.</p>`,
            diagram: chart(budget, 1, 'Allowed downtime in a 30-day month'),
        },
        {
            part: 'Choosing SLOs',
            title: 'A 30-minute outage',
            body: `<p>The outage uses ${num(30)} minutes of both budgets. The SLA still has <strong>${num(ext - 30)} minutes</strong> left: nobody gets a refund. The internal SLO is overspent by <strong>${num(30 - int)} minutes</strong>, so engineers investigate.</p>`,
            callout: {
                tone: 'info',
                html: 'SRE calls this an <strong>error budget</strong>: features and risks spend it, and while it isn’t overspent the team keeps launching.'
            },
            diagram: chart(budget, 2, 'Allowed downtime in a 30-day month'),
        },
        {
            part: 'Choosing SLOs',
            title: 'Four rules for SLOs',
            body: `<p>The lecture's four considerations.</p>`,
            diagram: table(
                ['Rule', 'In practice'],
                [
                    ['Start from what users care about', 'Pick user-facing metrics, then the indicators that track them'],
                    ['Fewer is better', 'A few SLOs can be prioritised; the architecture is built around them'],
                    ['Be realistic, keep an error budget', 'Promise less than you can do; external looser than internal'],
                    ['Have a recovery plan', 'Alerts, automatic failover, restarts, rollbacks, autoscaling and handbooks'],
                ],
            ),
        },
        quiz('Your service can reach 99.999%. What should the SLA promise?', [
            {
                text: '99.999%: promise what you can do',
                why: 'Then any bad month costs penalties, and you have no error budget for the unexpected.'
            },
            {
                text: 'Less, e.g. 99.9%, while aiming higher internally',
                correct: true,
                why: 'Right. A lower external promise saves cost and leaves room for the unexpected.'
            },
            {
                text: 'Nothing: SLAs are optional',
                why: 'Paying external users almost always get an SLA, and even without one you still need SLOs.'
            },
        ]),
    ],
}

// ── Lecture 13 · Real World SLA Examples ────────────────────────────────
const bill = 4000
const outageMins = 90
const realUptime = (MIN_PER_MONTH - outageMins) / MIN_PER_MONTH
const credit: Chart = {
    id: 'credit',
    spec: {
        type: 'strip',
        total: MIN_PER_MONTH,
        unit: '30 days, 43,200 minutes · fictional vendor, 99.9% SLA',
        ticks: [0, 5, 10, 15, 20, 25, 30].map((d) => ({at: d * 1440, label: `day ${d}`})),
        segments: [{
            id: 'big',
            from: 17 * 1440,
            to: 17 * 1440 + outageMins,
            kind: 'down',
            label: `${outageMins} min outage`
        }],
    },
    events: [
        {do: 'show', ids: ['big'], say: `${pct(realUptime)} < 99.9%`, tone: 'bad'},
        {do: 'show', ids: [], say: `10% credit = $${num(bill * 0.1)} of $${num(bill)}`, tone: 'warn'},
    ],
}

const dep = chapters<TopoEvent>(
    [
        {do: 'request', path: ['dc', 'da', 'dv1'], back: 'ok'},
        {do: 'hud', key: 'cap', label: 'Your availability ceiling', value: '99.9%', tone: 'warn'},
    ],
    [
        {
            do: 'add',
            node: {id: 'dv2', kind: 'vendor', label: 'Provider · region 2', x: 680, y: 370, badge: '99.9%'},
            links: [{from: 'da', to: 'dv2'}]
        },
        {do: 'request', path: ['dc', 'da'], fanout: ['dv1', 'dv2']},
        {do: 'hud', key: 'cap', label: 'Two independent regions', value: pct(parallel(0.999, 0.999)), tone: 'good'},
    ],
)
const depTopo: Topology = {
    id: 'dependency',
    nodes: [
        {id: 'dc', kind: 'client', label: 'Users', x: 150, y: 290},
        {id: 'da', kind: 'service', label: 'Our app', x: 400, y: 290, hue: 'a'},
        {id: 'dv1', kind: 'vendor', label: 'Provider · region 1', x: 680, y: 200, badge: '99.9%'},
    ],
    links: [
        {from: 'dc', to: 'da'},
        {from: 'da', to: 'dv1'},
    ],
    events: dep.events,
}

const l13: Lesson = {
    id: 'l13-real-world-sla-examples-from-the-industry',
    section: S3,
    number: 13,
    title: 'Real-world SLAs',
    steps: [
        {
            part: 'Reading an SLA',
            title: 'What to check in a vendor SLA',
            body: `<p>Lecture 13 is a list of links to the published SLAs of AWS, Google Cloud, Azure, GitHub Enterprise and Atlassian. Read them with the vocabulary from lecture 12.</p>`,
            diagram: table(
                ['Check', 'Why'],
                [
                    ['Promised availability and period', '99.9% per month is not 99.9% per year'],
                    ['How downtime is defined', 'Maintenance, customer-caused problems and force majeure are often excluded'],
                    ['The remedy', 'Usually a tiered service credit you must claim, not compensation'],
                    ['The scope', 'Per service, per region or per account'],
                ],
            ),
        },
        {
            part: 'Reading an SLA',
            title: 'A missed SLA in numbers',
            body: `<p>A fictional vendor promises 99.9% a month and credits 10% of the bill below that. A ${outageMins}-minute outage gives ${pct(realUptime)} uptime.</p>
<p>You get <strong>$${num(bill * 0.1)}</strong> back on a $${num(bill)} bill. That doesn't repay an afternoon of lost sales: <strong>an SLA is not a substitute for fault tolerance</strong>.</p>`,
            diagram: chart(credit, 2, 'One month with a vendor outage'),
        },
        {
            part: 'Your design',
            title: 'A vendor caps your availability',
            body: `<p>If your request path needs a provider's service, your availability can't exceed its promise.</p>`,
            diagram: topo(depTopo, dep.ends[0], 'Our app depends on a provider'),
        },
        {
            part: 'Your design',
            title: 'Unless you add redundancy',
            body: `<p>Redundancy across zones, regions or providers lifts the ceiling: two independent 99.9% regions give ${pct(parallel(0.999, 0.999))}, assuming they really fail independently.</p>`,
            diagram: topo(depTopo, dep.ends[1], 'Our app depends on a provider'),
        },
        quiz('Your payment provider promises 99.95% and pays a 10% credit when it misses. Is that enough for a 99.99% checkout?', [
            {
                text: 'Yes, the credit covers the gap',
                why: 'A credit repays part of the bill, not your lost sales, and doesn’t change the downtime.'
            },
            {
                text: 'No: checkout can’t exceed 99.95% unless you add redundancy',
                correct: true,
                why: 'Right. A dependency in series caps you; a second provider or region is the way past it.'
            },
            {
                text: 'Yes, if you write 99.99% in your own SLA',
                why: 'Writing a number down doesn’t change what the system can deliver.'
            },
        ]),
    ],
}

export const section3 = {
    id: S3,
    title: 'Quality attributes',
    short: 'Section 3',
    lessons: [l08, l09, l10, l11, l12, l13]
}
