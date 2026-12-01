import {MIN_PER_YEAR, pct} from '../numbers'
import type {Board, Chart, Lesson, SeqEvent, Sequence, SortEvent, TopoEvent, Topology} from '../types'
import {card, chapters, chart, quiz, seq, sort, table, topo} from './build'

const S2 = 's02-requirements-and-drivers'

// ── Lecture 3 · Introduction to System Design & Architectural Drivers ────
const drivers = chapters<SortEvent>(
    card('r1', 'When a rider logs in, show drivers within 5 miles', 'feat'),
    [...card('r2', '99% of matches found in under 2 seconds', 'qa'), ...card('r3', 'Available 99.9% of the time', 'qa')],
    [
        ...card('r4', 'Launch in 4 months with three engineers', 'con'),
        ...card('r5', "Use the company's billing provider", 'con'),
        ...card('r6', 'When the ride ends, charge the rider and pay the driver minus fee', 'feat'),
    ],
    [
        {do: 'flag', id: 'r2', tone: 'good'},
        {do: 'flag', id: 'r3', tone: 'good'},
    ],
)
const driversBoard: Board = {
    id: 'drivers',
    inbox: 'Requirements for the hitchhiking service',
    bins: [
        {id: 'feat', label: 'Features', hint: 'What does the system do?'},
        {id: 'qa', label: 'Quality attributes', hint: 'How well does it do it?'},
        {id: 'con', label: 'Constraints', hint: 'What is already decided?'},
    ],
    events: drivers.events,
}

const l03: Lesson = {
    id: 'l03-introduction-to-system-design-and-architectural-drivers',
    section: S2,
    number: 3,
    title: 'Architectural drivers',
    steps: [
        {
            part: 'Why it is hard',
            title: 'A one-line brief',
            body: `<p>For a method you know the input, the output and the language. For "ride sharing for millions of users a day" the <strong>scope</strong> is huge, and the request is <strong>ambiguous</strong>: it comes from a client who knows the problem, not the solution.</p>
<p>So gathering requirements is already part of the solution. Each good question removes a large part of the design space.</p>`,
            callout: {
                tone: 'info',
                html: 'The brief: <em>a service where people join drivers who are already driving a route, and pay a fee.</em>',
            },
            diagram: table(
                ['Clarifying question', 'Why the answer changes the design'],
                [
                    ['Real time, or booked in advance?', 'Real time needs fast matching and live location; booking is a scheduling problem'],
                    ['Mobile, desktop or both?', 'Clients, APIs and notifications differ'],
                    ['Do payments go through us?', 'Payments, fraud, refunds and regulation become ours, or not'],
                ],
                'Getting it wrong is expensive: many engineers for months, hardware and licences bought upfront, contracts, and reputation. So requirements must be right upfront.',
            ),
        },
        {
            part: 'Three drivers',
            title: 'Features: what the system does',
            body: `<p>Requirements come in three kinds, the <strong>architectural drivers</strong>. Together they steer the design from infinitely many possible systems to one.</p>
<p>A <strong>feature</strong> (functional requirement) treats the system as a black box: an input or event goes in, an outcome comes out.</p>`,
            diagram: sort(driversBoard, drivers.ends[0], 'Sort each requirement into a driver'),
        },
        {
            part: 'Three drivers',
            title: 'Quality attributes: how well it does it',
            body: `<p>A <strong>quality attribute</strong> (non-functional requirement) says how well the system does something: how fast, how available, how easy to deploy.</p>
<p>Notice both cards carry a number. That is what makes them testable.</p>`,
            diagram: sort(driversBoard, drivers.ends[1], 'Sort each requirement into a driver'),
        },
        {
            part: 'Three drivers',
            title: 'Constraints: already decided',
            body: `<p>A <strong>constraint</strong> is a decision already made for you: a deadline, a team size, a mandated provider. It narrows and shifts your choices.</p>
<p>The last card is a second feature: it describes behaviour, not quality or a limit.</p>`,
            diagram: sort(driversBoard, drivers.ends[2], 'Sort each requirement into a driver'),
        },
        {
            part: 'Three drivers',
            title: 'Which drivers decide the architecture?',
            body: `<p>"Any architecture can achieve any feature." Features matter, but they don't separate one design from another.</p>
<p><strong>Quality attributes do.</strong> Speed, scale and availability differ between architectures, so they are what the architecture is built around. Constraints then narrow the options that remain.</p>`,
            callout: {tone: 'good', html: 'The highlighted cards are the ones that will shape the design most.'},
            diagram: sort(driversBoard, drivers.ends[3], 'Sort each requirement into a driver'),
        },
        quiz('A client asks: "Riders must see a matched driver within 2 seconds for 99% of requests." What is this?', [
            {text: 'A feature', why: 'A feature says what happens (show a match). This says how fast it must happen.'},
            {
                text: 'A quality attribute',
                correct: true,
                why: 'Right. It is a performance requirement with a metric, a target and a percentile.'
            },
            {
                text: 'A constraint',
                why: 'Nothing here is a decision already made for you, like a deadline or a mandated vendor.'
            },
        ]),
    ],
}

// ── Lecture 4 · Feature Requirements, Step by Step ─────────────────────
const useCases = chapters<SortEvent>(
    [],
    [
        ...card('u1', 'Driver registers', 'driver'),
        ...card('u2', 'Rider registers', 'rider'),
        ...card('u3', 'Driver logs in', 'driver'),
        ...card('u4', 'Rider logs in', 'rider'),
    ],
    [...card('u5', 'Successful match and ride', 'both'), ...card('u6', 'Unsuccessful match (no driver found)', 'both')],
)
const useCaseBoard: Board = {
    id: 'use-cases',
    inbox: 'Use cases',
    bins: [
        {id: 'driver', label: 'Driver', hint: 'Actor 1'},
        {id: 'rider', label: 'Rider', hint: 'Actor 2'},
        {id: 'both', label: 'Driver and rider', hint: 'Both actors take part'},
    ],
    events: useCases.events,
}

const ride = chapters<SeqEvent>(
    [
        {do: 'msg', from: 'driver', to: 'sys', label: 'On my route, ready for riders', api: 'POST /routes'},
        {do: 'msg', from: 'rider', to: 'sys', label: 'Need a ride: origin, destination', api: 'POST /ride-requests'},
        {do: 'self', on: 'sys', label: 'Match found'},
    ],
    [
        {do: 'msg', from: 'sys', to: 'driver', label: 'Pick up the rider', reply: true},
        {do: 'msg', from: 'sys', to: 'rider', label: 'Driver on the way', reply: true},
        {do: 'msg', from: 'driver', to: 'sys', label: 'Start ride', api: 'POST /rides/{id}/start'},
        {do: 'msg', from: 'sys', to: 'rider', label: 'Ride started', reply: true},
    ],
    [
        {do: 'msg', from: 'driver', to: 'sys', label: 'Ride finished', api: 'POST /rides/{id}/finish'},
        {do: 'self', on: 'sys', label: 'Charge rider, receipt, credit driver minus fee'},
        {do: 'msg', from: 'sys', to: 'driver', label: 'Credit notice', reply: true},
    ],
    [{do: 'apis'}],
)
const rideSeq: Sequence = {
    id: 'ride',
    lifelines: [
        {id: 'driver', label: 'Driver', kind: 'actor'},
        {id: 'sys', label: 'System', kind: 'system'},
        {id: 'rider', label: 'Rider', kind: 'actor'},
    ],
    events: ride.events,
}

const l04: Lesson = {
    id: 'l04-feature-requirements-step-by-step-process',
    section: S2,
    number: 4,
    title: 'Feature requirements, step by step',
    steps: [
        {
            part: 'Actors and use cases',
            title: 'Step 1: find the actors',
            body: `<p>A plain list of features works for tiny systems and forgets details in big ones. The formal way has three steps, and the first is to name every <strong>actor</strong>: each kind of user or external party.</p>
<p>The hitchhiking service has two: drivers and riders. Miss an actor and you miss every one of their use cases.</p>`,
            diagram: sort(useCaseBoard, useCases.ends[0], 'One column per actor'),
        },
        {
            part: 'Actors and use cases',
            title: 'Step 2: describe the use cases',
            body: `<p>A <strong>use case</strong> is a situation where an actor uses the system to reach a goal. Start with the obvious ones: each actor registers and logs in.</p>`,
            diagram: sort(useCaseBoard, useCases.ends[1], 'Use cases per actor'),
        },
        {
            part: 'Actors and use cases',
            title: 'Include the unhappy paths',
            body: `<p>The core use case involves both actors: a successful match and ride. Add the failure too: <strong>no driver found</strong>. Unhappy paths are use cases, and they need their own flows.</p>`,
            diagram: sort(useCaseBoard, useCases.ends[2], 'Use cases per actor'),
        },
        {
            part: 'Flow of events',
            title: 'Step 3: expand a use case into a flow',
            body: `<p>Each use case becomes a <strong>flow of events</strong>, drawn as a sequence diagram. Each entity is a vertical line and time runs from top to bottom.</p>
<p>A solid arrow is a call. Write the data on it ("origin, destination"), because you'll need it later.</p>`,
            diagram: seq(rideSeq, ride.ends[0], 'Successful match and ride'),
        },
        {
            part: 'Flow of events',
            title: 'Responses are dashed',
            body: `<p>The system answers both actors: dashed arrows are responses. Then the driver starts the ride and the rider is told.</p>`,
            diagram: seq(rideSeq, ride.ends[1], 'Successful match and ride'),
        },
        {
            part: 'Flow of events',
            title: 'Finishing the ride',
            body: `<p>When the driver finishes, the system charges the rider, sends a receipt and credits the driver minus the service fee. That is work inside the system, drawn on its own lifeline.</p>`,
            diagram: seq(rideSeq, ride.ends[2], 'Successful match and ride'),
        },
        {
            part: 'Flow of events',
            title: 'Every arrow is an API call',
            body: `<p>The side benefit: every interaction between an actor and the system is an <strong>API call</strong>, and the data on the arrow is its arguments.</p>
<p>A good flow is a first draft of the API. The endpoint names here are only an example.</p>`,
            callout: {
                tone: 'info',
                html: 'Sequence diagrams come from UML. The industry uses UML loosely: aim for clear, not formal.'
            },
            diagram: seq(rideSeq, ride.ends[3], 'Successful match and ride'),
        },
        quiz('You listed use cases for drivers and riders, but forgot that support agents can refund rides. What went wrong?', [
            {
                text: 'A use case was described too briefly',
                why: 'The problem is earlier: the person who would have those use cases was never listed.'
            },
            {
                text: 'An actor was missed in step 1',
                correct: true,
                why: 'Right. Skip an actor and you miss every one of their use cases.'
            },
            {
                text: 'The sequence diagram had no replies',
                why: 'Replies matter, but they would not reveal a whole missing kind of user.'
            },
        ]),
    ],
}

// ── Lecture 5 · Quality Attributes Requirements ─────────────────────────
const measurable = chapters<SortEvent>(
    [
        {do: 'deal', id: 'v1', text: 'The checkout must be fast'},
        {do: 'flag', id: 'v1', tone: 'bad'},
        {do: 'rewrite', id: 'v1', text: '95% of checkouts confirm within 800 ms at 200 requests/s', tone: 'good'},
    ],
    [
        {do: 'drop', id: 'v1', bin: 'perf'},
        {do: 'deal', id: 'v2', text: 'The store should always be up'},
        {do: 'flag', id: 'v2', tone: 'bad'},
        {do: 'rewrite', id: 'v2', text: 'The online store is up at least 99.9% of the time', tone: 'good'},
        {do: 'drop', id: 'v2', bin: 'avail'},
        {do: 'deal', id: 'v3', text: 'We should release often'},
        {do: 'flag', id: 'v3', tone: 'bad'},
        {do: 'rewrite', id: 'v3', text: 'The team can deploy a new version at least twice a week', tone: 'good'},
        {do: 'drop', id: 'v3', bin: 'deploy'},
    ],
)
const measurableBoard: Board = {
    id: 'measurable',
    inbox: 'Quality attribute, as the client said it',
    bins: [
        {id: 'perf', label: 'Performance', hint: 'One feature: checkout'},
        {id: 'avail', label: 'Availability', hint: 'The whole system'},
        {id: 'deploy', label: 'Deployability', hint: 'For the dev team'},
    ],
    events: measurable.events,
}

const RTT = 180
const latency = chapters<SeqEvent>(
    [
        {do: 'msg', from: 'browser', to: 'dns', label: 'DNS: where is shop.example?', ms: RTT / 2},
        {do: 'msg', from: 'dns', to: 'browser', label: 'IP address', reply: true, ms: RTT / 2},
        {do: 'msg', from: 'browser', to: 'server', label: 'TCP SYN', ms: RTT / 2},
        {do: 'msg', from: 'server', to: 'browser', label: 'SYN-ACK', reply: true, ms: RTT / 2},
    ],
    [
        {do: 'msg', from: 'browser', to: 'server', label: 'TLS 1.3 ClientHello', ms: RTT / 2},
        {do: 'msg', from: 'server', to: 'browser', label: 'ServerHello … Finished', reply: true, ms: RTT / 2},
        {do: 'msg', from: 'browser', to: 'server', label: 'GET /checkout', ms: RTT / 2},
        {do: 'msg', from: 'server', to: 'browser', label: '200 OK', reply: true, ms: RTT / 2},
        {do: 'note', text: `4 round trips × ${RTT} ms = ${4 * RTT} ms, before any server work`, tone: 'bad'},
    ],
)
const latencySeq: Sequence = {
    id: 'latency',
    lifelines: [
        {id: 'browser', label: 'Browser · South America', kind: 'client'},
        {id: 'dns', label: 'DNS', kind: 'server'},
        {id: 'server', label: 'Server · US East', kind: 'server'},
    ],
    events: latency.events,
    clock: {label: 'Page load', goal: 500},
}

const maintMinutesPerYear = 52 * 30
const maintChart: Chart = {
    id: 'maintenance',
    spec: {
        type: 'strip',
        total: MIN_PER_YEAR,
        unit: 'One year, 525,600 minutes',
        ticks: ['Jan', 'Mar', 'May', 'Jul', 'Sep', 'Nov'].map((m, i) => ({at: (i * 2 * MIN_PER_YEAR) / 12, label: m})),
        segments: Array.from({length: 52}, (_, w) => ({
            id: `w${w}`,
            from: (w * MIN_PER_YEAR) / 52,
            to: (w * MIN_PER_YEAR) / 52 + 30,
            kind: 'maint' as const,
        })),
    },
    events: [
        {
            do: 'show',
            ids: Array.from({length: 52}, (_, w) => `w${w}`),
            say: `${pct((MIN_PER_YEAR - maintMinutesPerYear) / MIN_PER_YEAR)} at best`,
            tone: 'warn',
        },
    ],
}

const l05: Lesson = {
    id: 'l05-system-quality-attributes-requirements',
    section: S2,
    number: 5,
    title: 'Quality attribute requirements',
    steps: [
        {
            part: 'Measurable',
            title: 'Rule 1: measurable and testable',
            body: `<p>"The checkout must be fast" can't be verified. Is 800 ms fast? Without a measure we can't tell whether the system performs well or poorly.</p>
<p>Give a <strong>metric</strong>, a <strong>target</strong> and the <strong>conditions</strong>: percentile, load, time window.</p>`,
            diagram: sort(measurableBoard, measurable.ends[0], 'Vague → measurable'),
        },
        {
            part: 'Measurable',
            title: 'Every dimension, every stakeholder',
            body: `<p>A quality attribute can tie to one feature (checkout) or to the whole system (availability). It must satisfy <strong>all stakeholders</strong>, not only the client: developers care about deployability, operators about maintainability.</p>
<p>Systems are mostly redesigned because they are too slow, don't scale or are hard to maintain, not because a feature is missing.</p>`,
            diagram: sort(measurableBoard, measurable.ends[1], 'Vague → measurable'),
        },
        {
            part: 'Trade-offs and feasibility',
            title: 'Rule 3: is it feasible? (1/2)',
            body: `<p>A client in South America wants every page in <strong>under 500 ms</strong>, from servers in US East, ${RTT} ms away round trip.</p>
<p>Each step costs a round trip before any of our code runs. Watch the clock: DNS, then the TCP handshake.</p>`,
            diagram: seq(latencySeq, latency.ends[0], 'Lower bound for one page load'),
        },
        {
            part: 'Trade-offs and feasibility',
            title: 'Rule 3: is it feasible? (2/2)',
            body: `<p>TLS and the request itself add two more round trips: <strong>${4 * RTT} ms</strong> before the server does any work. No code beats the network.</p>
<p>To fit 500 ms in 4 round trips, the round trip must be at most <strong>${500 / 4} ms</strong>. Call it out early, or move servers closer.</p>`,
            callout: {
                tone: 'info',
                html: `With TLS 1.2 (two round trips for the handshake) it is ${5 * RTT} ms. This is a simplified lower bound: connection reuse, TLS resumption and HTTP/3 make real repeat loads cheaper.`,
            },
            diagram: seq(latencySeq, latency.ends[1], 'Lower bound for one page load'),
        },
        {
            part: 'Trade-offs and feasibility',
            title: '"100% availability" is never feasible',
            body: `<p>Hardware, networks and software fail, and upgrades need downtime. Even with <strong>zero failures</strong>, one 30-minute maintenance window a week costs ${maintMinutesPerYear.toLocaleString('en-US')} minutes a year.</p>
<p>Rule 2 applies too: no architecture has every quality. Some contradict each other (a login under a second versus the round trips TLS adds), so the architect prioritises by business need.</p>`,
            diagram: chart(maintChart, 1, 'A year with weekly 30-minute maintenance and nothing else'),
        },
        quiz('Which requirement is written well?', [
            {
                text: 'Search must feel instant',
                why: '"Feel instant" has no metric and no target, so no test can prove it.'
            },
            {
                text: 'Search returns results within 300 ms for 95% of requests at 1,000 requests/s',
                correct: true,
                why: 'Right: a metric, a target, a percentile and the load it applies to.'
            },
            {text: 'Search should be as fast as possible', why: '"As fast as possible" can never be confirmed as met.'},
        ]),
    ],
}

// ── Lecture 6 · System Constraints ─────────────────────────────────────
const types = chapters<SortEvent>(
    [...card('k1', 'Must run in our own data centres', 'tech'), ...card('k2', 'Must support old browsers and low-end phones', 'tech')],
    [...card('k3', 'Launch in 4 months with a team of three', 'biz'), ...card('k4', 'Use our existing billing and fraud providers', 'biz')],
    [...card('k5', 'Patient records in the US: HIPAA', 'legal'), ...card('k6', "EU users' personal data: GDPR retention", 'legal')],
)
const typesBoard: Board = {
    id: 'constraint-types',
    inbox: 'Constraints for a new service',
    bins: [
        {id: 'tech', label: 'Technical', hint: 'Vendors, languages, platforms'},
        {id: 'biz', label: 'Business', hint: 'Budget, deadline, team, partners'},
        {id: 'legal', label: 'Legal', hint: 'Country and industry rules'},
    ],
    events: types.events,
}

const real = chapters<SortEvent>([
    ...card('n1', 'GDPR applies to our EU users', 'real'),
    ...card('n2', 'Launch date in 4 months', 'neg'),
    ...card('n3', 'Must use vendor X database', 'neg'),
    ...card('n4', 'HIPAA applies to our patient data', 'real'),
])
const realBoard: Board = {
    id: 'real-or-not',
    inbox: 'Before accepting a constraint, ask: is it real?',
    bins: [
        {id: 'real', label: 'Real', hint: 'Laws and regulations'},
        {id: 'neg', label: 'Worth questioning', hint: 'Deadlines, budgets, vendor lock-in'},
    ],
    events: real.events,
}

const adapter = chapters<TopoEvent>(
    [
        {do: 'request', path: ['app', 'vA'], label: 'vendorA.charge()', back: 'ok'},
        {do: 'note', id: 'app', text: 'vendor API calls all over the code', tone: 'bad'},
    ],
    [
        {do: 'unlink', from: 'app', to: 'vA'},
        {do: 'unnote', id: 'app'},
        {
            do: 'add',
            node: {id: 'ad', kind: 'adapter', label: 'Payment adapter', x: 430, y: 250},
            links: [{from: 'app', to: 'ad'}, {from: 'ad', to: 'vA'}]
        },
        {do: 'note', id: 'ad', text: 'only this box knows the vendor', tone: 'good'},
        {do: 'request', path: ['app', 'ad', 'vA'], label: 'pay()', back: 'ok'},
    ],
    [
        {do: 'add', node: {id: 'vB', kind: 'vendor', label: 'Provider B', x: 700, y: 320}},
        {do: 'unlink', from: 'ad', to: 'vA'},
        {do: 'link', link: {from: 'ad', to: 'vB'}},
        {do: 'remove', id: 'vA'},
        {do: 'note', id: 'app', text: 'unchanged', tone: 'good'},
        {do: 'request', path: ['app', 'ad', 'vB'], label: 'pay()', back: 'ok'},
    ],
)
const adapterTopo: Topology = {
    id: 'adapter',
    nodes: [
        {id: 'app', kind: 'service', label: 'Our app', x: 170, y: 250, hue: 'a'},
        {id: 'vA', kind: 'vendor', label: 'Provider A (mandated)', x: 700, y: 180},
    ],
    links: [{from: 'app', to: 'vA'}],
    events: adapter.events,
}

const l06: Lesson = {
    id: 'l06-system-constraints-in-software-architecture',
    section: S2,
    number: 6,
    title: 'System constraints',
    steps: [
        {
            part: 'Three types',
            title: 'Technical constraints',
            body: `<p>A <strong>constraint</strong> is a decision already made for you, fully or partially. Quality attributes allow trade-offs; constraints usually don't. They are the pillars of the architecture, and can even make the job easier.</p>
<p>Technical ones look like implementation details but limit the architecture. On your own data centres, cloud features like autoscaling or functions as a service are unavailable or need extra work.</p>`,
            diagram: sort(typesBoard, types.ends[0], 'Where does each constraint come from?'),
        },
        {
            part: 'Three types',
            title: 'Business constraints',
            body: `<p>Budget, deadline and team size change the patterns you can pick: a start-up with three engineers chooses differently from a large organisation with many teams.</p>
<p>Mandated third parties (billing, shipping, banks, fraud detection) bring their APIs and paradigms into your design.</p>`,
            diagram: sort(typesBoard, types.ends[1], 'Where does each constraint come from?'),
        },
        {
            part: 'Three types',
            title: 'Legal constraints',
            body: `<p>Laws depend on the country and the industry: <strong>HIPAA</strong> governs who may access US medical data and how it is secured. <strong>GDPR</strong> limits what personal data may be collected, stored and shared, and for how long.</p>`,
            callout: {
                tone: 'info',
                html: 'HIPAA applies to covered entities and their business associates, not every system that touches health data. Check with legal experts for your case.'
            },
            diagram: sort(typesBoard, types.ends[2], 'Where does each constraint come from?'),
        },
        {
            part: 'Two considerations',
            title: 'Real, or self-imposed?',
            body: `<p>Don't take a constraint lightly. Laws leave little room. A deadline or budget may be stretched, and a vendor lock-in may be a chance to explore better options.</p>
<p>Once accepted, a constraint is hard to back away from. If it turns out not to be real, the architecture built around it may stop making sense.</p>`,
            diagram: sort(realBoard, real.ends[0], 'Real or worth questioning?'),
        },
        {
            part: 'Two considerations',
            title: 'Tight coupling to a mandated vendor',
            body: `<p>Suppose the vendor really is mandated. The easy route calls its API from everywhere in the app. That works today.</p>`,
            diagram: topo(adapterTopo, adapter.ends[0], 'Our app and a mandated payment provider'),
        },
        {
            part: 'Two considerations',
            title: 'Leave room to move away',
            body: `<p>Put the provider behind <strong>your own interface</strong>: an adapter. The app calls <code>pay()</code>; only the adapter knows the vendor's API.</p>`,
            diagram: topo(adapterTopo, adapter.ends[1], 'Our app and a mandated payment provider'),
        },
        {
            part: 'Two considerations',
            title: 'The constraint goes away',
            body: `<p>A year later the mandate ends and a better provider appears. Only the adapter changes. The rest of the system doesn't notice: a small change instead of a rewrite.</p>`,
            diagram: topo(adapterTopo, adapter.ends[2], 'Our app and a mandated payment provider'),
        },
        quiz('Your company must use one specific payment provider. What does the lecture recommend?', [
            {
                text: 'Call its API directly from every service that takes payments',
                why: 'That couples the whole system to the vendor. If the constraint goes away you face a rewrite.'
            },
            {
                text: 'Refuse the constraint',
                why: 'First check whether it is real. If it is, you accept it, but carefully.'
            },
            {
                text: 'Check it is real, then hide the provider behind your own interface',
                correct: true,
                why: 'Right. Both considerations: question it, then stay decoupled so it can be replaced.'
            },
        ]),
    ],
}

export const section2 = {id: S2, title: 'Requirements & drivers', short: 'Section 2', lessons: [l03, l04, l05, l06]}
